/**
 * Group 21: Dictation Modes & Focus Stability - gaps mode, paragraph mode,
 * Play button focus preservation, global Enter when blurred, Rewrite inactive row,
 * and Mobile Hint focus preservation.
 */
import { chromium, Page } from '@playwright/test';
import {
  APP_URL,
  ReportEntry,
  check,
  completeTyping,
  isRowCompleted,
  pauseAudio,
  seedLesson,
  sleep,
  waitForActive,
} from './helpers.js';

export async function run(_desktopPage: Page, report: ReportEntry[]) {
  console.log('\n─── 21. Dictation Modes & Focus Stability ───');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await seedLesson(context);
  const page = await context.newPage();

  await page.goto(APP_URL);
  await page.waitForSelector('[data-index="0"]', { timeout: 20_000 });
  await page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Dictation' }).click();
  await sleep(300);

  await check(report, '21a. Desktop: clicking Play button preserves focus on dictation input', async () => {
    await page.locator('[data-index="0"]').click();
    await waitForActive(page, 0, 4_000);
    await pauseAudio(page);
    const ta = page.locator('[data-dictation-input]');
    await ta.focus();
    await page.locator('button[aria-label="Play"]').click();
    await sleep(150);
    await pauseAudio(page);
    return page.evaluate(() => document.activeElement?.hasAttribute('data-dictation-input') ?? false);
  }, 6_000);

  await check(report, '21b. Desktop: blurred Enter on completed row still advances to next row', async () => {
    await completeTyping(page, 0);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await sleep(100);
    await page.keyboard.press('Enter');
    await waitForActive(page, 1, 4_000);
    return true;
  }, 15_000);

  await check(report, '21c. Desktop: Rewrite on inactive completed row activates it immediately', async () => {
    await pauseAudio(page);
    // Row 1 is active, Row 0 is completed and inactive.
    const rewrite0 = page.locator('[data-index="0"] [data-dictation-rewrite]');
    await rewrite0.click();
    await waitForActive(page, 0, 4_000);
    const done0 = await isRowCompleted(page, 0);
    const hasInput = await page.locator('[data-index="0"] [data-dictation-input]').count();
    return !done0 && hasInput === 1;
  }, 6_000);

  await check(report, '21d. Dictation gaps mode: auto-fills given words and completes via Tab/typing', async () => {
    await page.locator('button[aria-label="Lesson actions"]').click();
    await page.getByRole('menuitemradio', { name: 'Gaps' }).click();
    await sleep(200);
    const ta = page.locator('[data-dictation-input]');
    await ta.waitFor({ state: 'attached', timeout: 3_000 });
    await ta.focus();
    // Press Tab repeatedly until sentence 0 completes
    for (let i = 0; i < 25; i++) {
      if (await isRowCompleted(page, 0)) break;
      await ta.press('Tab');
      await sleep(30);
    }
    return isRowCompleted(page, 0);
  }, 10_000);

  await check(report, '21e. Dictation paragraph mode: Check displays accuracy percentage', async () => {
    await page.locator('button[aria-label="Lesson actions"]').click();
    await page.getByRole('menuitemradio', { name: 'Paragraphs' }).click();
    await sleep(200);
    const box = page.locator('textarea[placeholder*="Write the whole part"]');
    await box.waitFor({ state: 'visible', timeout: 3_000 });
    await box.fill('the cat sat on the mat a dog ran in the park');
    await page.locator('button', { hasText: 'Check' }).click();
    await page.locator('text=/% right/').waitFor({ state: 'visible', timeout: 3_000 });
    return true;
  }, 6_000);

  await context.close();

  // Mobile Hint focus check
  const mobileCtx = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  await seedLesson(mobileCtx);
  const mobilePage = await mobileCtx.newPage();
  await mobilePage.goto(APP_URL);
  await mobilePage.waitForSelector('[data-index="0"]', { timeout: 20_000 });
  await mobilePage.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Dictation' }).click();
  await sleep(300);

  await check(report, '21f. Mobile: Hint button keeps focus on mobile dictation input', async () => {
    await mobilePage.locator('[data-index="0"]').click();
    await waitForActive(mobilePage, 0, 4_000);
    await pauseAudio(mobilePage);
    const input = mobilePage.locator('[data-dictation-input]');
    await input.focus();
    await mobilePage.locator('[data-dictation-hint]').click();
    await sleep(100);
    return mobilePage.evaluate(() => document.activeElement?.hasAttribute('data-dictation-input') ?? false);
  }, 8_000);

  await browser.close();
}
