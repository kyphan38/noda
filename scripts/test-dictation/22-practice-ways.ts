/**
 * Group 22: Ways to practise - Full / Line by line / With pauses, Again and Next, one repeat
 * count and one way per tab.
 */
import { chromium, Page } from '@playwright/test';
import { APP_URL, ReportEntry, SENTENCE_ENDS, SENTENCE_STARTS, check, completeTyping, getAudioTime, isAudioPaused, pauseAudio, seedLesson, sleep, waitForActive } from './helpers.js';

export async function run(_desktopPage: Page, report: ReportEntry[]) {
  console.log('\n─── 22. Practice ways ───');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await seedLesson(context);
  const page = await context.newPage();
  await page.goto(APP_URL);
  await page.waitForSelector('[data-index="0"]', { timeout: 20_000 });

  const tab = (name: string) => page.locator('nav[aria-label="Lesson mode"] button', { hasText: name }).click();
  const way = (name: string) => page.getByRole('radio', { name, exact: true });
  const again = page.locator('[data-line-again]');
  const next = page.locator('[data-line-next]');
  const stoppedAt = async (i: number) => {
    const t = await getAudioTime(page);
    return (await isAudioPaused(page)) && t > SENTENCE_ENDS[i] - 0.2 && t < SENTENCE_ENDS[i] + 0.1;
  };
  const lineLength = (i: number) => (SENTENCE_ENDS[i] - SENTENCE_STARTS[i]) * 1000;

  await check(report, '22a. Listen Full plays past the end of a line and has no Again or Next', async () => {
    await page.locator('[data-index="0"]').click();
    await waitForActive(page, 1, 6_000);
    const playing = !(await isAudioPaused(page));
    await pauseAudio(page);
    return playing && (await again.count()) === 0 && (await next.count()) === 0;
  }, 10_000);

  await check(report, '22b. Listen Line by line stops, Again repeats, Next and Enter go on', async () => {
    await way('Line by line').click();
    await page.locator('[data-index="0"]').click();
    await sleep(lineLength(0) + 500);
    if (!(await stoppedAt(0))) return false;
    await again.click();
    await sleep(300);
    if ((await isAudioPaused(page)) || (await getAudioTime(page)) > SENTENCE_STARTS[0] + 1) return false;
    await next.click();
    await waitForActive(page, 1, 4_000);
    await sleep(lineLength(1) + 500);
    if (!(await stoppedAt(1))) return false;
    await page.keyboard.press('Enter');
    await waitForActive(page, 2, 4_000);
    await pauseAudio(page);
    return true;
  }, 20_000);

  await check(report, '22c. Shadowing With pauses waits, goes on alone, and marks nothing done', async () => {
    await tab('Shadowing');
    await way('With pauses').click();
    await page.locator('[data-index="0"]').click();
    await sleep(lineLength(0) + 400);
    if (!(await stoppedAt(0))) return false;
    await waitForActive(page, 1, lineLength(0) + 3_000);
    const playing = !(await isAudioPaused(page));
    await pauseAudio(page);
    return playing && (await page.locator('[data-shadowing-done-icon]').count()) === 0;
  }, 15_000);

  await check(report, '22d. Each tab keeps its own way and repeat count', async () => {
    await page.locator('[data-repeat-trigger]').click();
    await page.locator('[data-repeat-option="infinite"]').click();
    await tab('Listen');
    const listen = (await way('Line by line').getAttribute('aria-checked')) === 'true' && (await page.locator('[data-repeat-trigger]').getAttribute('aria-label')) === 'Repeat 1 time';
    await tab('Shadowing');
    const shadowing = (await way('With pauses').getAttribute('aria-checked')) === 'true' && (await page.locator('[data-repeat-trigger]').getAttribute('aria-label')) === 'Repeat infinitely';
    await page.locator('[data-repeat-trigger]').click();
    await page.locator('[data-repeat-option="1"]').click();
    return listen && shadowing;
  }, 8_000);

  await check(report, '22e. Dictation: Next waits for the right line, and keeps typing after a click', async () => {
    await tab('Dictation');
    await page.locator('[data-index="0"]').click();
    await waitForActive(page, 0, 4_000);
    if (!(await next.isDisabled())) return false;
    await completeTyping(page, 0);
    await next.click();
    await waitForActive(page, 1, 4_000);
    await again.click();
    await sleep(150);
    return page.evaluate(() => document.activeElement?.hasAttribute('data-dictation-input') ?? false);
  }, 20_000);

  await check(report, '22f. The chosen way is still there after a reload', async () => {
    await page.reload();
    await page.waitForSelector('[data-index="0"]', { timeout: 20_000 });
    await tab('Listen');
    return (await way('Line by line').getAttribute('aria-checked')) === 'true';
  }, 25_000);

  await browser.close();
}
