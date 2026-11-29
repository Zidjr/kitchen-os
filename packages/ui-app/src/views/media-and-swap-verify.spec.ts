import { test, expect, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;

interface RuntimeCollectors {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  readonly badResponses: string[];
}

function attachCollectors(page: Page): RuntimeCollectors {
  const collectors: RuntimeCollectors = {
    consoleErrors: [],
    pageErrors: [],
    badResponses: [],
  };
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      collectors.consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    collectors.pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      collectors.badResponses.push(`${res.status()} ${res.url()}`);
    }
  });
  return collectors;
}

async function assertCleanImagesAndViewport(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);

  await expect
    .poll(async () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll("img"))
          .filter((img) => !img.complete || img.naturalWidth <= 0)
          .map((img) => img.getAttribute("src") ?? img.alt),
      ),
    )
    .toEqual([]);
}

for (const vp of VIEWPORTS) {
  for (const lang of ["en", "ar"] as const) {
    for (const theme of ["daylight", "evening"] as const) {
      test(`4-tab media, zero-404, zero-overflow (${vp.name}, ${lang}, ${theme})`, async ({
        page,
      }) => {
        const errors = attachCollectors(page);
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`/?view=today&lang=${lang}&theme=${theme}`);

        await page.waitForSelector('[data-testid="today-cards-grid"]');
        await assertCleanImagesAndViewport(page);

        const navPrefix = vp.width < 768 ? "bottom-nav" : "nav-view";

        await page.getByTestId(`${navPrefix}-planner`).click();
        await page.waitForSelector('[data-testid="weekly-planner-view"]');
        await assertCleanImagesAndViewport(page);

        await page.getByTestId(`${navPrefix}-codex`).click();
        await page.waitForSelector('[data-testid="codex-grid"]');
        const realPhoto = page.getByTestId("recipe-plate-photo-meal_tuna_quraish_crunch_lunch");
        await realPhoto.scrollIntoViewIfNeeded();
        await expect(realPhoto).toBeVisible();
        await expect(realPhoto).toHaveAttribute("src", /meal_tuna_quraish_crunch_lunch\.webp$/);
        await expect
          .poll(async () =>
            realPhoto.evaluate(
              (img) =>
                (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
            ),
          )
          .toBe(true);
        await assertCleanImagesAndViewport(page);

        await page.getByTestId(`${navPrefix}-gear`).click();
        await page.waitForSelector('[data-testid="gear-locker-view"]');
        await assertCleanImagesAndViewport(page);

        expect(errors.consoleErrors).toEqual([]);
        expect(errors.pageErrors).toEqual([]);
        expect(errors.badResponses).toEqual([]);
      });
    }
  }
}

test("Today Meal Swap button opens MealSwapDrawer, applies swap, and persists reload", async ({
  page,
}) => {
  const errors = attachCollectors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?view=today&lang=en");

  await page.waitForSelector('[data-testid="today-cards-grid"]');
  const titleBefore = await page
    .locator('[data-testid="today-next-assembly-card"] h3')
    .first()
    .textContent();

  await page.getByTestId("today-swap-meal-button").click();
  const drawer = page.getByTestId("meal-swap-drawer");
  await expect(drawer).toBeVisible();

  const applyButtons = drawer.locator(
    '[data-testid^="apply-swap-"], [data-testid^="apply-fallback-swap-"]',
  );
  const candidateCount = await applyButtons.count();
  expect(candidateCount).toBeGreaterThan(0);

  const firstApplyBtn = applyButtons.first();
  const firstTestId = (await firstApplyBtn.getAttribute("data-testid")) ?? "";
  const swappedMealId = firstTestId.replace(/^apply-(?:fallback-)?swap-/, "");
  expect(swappedMealId.length).toBeGreaterThan(0);

  await firstApplyBtn.click();
  await expect(drawer).toBeHidden();

  const notice = page.getByTestId("today-swap-notice");
  await expect(notice).toBeVisible();

  await page.reload();
  await page.waitForSelector('[data-testid="today-cards-grid"]');
  const plateMedia = page.getByTestId(`recipe-plate-media-${swappedMealId}`);
  const stillVisible = await plateMedia.isVisible().catch(() => false);
  const titleAfter = await page
    .locator('[data-testid="today-next-assembly-card"] h3')
    .first()
    .textContent();
  expect(stillVisible || titleAfter !== titleBefore).toBe(true);

  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
  expect(errors.badResponses).toEqual([]);
});
