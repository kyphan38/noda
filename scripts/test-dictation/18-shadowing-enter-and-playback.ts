/**
 * Group 18: Shadowing Core - Enter advance, double-tap Enter, auto-pause, Play after
 * auto-pause, Ctrl replay on back-to-back cues, last sentence tick, Repeat, Reset+Undo.
 */
import { chromium, Page } from '@playwright/test';
import {
  APP_URL,
  ReportEntry,
  check,
  getAudioTime,
  isAudioPaused,
  seedLesson,
  sleep,
  waitForActive,
} from './helpers.js';

const B2B_STARTS = [0.0, 1.5, 3.0, 4.5, 6.0];
const B2B_ENDS = [1.5, 3.0, 4.5, 6.0, 7.5];

export async function run(_desktopPage: Page, report: ReportEntry[]) {
  console.log('\n─── 18. Shadowing Enter & Playback (back-to-back SRT) ───');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await seedLesson(context, 'back-to-back.srt');
  const page = await context.newPage();

  await page.goto(APP_URL);
  await page.waitForSelector('[data-index="0"]', { timeout: 20_000 });

  const shadowingTab = page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Shadowing' });
  await shadowingTab.click();
  await sleep(300);

  await check(report, '18a. Shadowing: click row 0 plays and auto-pauses at sentence end', async () => {
    await page.locator('[data-index="0"]').click();
    await waitForActive(page, 0, 4_000);
    await page.waitForFunction(
      ([end]: [number]) => {
        const m = document.querySelector('audio') as HTMLAudioElement | null;
        if (!m) return false;
        return m.paused && m.currentTime >= end - 0.12 && m.currentTime <= end + 0.05;
      },
      [B2B_ENDS[0]] as [number],
      { timeout: 4_000 }
    );
    return true;
  }, 6_000);

  await check(report, '18b. Shadowing: Play / Space after auto-pause replays current sentence', async () => {
    const playBtn = page.locator('button[aria-label="Play"]');
    await playBtn.click();
    await page.waitForFunction(
      ([start, end]: [number, number]) => {
        const m = document.querySelector('audio') as HTMLAudioElement | null;
        if (!m) return false;
        return !m.paused && m.currentTime >= start && m.currentTime < end - 0.3;
      },
      [B2B_STARTS[0], B2B_ENDS[0]] as [number, number],
      { timeout: 2_000 }
    );
    // Wait until it pauses again at end of row 0
    await page.waitForFunction(
      ([end]: [number]) => {
        const m = document.querySelector('audio') as HTMLAudioElement | null;
        return !!m && m.paused && m.currentTime >= end - 0.12;
      },
      [B2B_ENDS[0]] as [number],
      { timeout: 4_000 }
    );
    return true;
  }, 8_000);

  await check(report, '18c. Shadowing: Enter marks row 0 done and advances to row 1', async () => {
    await page.keyboard.press('Enter');
    await waitForActive(page, 1, 4_000);
    const done0 = await page.locator('[data-index="0"] [data-shadowing-done-icon]').count();
    return done0 === 1;
  }, 6_000);

  await check(report, '18d. Shadowing: double-tap Enter advances 1 -> 2 -> 3 cleanly', async () => {
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await waitForActive(page, 3, 4_000);
    const done1 = await page.locator('[data-index="1"] [data-shadowing-done-icon]').count();
    const done2 = await page.locator('[data-index="2"] [data-shadowing-done-icon]').count();
    const time = await getAudioTime(page);
    return done1 === 1 && done2 === 1 && time >= B2B_STARTS[3] - 0.15 && time < B2B_ENDS[3] + 0.1;
  }, 6_000);

  await check(report, '18e. Shadowing: Ctrl replay on back-to-back row 3 does not snap back to row 2', async () => {
    await page.waitForFunction(
      ([end]: [number]) => {
        const m = document.querySelector('audio') as HTMLAudioElement | null;
        return !!m && m.paused && m.currentTime >= end - 0.12;
      },
      [B2B_ENDS[3]] as [number],
      { timeout: 4_000 }
    );
    await page.keyboard.press('Control');
    await sleep(300);
    const active3 = await page.locator('[data-index="3"][data-active]').count();
    const time = await getAudioTime(page);
    return active3 === 1 && time >= B2B_STARTS[3] - 0.05 && time < B2B_ENDS[3] + 0.1;
  }, 8_000);

  await check(report, '18f. Shadowing: Enter on last sentence marks it done and shows done icon', async () => {
    await page.keyboard.press('Enter'); // 3 -> 4 (last)
    await waitForActive(page, 4, 4_000);
    await page.keyboard.press('Enter'); // finish last
    await page.waitForSelector('[data-index="4"] [data-shadowing-done-icon]', { timeout: 3_000 });
    const paused = await isAudioPaused(page);
    const doneCount = await page.locator('[data-shadowing-done-icon]').count();
    return paused && doneCount === 5;
  }, 8_000);

  await check(report, '18g. Shadowing: Reset progress + Undo restores done icons', async () => {
    // Finishing the last line (18f) opened the results; they cover the page until closed.
    const results = page.locator('[data-shadowing-results]');
    await results.waitFor({ state: 'visible', timeout: 3_000 });
    await page.keyboard.press('Escape');
    await results.waitFor({ state: 'detached', timeout: 3_000 });
    await page.locator('button[aria-label="Lesson actions"]').click();
    await page.locator('button[aria-label="Reset shadowing progress"]').click();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-shadowing-done-icon]').length === 0,
      undefined,
      { timeout: 3_000 }
    );
    const undoBtn = page.locator('button', { hasText: 'Undo' });
    await undoBtn.waitFor({ state: 'visible', timeout: 3_000 });
    await undoBtn.click();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-shadowing-done-icon]').length === 5,
      undefined,
      { timeout: 3_000 }
    );
    // Undo brings the lines back; it does not finish the lesson again.
    return (await results.count()) === 0;
  }, 8_000);

  await browser.close();
}
