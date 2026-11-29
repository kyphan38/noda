/**
 * Group 19: Shadowing Mobile & UI - touch Next button, Hide Captions layout stability.
 */
import { chromium, Page } from '@playwright/test';
import { APP_URL, ReportEntry, check, seedLesson, sleep, waitForActive } from './helpers.js';

export async function run(_desktopPage: Page, report: ReportEntry[]) {
  console.log('\n─── 19. Shadowing Mobile & UI ───');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  await seedLesson(context, 'back-to-back.srt');
  const page = await context.newPage();

  await page.goto(APP_URL);
  await page.waitForSelector('[data-index="0"]', { timeout: 20_000 });

  await page.locator('nav[aria-label="Lesson mode"] button', { hasText: 'Shadowing' }).click();
  await sleep(300);

  await check(report, '19a. Shadowing Mobile: tap Next button marks row 0 done and advances to row 1', async () => {
    await page.locator('[data-index="0"]').click();
    await waitForActive(page, 0, 4_000);
    const nextBtn = page.locator('[data-index="0"] [data-shadowing-next]');
    await nextBtn.waitFor({ state: 'visible', timeout: 3_000 });
    await nextBtn.click();
    await waitForActive(page, 1, 4_000);
    const done0 = await page.locator('[data-index="0"] [data-shadowing-done-icon]').count();
    return done0 === 1;
  }, 8_000);

  await check(report, '19b. Shadowing Mobile: Hide Captions preserves row height (no layout jump)', async () => {
    const heightBefore = await page.evaluate(() => {
      const row = document.querySelector('[data-index="1"]') as HTMLElement | null;
      return row?.getBoundingClientRect().height ?? 0;
    });
    await page.locator('[data-more-trigger]').click();
    const captionsBtn = page.locator('button', { hasText: /Hide captions|Captions/i }).first();
    await captionsBtn.waitFor({ state: 'visible', timeout: 3_000 });
    await captionsBtn.click();
    await sleep(200);
    const { heightAfter, isInvisible } = await page.evaluate(() => {
      const row = document.querySelector('[data-index="1"]') as HTMLElement | null;
      const p = row?.querySelector('p') as HTMLElement | null;
      return {
        heightAfter: row?.getBoundingClientRect().height ?? 0,
        isInvisible: p?.classList.contains('invisible') ?? false,
      };
    });
    return isInvisible && Math.abs(heightAfter - heightBefore) <= 2;
  }, 8_000);

  await browser.close();
}
