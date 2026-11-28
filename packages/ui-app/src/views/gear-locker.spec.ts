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

async function waitForGearLockerCleanLoad(page: Page, errors: readonly string[]) {
  await page.getByTestId("gear-locker-view").waitFor({ state: "visible" });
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
  test(`SLICE-08 Gear Locker visual baseline (${vp.name}, EN LTR)`, async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?view=gear&lang=en");

    const state = await waitForGearLockerCleanLoad(page, errors);
    expect(state.lang).toBe("en");
    expect(state.dir).toBe("ltr");

    const touchHeights = await page
      .locator("button")
      .evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().height)));
    expect(touchHeights.length).toBeGreaterThan(0);
    for (const h of touchHeights) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    await expect(page).toHaveScreenshot(`gear-locker-${vp.width}-en.png`, {
      animations: "disabled",
      fullPage: true,
    });
  });

  test(`SLICE-08 Gear Locker visual baseline (${vp.name}, AR RTL)`, async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?view=gear&lang=ar");

    const state = await waitForGearLockerCleanLoad(page, errors);
    expect(state.lang).toBe("ar");
    expect(state.dir).toBe("rtl");

    const touchHeights = await page
      .locator("button")
      .evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().height)));
    expect(touchHeights.length).toBeGreaterThan(0);
    for (const h of touchHeights) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    await expect(page).toHaveScreenshot(`gear-locker-${vp.width}-ar.png`, {
      animations: "disabled",
      fullPage: true,
    });
  });
}

test("SLICE-08 What-If Unlock Drawer and IndexedDB reload persistence work end-to-end", async ({
  page,
}) => {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=gear&lang=en");
  await waitForGearLockerCleanLoad(page, errors);

  // Unequip hand_mixer from Equipped Rack -> persists to IndexedDB and shows +2 recipes in Unowned Grid
  const equippedRack = page.getByTestId("equipped-rack");
  await equippedRack.getByTestId("gear-tile-hand_mixer").click();

  await expect(page.getByTestId("equipped-count")).toContainText("4/9");
  await expect(page.getByTestId("playable-meals-count")).toContainText("10/12");

  const unownedGrid = page.getByTestId("unowned-upgrade-grid");
  const unownedMixer = unownedGrid.getByTestId("gear-tile-hand_mixer");
  await expect(unownedMixer).toContainText("+2 recipes");

  // Reload while unequipped to confirm IndexedDB persistence of 4/9 state
  await page.reload();
  await waitForGearLockerCleanLoad(page, errors);
  await expect(page.getByTestId("equipped-count")).toContainText("4/9");

  // Open What-If Unlock Drawer on unowned hand_mixer
  await page.getByTestId("unowned-upgrade-grid").getByTestId("gear-tile-hand_mixer").click();
  const drawer = page.getByTestId("what-if-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("No-Bake Quraish Espresso Protein Tiramisu");
  await expect(drawer).toContainText("No-Bake Whipped Quraish Vanilla Oat Parfait");

  await expect(page).toHaveScreenshot("gear-locker-drawer-390-en.png", {
    animations: "disabled",
  });

  // Equip inside drawer -> returns to 5/9 and survives reload
  await drawer.getByTestId("drawer-equip-button").click();
  await expect(drawer).toBeHidden();
  await expect(page.getByTestId("equipped-count")).toContainText("5/9");
  await expect(page.getByTestId("playable-meals-count")).toContainText("12/12");

  await page.reload();
  await waitForGearLockerCleanLoad(page, errors);
  await expect(page.getByTestId("equipped-count")).toContainText("5/9");
  await expect(
    page.getByTestId("equipped-rack").getByTestId("gear-tile-hand_mixer"),
  ).toHaveAttribute("aria-pressed", "true");
});
