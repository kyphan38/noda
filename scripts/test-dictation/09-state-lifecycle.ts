/**
 * Group 9: State Lifecycle - retry, reset progress, mode switch.
 */
import { Page } from '@playwright/test';
import {
  ReportEntry, SENTENCE_ENDS, SENTENCE_STARTS, check, sleep, LESSON_SENTENCES,
  activateClean, completeTyping, pressEnter, isRowCompleted,
  seekToSentence, waitForActive, getAudioTime, isAudioPaused,
  dismissModal, clickRewriteLine } from './helpers.js';

export async function run(page: Page, report: ReportEntry[]) {
  console.log('\n─── 9. State Lifecycle ───');
  await dismissModal(page);

  await check(report, '9a. Retry clears completion', async () => {
    // Use sentence 1 (completed in group 3a)
    await seekToSentence(page, 1);
    await waitForActive(page, 1, 4_000);
    await sleep(200);
    if (!(await clickRewriteLine(page, 1))) return false;
    await sleep(300);
    const completed = await isRowCompleted(page, 1);
    return !completed;
  }, 6_000);

  await check(report, '9b. Retry allows re-typing', async () => {
    await activateClean(page, 1);
    await completeTyping(page, 1);
    return isRowCompleted(page, 1);
  }, 25_000);

  await dismissModal(page);

  await check(report, '9c. Reset clears all progress', async () => {
    // Reset lives in the header "Lesson actions" menu.
    await page.locator('button[aria-label="Lesson actions"]').click();
    const resetBtn = page.locator('button[aria-label="Reset dictation progress"]');
    if (await resetBtn.count() === 0) return false;
    await resetBtn.click();
    await sleep(500);
    const c0 = await isRowCompleted(page, 0);
    const c1 = await isRowCompleted(page, 1);
    const c2 = await isRowCompleted(page, 2);
    return !c0 && !c1 && !c2;
  }, 4_000);

  await dismissModal(page);
  await check(report, '9d. Mode switch to Listen keeps the line and pauses', async () => {
    await seekToSentence(page, 5);
    await sleep(300);
    const listenTab = page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Listen' });
    await listenTab.click();
    await sleep(500);
    const time = await getAudioTime(page);
    const paused = await isAudioPaused(page);
    return paused && time >= SENTENCE_STARTS[5] - 0.2 && time <= SENTENCE_ENDS[5] + 0.1;
  }, 6_000);

  await dismissModal(page);
  await check(report, '9e. Mode switch back preserves progress', async () => {
    const dictTab = page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Dictation' });
    await dictTab.click();
    await sleep(300);
    await dismissModal(page);
    await activateClean(page, 0);
    await completeTyping(page, 0);
    await pressEnter(page).catch(() => {});
    await dismissModal(page);
    const listenTab = page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Listen' });
    await listenTab.click();
    await sleep(300);
    await dictTab.click();
    await sleep(300);
    await dismissModal(page);
    return isRowCompleted(page, 0);
  }, 20_000);

  await dismissModal(page);
  await check(report, '9f. All sentences completed count', async () => {
    const total = LESSON_SENTENCES.length;
    for (let i = 1; i < total; i++) {
      const done = await isRowCompleted(page, i);
      if (!done) {
        await activateClean(page, i);
        await completeTyping(page, i);
        await pressEnter(page).catch(() => {});
      }
    }
    let allDone = true;
    for (let i = 0; i < total; i++) {
      if (!(await isRowCompleted(page, i))) { allDone = false; break; }
    }
    return allDone;
  }, 120_000);
}
