import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;

const MODES = [
  { lang: "en", theme: "daylight" },
  { lang: "ar", theme: "daylight" },
  { lang: "en", theme: "evening" },
] as const;

for (const vp of VIEWPORTS) {
  for (const mode of MODES) {
    test(`SLICE-11 tokens & 3D CTA render cleanly at ${vp.name}px (${mode.lang}, ${mode.theme})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`/?lang=${mode.lang}&theme=${mode.theme}`);
      await page.evaluate(() => document.fonts.ready);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(overflow).toBe(true);

      const pushableCount = await page.locator('[data-pushable="3d"]').count();
      expect(pushableCount).toBeGreaterThan(0);
    });
  }
}
