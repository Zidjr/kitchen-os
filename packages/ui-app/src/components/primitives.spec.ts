import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-390", width: 390, height: 844 },
  { name: "desktop-1280", width: 1280, height: 800 },
] as const;

function attachErrorCollectors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

async function waitForFontsAndCheckCleanLoad(page: Page, errors: readonly string[]) {
  const fontState = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      status: document.fonts.status,
      loadedCount: Array.from(document.fonts).filter((f) => f.status === "loaded").length,
      overflowPx: document.documentElement.scrollWidth - window.innerWidth,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
    };
  });

  expect(errors).toEqual([]);
  expect(fontState.status).toBe("loaded");
  expect(fontState.loadedCount).toBeGreaterThan(0);
  expect(fontState.overflowPx).toBeLessThanOrEqual(0);
  return fontState;
}

for (const vp of VIEWPORTS) {
  test(`SLICE-07 visual baseline (${vp.name}, EN LTR)`, async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?lang=en");

    const state = await waitForFontsAndCheckCleanLoad(page, errors);
    expect(state.lang).toBe("en");
    expect(state.dir).toBe("ltr");

    const touchHeights = await page
      .locator("button")
      .evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().height)));
    expect(touchHeights.length).toBeGreaterThan(0);
    for (const h of touchHeights) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    await expect(page).toHaveScreenshot(`primitives-${vp.width}-en.png`, {
      animations: "disabled",
      fullPage: true,
    });
  });

  test(`SLICE-07 visual baseline (${vp.name}, AR RTL)`, async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?lang=ar");

    const state = await waitForFontsAndCheckCleanLoad(page, errors);
    expect(state.lang).toBe("ar");
    expect(state.dir).toBe("rtl");

    const touchHeights = await page
      .locator("button")
      .evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().height)));
    expect(touchHeights.length).toBeGreaterThan(0);
    for (const h of touchHeights) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    await expect(page).toHaveScreenshot(`primitives-${vp.width}-ar.png`, {
      animations: "disabled",
      fullPage: true,
    });
  });
}

test("SLICE-07 interactive GearTile toggle and locale switcher stay accessible", async ({
  page,
}) => {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?lang=en");
  await waitForFontsAndCheckCleanLoad(page, errors);

  const ovenTile = page.getByTestId("gear-tile-oven");
  await expect(ovenTile).toHaveAttribute("aria-pressed", "false");
  await ovenTile.click();
  await expect(ovenTile).toHaveAttribute("aria-pressed", "true");

  const equippedReadout = page.getByTestId("equipped-count");
  await expect(equippedReadout).toContainText("6");

  const progress = page.getByRole("progressbar").first();
  await expect(progress).toHaveAttribute("aria-valuetext", /g protein/);

  await page.getByTestId("locale-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");

  const rtlOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(rtlOverflow).toBeLessThanOrEqual(0);
});
