import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;

for (const vp of VIEWPORTS) {
  for (const lang of ["en", "ar"] as const) {
    for (const theme of ["daylight", "evening"] as const) {
      test(`today-and-codex ${vp.name} ${lang} ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`/?view=today&lang=${lang}&theme=${theme}`);
        await page.waitForSelector('[data-testid="today-cards-grid"]');
        const todayOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(todayOverflow).toBe(false);

        await page.goto(`/?view=codex&lang=${lang}&theme=${theme}`);
        await page.waitForSelector('[data-testid="codex-grid"]');
        const codexOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(codexOverflow).toBe(false);
      });
    }
  }
}
