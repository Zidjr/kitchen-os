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

  const imgs = page.locator("img");
  const imgCount = await imgs.count();
  for (let i = 0; i < imgCount; i += 1) {
    const img = imgs.nth(i);
    if (await img.isVisible()) {
      await img.scrollIntoViewIfNeeded();
    }
  }

  await expect
    .poll(async () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll("img"))
          .filter((img) => {
            const rect = img.getBoundingClientRect();
            const isRendered = rect.width > 0 && rect.height > 0;
            return isRendered && (!img.complete || img.naturalWidth <= 0);
          })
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
        const todayHeroPhoto = page.locator(
          '[data-testid="today-next-assembly-card"] img[data-testid^="recipe-plate-photo-"]',
        );
        await expect(todayHeroPhoto).toBeVisible();
        await expect
          .poll(async () =>
            todayHeroPhoto.evaluate(
              (img) =>
                (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
            ),
          )
          .toBe(true);
        const todayHeroSrc = (await todayHeroPhoto.getAttribute("src")) ?? "";
        const todayHeroTestId = (await todayHeroPhoto.getAttribute("data-testid")) ?? "";
        const todayHeroMealId = todayHeroTestId.replace("recipe-plate-photo-", "");
        await assertCleanImagesAndViewport(page);

        const navPrefix = vp.width < 768 ? "bottom-nav" : "nav-view";

        await page.getByTestId(`${navPrefix}-planner`).click();
        await page.waitForSelector('[data-testid="weekly-planner-view"]');
        await assertCleanImagesAndViewport(page);

        await page.getByTestId(`${navPrefix}-codex`).click();
        await page.waitForSelector('[data-testid="codex-grid"]');
        const codexMatchingPhoto = page.getByTestId(`recipe-plate-photo-${todayHeroMealId}`);
        await expect(codexMatchingPhoto).toHaveAttribute("src", todayHeroSrc);
        const expectedPhotos: readonly (readonly [string, string])[] = [
          // 10 Batch Components (100% photographed)
          ["comp_adas_simmer_base", "comp_adas_simmer_base.webp"],
          ["comp_baneh_pan_sear_neutral", "comp_baneh_pan_sear_neutral.webp"],
          ["comp_boiled_eggs_batch", "comp_boiled_eggs_batch.webp"],
          ["comp_foul_batch_pot", "comp_foul_batch_pot.webp"],
          ["comp_quraish_yogurt_whipped_base", "comp_quraish_yogurt_whipped_base.webp"],
          ["comp_spiced_yogurt_garlic_sauce", "comp_spiced_yogurt_garlic_sauce.webp"],
          ["comp_tahini_quraish_sauce", "comp_tahini_quraish_sauce.webp"],
          ["comp_steamed_rice_batch", "comp_steamed_rice_batch.webp"],
          ["comp_cacciatore_chicken_skillet", "meal_dn_cacciatore_chicken_lentil_bowl.webp"],
          ["comp_citrus_orange_chicken_skillet", "meal_ln_citrus_orange_chicken_bowl.webp"],
          // 21 Meals (100% photographed)
          ["meal_baneh_adas_warm_bowl", "meal_baneh_adas_warm_bowl.webp"],
          ["meal_baneh_yogurt_garlic_skillet", "meal_baneh_yogurt_garlic_skillet.webp"],
          ["meal_foul_egg_shakshuka_pan", "meal_foul_egg_shakshuka_pan.webp"],
          ["meal_adas_quraish_power_bowl", "meal_adas_quraish_power_bowl.webp"],
          ["meal_tuna_foul_protein_salad", "meal_tuna_foul_protein_salad.webp"],
          ["meal_eggs_quraish_tahini_plate", "meal_eggs_quraish_tahini_plate.webp"],
          ["meal_tuna_lentil_dukkah_bowl", "meal_tuna_lentil_dukkah_bowl.webp"],
          ["meal_baneh_foul_smoky_bowl", "meal_baneh_foul_smoky_bowl.webp"],
          ["meal_foul_tahini_protein_plate", "meal_foul_tahini_protein_plate.webp"],
          ["meal_lentil_citrus_egg_lunch", "meal_lentil_citrus_egg_lunch.webp"],
          ["meal_tuna_quraish_crunch_lunch", "meal_tuna_quraish_crunch_lunch.webp"],
          ["meal_baneh_garlic_lentil_lunch", "meal_baneh_garlic_lentil_lunch.webp"],
          ["meal_quraish_espresso_tiramisu", "meal_quraish_espresso_tiramisu.webp"],
          ["meal_quraish_vanilla_oat_parfait", "meal_quraish_vanilla_oat_parfait.webp"],
          ["meal_dn_cacciatore_chicken_lentil_bowl", "meal_dn_cacciatore_chicken_lentil_bowl.webp"],
          ["meal_ln_citrus_orange_chicken_bowl", "meal_ln_citrus_orange_chicken_bowl.webp"],
          ["meal_bf_spinach_quraish_omelette", "meal_bf_spinach_quraish_omelette.webp"],
          ["meal_dessert_quraish_berry_dream", "meal_dessert_quraish_berry_dream.webp"],
          ["meal_ln_tuna_rice_cakes_open", "meal_ln_tuna_rice_cakes_open.webp"],
          ["meal_bf_skillet_oat_egg_flatcake", "meal_bf_skillet_oat_egg_flatcake.webp"],
          ["meal_quraish_cocoa_protein_mousse", "meal_quraish_cocoa_protein_mousse.webp"],
        ];
        expect(expectedPhotos).toHaveLength(31);
        for (const [recipeId, webpFile] of expectedPhotos) {
          const photo = page.getByTestId(`recipe-plate-photo-${recipeId}`);
          await photo.scrollIntoViewIfNeeded();
          await expect(photo).toBeVisible();
          await expect(photo).toHaveAttribute(
            "src",
            new RegExp(`${webpFile.replace(".", "\\.")}$`),
          );
          await expect
            .poll(async () =>
              photo.evaluate(
                (img) =>
                  (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
              ),
            )
            .toBe(true);
        }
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
