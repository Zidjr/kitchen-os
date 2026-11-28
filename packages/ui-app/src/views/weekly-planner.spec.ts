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

async function waitForPlannerCleanLoad(page: Page, errors: readonly string[]) {
  await page.getByTestId("weekly-planner-view").waitFor({ state: "visible" });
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
  test(`SLICE-09 Weekly Planner visual baseline (${vp.name}, EN LTR)`, async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?view=planner&lang=en");

    const state = await waitForPlannerCleanLoad(page, errors);
    expect(state.lang).toBe("en");
    expect(state.dir).toBe("ltr");

    const stripCount = await page
      .getByTestId("planner-telemetry-strip")
      .evaluate((el) => el.children.length);
    expect(stripCount).toBe(4);

    const touchHeights = await page
      .locator("button")
      .evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().height)));
    expect(touchHeights.length).toBeGreaterThan(0);
    for (const h of touchHeights) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    await expect(page).toHaveScreenshot(`weekly-planner-${vp.width}-en.png`, {
      animations: "disabled",
      fullPage: true,
    });
  });

  test(`SLICE-09 Weekly Planner visual baseline (${vp.name}, AR RTL)`, async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?view=planner&lang=ar");

    const state = await waitForPlannerCleanLoad(page, errors);
    expect(state.lang).toBe("ar");
    expect(state.dir).toBe("rtl");

    const touchHeights = await page
      .locator("button")
      .evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().height)));
    expect(touchHeights.length).toBeGreaterThan(0);
    for (const h of touchHeights) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    await expect(page).toHaveScreenshot(`weekly-planner-${vp.width}-ar.png`, {
      animations: "disabled",
      fullPage: true,
    });
  });
}

test("SLICE-09 Lock & Shuffle, Marginal Swap Drawer, Pre-Shop Cross-Off and EGP Price Override persist in IndexedDB", async ({
  page,
}) => {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=planner&lang=en");
  await waitForPlannerCleanLoad(page, errors);

  // Open Marginal-Delta Swap Drawer on Day 4 Lunch and capture visual snapshot
  await page.getByTestId("swap-slot-3-LUNCH").click();
  const drawer = page.getByTestId("meal-swap-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText(/EGP/i);

  await expect(page).toHaveScreenshot("weekly-planner-drawer-390-en.png", {
    animations: "disabled",
  });

  await drawer.getByTestId("apply-swap-meal_foul_tahini_protein_plate").click();
  await expect(drawer).toBeHidden();
  await expect(page.getByTestId("slot-row-3-LUNCH")).toHaveAttribute(
    "data-meal-id",
    "meal_foul_tahini_protein_plate",
  );

  // Lock Day 1 Dinner, cross off foul, apply price override on baneh
  const lockedDinnerId = await page.getByTestId("slot-row-0-DINNER").getAttribute("data-meal-id");
  expect(lockedDinnerId).toBeTruthy();
  await page.getByTestId("lock-slot-0-DINNER").click();
  await expect(page.getByTestId("lock-slot-0-DINNER")).toHaveAttribute("aria-pressed", "true");

  await page.getByTestId("cross-off-ing_foul_dry").click();
  await expect(page.getByTestId("cross-off-ing_foul_dry")).toBeChecked();
  await expect(page.getByTestId("grocery-spend-ing_foul_dry")).toContainText("0");

  await page.getByTestId("price-input-ing_chicken_breast_baneh").fill("250");
  await page.getByTestId("price-apply-ing_chicken_breast_baneh").click();
  await expect(page.getByTestId("price-reset-ing_chicken_breast_baneh")).toBeVisible();

  const costBeforeReload = await page.getByTestId("telemetry-weekly-cost").textContent();

  // Reload to confirm IndexedDB persistence of lock, swap, cross-off, and price override
  await page.reload();
  await waitForPlannerCleanLoad(page, errors);

  await expect(page.getByTestId("lock-slot-0-DINNER")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("slot-row-0-DINNER")).toHaveAttribute(
    "data-meal-id",
    lockedDinnerId!,
  );
  await expect(page.getByTestId("slot-row-3-LUNCH")).toHaveAttribute(
    "data-meal-id",
    "meal_foul_tahini_protein_plate",
  );
  await expect(page.getByTestId("cross-off-ing_foul_dry")).toBeChecked();
  await expect(page.getByTestId("price-input-ing_chicken_breast_baneh")).toHaveValue("250");
  await expect(page.getByTestId("telemetry-weekly-cost")).toHaveText(costBeforeReload!);

  // Shuffle unlocked keeps locked Day 1 Dinner intact
  await page.getByTestId("shuffle-unlocked-button").click();
  await expect(page.getByTestId("slot-row-0-DINNER")).toHaveAttribute(
    "data-meal-id",
    lockedDinnerId!,
  );
});
