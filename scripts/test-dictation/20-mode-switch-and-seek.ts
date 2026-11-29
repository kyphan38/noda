/**
 * Group 20: Mode Switch & Seek Sync - preserving audio position across Listen -> Shadowing /
 * Dictation, real seek slider without snap-back, and ArrowLeft / ArrowRight sync while paused.
 */
import { chromium, Page } from '@playwright/test';
import {
  APP_URL,
  ReportEntry,
  SENTENCE_ENDS,
  SENTENCE_STARTS,
  check,
  getAudioTime,
  pauseAudio,
  seedLesson,
  sleep,
  waitForActive,
} from './helpers.js';

export async function run(_desktopPage: Page, report: ReportEntry[]) {
  console.log('\n─── 20. Mode Switch & Seek Sync ───');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await seedLesson(context);
  const page = await context.newPage();

  await page.goto(APP_URL);
  await page.waitForSelector('[data-index="5"]', { timeout: 20_000 });

  await check(report, '20a. Listen (row 5) -> Shadowing preserves audio time and plays row 5', async () => {
    await page.locator('[data-index="5"]').click();
    await waitForActive(page, 5, 4_000);
    await pauseAudio(page);
    await page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Shadowing' }).click();
    await sleep(300);
    const timeBeforePlay = await getAudioTime(page);
    await page.locator('button[aria-label="Play"]').click();
    await sleep(250);
    const timeAfterPlay = await getAudioTime(page);
    const active5 = await page.locator('[data-index="5"][data-active]').count();
    await pauseAudio(page);
    return (
      timeBeforePlay >= SENTENCE_STARTS[5] - 0.2 &&
      timeAfterPlay >= SENTENCE_STARTS[5] - 0.2 &&
      timeAfterPlay <= SENTENCE_ENDS[5] + 0.1 &&
      active5 === 1
    );
  }, 8_000);

  await check(report, '20b. Shadowing (row 5) -> Dictation preserves audio time', async () => {
    await page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Dictation' }).click();
    await sleep(300);
    const time = await getAudioTime(page);
    const active5 = await page.locator('[data-index="5"][data-active]').count();
    return time >= SENTENCE_STARTS[5] - 0.2 && active5 === 1;
  }, 6_000);

  await check(report, '20c. Seek slider in Dictation moves to row 2 without snapping back', async () => {
    const target = SENTENCE_STARTS[2] + 0.2;
    await page.evaluate((val: number) => {
      const slider = document.querySelector('input[aria-label="Seek"]') as HTMLInputElement | null;
      if (!slider) return;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(slider, String(val));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    }, target);
    await waitForActive(page, 2, 4_000);
    await page.locator('button[aria-label="Play"]').click();
    await sleep(350);
    const active2 = await page.locator('[data-index="2"][data-active]').count();
    const time = await getAudioTime(page);
    await pauseAudio(page);
    return active2 === 1 && time >= SENTENCE_STARTS[2] - 0.1 && time <= SENTENCE_ENDS[2] + 0.1;
  }, 8_000);

  await check(report, '20d. ArrowRight while paused updates audio time and active row', async () => {
    await page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Shadowing' }).click();
    await sleep(250);
    await page.locator('[data-index="0"]').click();
    await waitForActive(page, 0, 4_000);
    await pauseAudio(page);
    // Park at 0.6s so +5s (ARROW_SKIP_SECONDS) lands at 5.6s inside row 3 [5.4, 6.6), not in a gap.
    await page.evaluate(() => {
      const m = document.querySelector('audio') as HTMLAudioElement | null;
      if (m) m.currentTime = 0.6;
    });
    const before = await getAudioTime(page);
    await page.keyboard.press('ArrowRight');
    await waitForActive(page, 3, 4_000);
    const after = await getAudioTime(page);
    return after > before + 4 && after >= SENTENCE_STARTS[3] && after < SENTENCE_ENDS[3];
  }, 8_000);

  await browser.close();
}
