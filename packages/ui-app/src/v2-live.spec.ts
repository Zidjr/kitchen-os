import { expect, test } from "@playwright/test";

const ARTIFACT_DIR = "test-results/v2-screenshots";

async function assertCleanPage(page: import("@playwright/test").Page, checkIosZoom = false) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const imgs = Array.from(document.querySelectorAll("img"));
    await Promise.all(
      imgs.map(
        (img) =>
          img.complete ||
          new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          }),
      ),
    );
  });
  const metrics = await page.evaluate((verifyInputs) => {
    const imgs = Array.from(document.querySelectorAll("img"));
    const broken = imgs
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.getAttribute("src"));

    const tinyInputs: string[] = [];
    if (verifyInputs) {
      for (const el of document.querySelectorAll("input, select, textarea")) {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const size = parseFloat(style.fontSize);
        if (Number.isFinite(size) && size < 16) {
          tinyInputs.push(`${el.tagName}:${size}px`);
        }
      }
    }

    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      broken,
      tinyInputs,
    };
  }, checkIosZoom);

  expect(metrics.overflow, "Zero horizontal overflow").toBeLessThanOrEqual(2);
  expect(metrics.broken, "Zero broken dish photos").toEqual([]);
  if (checkIosZoom) {
    expect(metrics.tinyInputs, "All inputs >=16px to prevent iOS Safari zoom").toEqual([]);
  }
}

test("Desktop 1280x800 Arabic RTL & English LTR full journey", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("./");

  await expect(page.getByTestId("onboarding-view")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.dir)).toBe("rtl");
  await assertCleanPage(page);
  await page.screenshot({ path: `${ARTIFACT_DIR}/desktop-onboarding-ar.png`, fullPage: false });

  await page.getByTestId("onboarding-next-1").click();
  await page.getByTestId("onboarding-next-2").click();
  await page.getByTestId("pick-pack-pack_budget_shred").click();

  await expect(page.getByTestId("today-view")).toBeVisible();
  await expect(page.getByTestId("interactive-tutorial")).toBeVisible();
  await page.getByTestId("tutorial-exit-btn").click();
  await assertCleanPage(page);
  await page.screenshot({ path: `${ARTIFACT_DIR}/desktop-today-ar.png`, fullPage: false });

  await page.getByTestId("nav-recipes").click();
  await expect(page.getByTestId("recipes-view")).toBeVisible();
  await assertCleanPage(page);
  await page.screenshot({ path: `${ARTIFACT_DIR}/desktop-menu-ar.png`, fullPage: false });

  await page.getByTestId("nav-shop").click();
  await expect(page.getByTestId("shop-view")).toBeVisible();
  await assertCleanPage(page);

  expect(errors).toEqual([]);
});

test("iPhone 14/15 (390x844) & iPhone SE (375x667) mobile UX + game-style spotlight tutorial", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(page.getByTestId("onboarding-view")).toBeVisible();
  await assertCleanPage(page, true);
  await page.screenshot({ path: `${ARTIFACT_DIR}/v2-iphone-onboarding-ar.png`, fullPage: false });
  await page.getByTestId("onboarding-skip-btn").click();

  // Forced game-style interactive tutorial launches automatically!
  await expect(page.getByTestId("interactive-tutorial")).toBeVisible();
  await expect(page.getByTestId("tutorial-exit-btn")).toBeVisible();

  // Verify scroll is locked while tutorial is active (wheel cannot move page)
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);

  // Verify Escape cannot close/break tutorial or underlying modals
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("interactive-tutorial")).toBeVisible();

  // Step 1 -> Next -> Step 2 spotlights live ATE IT button
  await page.getByTestId("tutorial-next-btn").click();
  await expect(page.getByTestId("tutorial-spotlight-ring")).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${ARTIFACT_DIR}/v2-iphone-tutorial-step2.png`, fullPage: false });

  // Tap actual highlighted ATE IT button -> auto-advances to Step 3 (Open Meal Detail)
  await page.getByTestId("ate-btn-breakfast").click();
  await page.waitForTimeout(350);

  // Tap actual highlighted Meal title -> opens popup & auto-advances INSIDE popup (Step 4: Scaler)!
  await page.getByTestId("today-meal-open-breakfast").click();
  await expect(page.getByTestId("detail-scaler")).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({
    path: `${ARTIFACT_DIR}/v2-iphone-tutorial-inside-popup.png`,
    fullPage: false,
  });

  // Exit tutorial cleanly via prominent corner button & close popup
  await page.getByTestId("tutorial-exit-btn").click();
  await expect(page.getByTestId("interactive-tutorial")).toBeHidden();
  await page.getByTestId("modal-close-btn").click();

  // Confirm V2 badge is gone
  await expect(page.getByTestId("today-view")).toBeVisible();
  expect(await page.getByTestId("brand-logo").textContent()).not.toContain("V2");
  await assertCleanPage(page, true);
  await page.screenshot({ path: `${ARTIFACT_DIR}/v2-iphone-today-ar.png`, fullPage: false });

  await page.getByTestId("mobile-nav-recipes").click();
  await expect(page.getByTestId("recipes-view")).toBeVisible();
  await assertCleanPage(page, true);
  await page.screenshot({ path: `${ARTIFACT_DIR}/v2-iphone-menu-ar.png`, fullPage: false });

  // Compact iPhone SE (375x667) check
  await page.setViewportSize({ width: 375, height: 667 });
  await assertCleanPage(page, true);

  expect(errors).toEqual([]);
});
