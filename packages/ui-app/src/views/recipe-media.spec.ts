import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;

for (const vp of VIEWPORTS) {
  for (const lang of ["en", "ar"] as const) {
    test(`recipe-media blueprint & snap ${vp.name} ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`/?view=today&lang=${lang}`);
      await page.waitForSelector('[data-testid="today-command-view"]');
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(hasOverflow).toBe(false);
    });
  }
}
