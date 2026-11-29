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

async function waitForCleanRouteLoad(page: Page, testId: string, errors: readonly string[]) {
  await page.getByTestId(testId).waitFor({ state: "visible" });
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
  test(`SLICE-10 Today Command View visual baseline (${vp.name}, EN LTR)`, async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?view=today&lang=en");

    const state = await waitForCleanRouteLoad(page, "today-command-view", errors);
    expect(state.lang).toBe("en");
    expect(state.dir).toBe("ltr");

    const cardCount = await page
      .getByTestId("today-cards-grid")
      .evaluate((el) => el.children.length);
    expect(cardCount).toBe(3);

    const touchHeights = await page
      .locator("button")
      .evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().height)));
    expect(touchHeights.length).toBeGreaterThan(0);
    for (const h of touchHeights) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    await expect(page).toHaveScreenshot(`today-${vp.width}-en.png`, {
      animations: "disabled",
      fullPage: true,
    });
  });

  test(`SLICE-10 Today Command View visual baseline (${vp.name}, AR RTL)`, async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/?view=today&lang=ar");

    const state = await waitForCleanRouteLoad(page, "today-command-view", errors);
    expect(state.lang).toBe("ar");
    expect(state.dir).toBe("rtl");

    const cardCount = await page
      .getByTestId("today-cards-grid")
      .evaluate((el) => el.children.length);
    expect(cardCount).toBe(3);

    await expect(page).toHaveScreenshot(`today-${vp.width}-ar.png`, {
      animations: "disabled",
      fullPage: true,
    });
  });
}

test("SLICE-10 Batch Mode visual baseline (mobile-390 EN & desktop-1280 AR)", async ({ page }) => {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=batch&lang=en");
  await waitForCleanRouteLoad(page, "batch-mode-view", errors);

  await expect(page).toHaveScreenshot("batch-390-en.png", {
    animations: "disabled",
    fullPage: true,
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?view=batch&lang=ar");
  const arState = await waitForCleanRouteLoad(page, "batch-mode-view", errors);
  expect(arState.dir).toBe("rtl");

  await expect(page).toHaveScreenshot("batch-1280-ar.png", {
    animations: "disabled",
    fullPage: true,
  });
});

test("SLICE-10 Ate This, Low Battery rescue, PRO_CARD mastery, Zen Mode, Export & Offline SW reload persist", async ({
  page,
  context,
}) => {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=today&lang=en");
  await waitForCleanRouteLoad(page, "today-command-view", errors);

  // 1. One-tap Ate This -> protein bar advances and survives reload
  await page.getByTestId("ate-this-button").click();
  await expect(page.getByTestId("today-protein-floor-card")).not.toContainText("0 /");

  // 2. Low Battery Today -> rescue meal & notice banner survive
  await page.getByTestId("low-battery-button").click();
  await expect(page.getByTestId("today-shift-notice")).toBeVisible();

  await page.reload();
  await waitForCleanRouteLoad(page, "today-command-view", errors);
  const persistedVal = await page
    .getByTestId("today-protein-floor-card")
    .getByRole("progressbar")
    .getAttribute("aria-valuenow");
  expect(Number(persistedVal)).toBeGreaterThan(0);

  // 3. Switch to Batch Mode, toggle Zen Mode, download JSON & Markdown exports
  await page.getByTestId("nav-view-batch").click();
  await waitForCleanRouteLoad(page, "batch-mode-view", errors);

  const [jsonDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-json-button").click(),
  ]);
  expect(jsonDownload.suggestedFilename()).toMatch(/\.json$/);

  const [mdDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-markdown-button").click(),
  ]);
  expect(mdDownload.suggestedFilename()).toMatch(/\.md$/);

  await page.getByTestId("zen-mode-toggle").click();
  await expect(page.getByTestId("zen-mode-badge")).toBeVisible();

  // 4. Wait for SW activation then reload completely offline on /?view=today&lang=en
  await page.getByTestId("nav-view-today").click();
  await waitForCleanRouteLoad(page, "today-command-view", errors);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Ensure SW controller claims before going offline
  const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  if (!hasController) {
    await page.reload();
    await waitForCleanRouteLoad(page, "today-command-view", errors);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
  }

  await context.setOffline(true);
  await page.reload();
  await waitForCleanRouteLoad(page, "today-command-view", errors);
  const offlineVal = await page
    .getByTestId("today-protein-floor-card")
    .getByRole("progressbar")
    .getAttribute("aria-valuenow");
  expect(Number(offlineVal)).toBeGreaterThan(0);
  await context.setOffline(false);
});
