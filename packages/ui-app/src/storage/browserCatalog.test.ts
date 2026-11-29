import { generateWeeklyPlan } from "food-core";
import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspaceSeed,
  InMemoryStorageAdapter,
  syncBuiltInCookbookCatalog,
} from "storage-local";
import { buildTodayViewModel } from "../state/todayBatchModel.js";
import { loadWorkspaceSnapshotData, persistRecipeMediaUpdate } from "./workspaceStorage.js";

describe("syncBuiltInCookbookCatalog", () => {
  it("upgrades stale blueprint IndexedDB entries to verified WebP photos and appends cookbook additions without touching user photos", async () => {
    const adapter = new InMemoryStorageAdapter();
    const staleSeed = createDefaultWorkspaceSeed("2026-11-28T12:00:00Z");
    const baseMeal = staleSeed.meals[0];
    if (!baseMeal) {
      throw new Error("Expected at least one seed meal in default workspace");
    }

    const customStaleBlueprintMeal = {
      ...baseMeal,
      id: "meal_custom_stale_blueprint",
      name: "Custom Unphotographed Meal",
      name_ar: "وجبة بدون صورة",
      media: {
        image_source: "blueprint" as const,
        image_path: "/recipes/meal_custom_stale_blueprint.webp",
        blueprint_vessel: "bowl" as const,
      },
    };

    const staleCookbookAdditionMeal = {
      ...baseMeal,
      id: "meal_bf_skillet_oat_egg_flatcake",
      name: "Skillet Crisp Oat & Egg Flatcake",
      name_ar: "فطيرة الشوفان والبيض المقرمشة في الطاسة",
      media: {
        image_source: "cookbook" as const,
        image_path: "/recipes/stale_oat_flatcake_v1.webp",
        source_ref: "Old Cookbook p.1",
        blueprint_vessel: "skillet" as const,
      },
    };

    // Simulate an older browser session whose IndexedDB stored starter recipes as blueprints
    // (some with stale `image_path` fields) plus outdated `web_og` / `cookbook` entries,
    // while keeping one user-uploaded photo on meal_baneh_adas_warm_bowl.
    const downgraded = {
      ...staleSeed,
      components: staleSeed.components.map((c) =>
        c.id === "comp_foul_batch_pot"
          ? {
              ...c,
              media: {
                image_source: "web_og" as const,
                image_path: "/recipes/stale_foul_old.webp",
                source_ref: "https://example.com/stale-foul-v1",
                blueprint_vessel: c.media?.blueprint_vessel ?? ("pot" as const),
              },
            }
          : {
              ...c,
              media: {
                image_source: "blueprint" as const,
                blueprint_vessel: c.media?.blueprint_vessel ?? ("pot" as const),
              },
            },
      ),
      meals: [
        ...staleSeed.meals.map((m) =>
          m.id === "meal_baneh_adas_warm_bowl"
            ? {
                ...m,
                media: {
                  image_source: "user_photo" as const,
                  blob_key: "recipe-media:meal_baneh_adas_warm_bowl",
                  blueprint_vessel: "bowl" as const,
                },
              }
            : {
                ...m,
                media: {
                  image_source: "blueprint" as const,
                  image_path: `/recipes/${m.id}.webp`,
                  blueprint_vessel: m.media?.blueprint_vessel ?? ("plate" as const),
                },
              },
        ),
        customStaleBlueprintMeal,
        staleCookbookAdditionMeal,
      ],
    };

    const initRes = await adapter.initialize(downgraded);
    expect(initRes).toEqual({ ok: true, value: true });

    await syncBuiltInCookbookCatalog(adapter);

    const [compsRes, mealsRes] = await Promise.all([adapter.listComponents(), adapter.listMeals()]);
    expect(compsRes.ok).toBe(true);
    expect(mealsRes.ok).toBe(true);
    if (!compsRes.ok || !mealsRes.ok) return;

    const compById = new Map(compsRes.value.map((c) => [c.id, c]));
    const byId = new Map(mealsRes.value.map((m) => [m.id, m]));

    // Upgraded existing seed web_og components & additions
    for (const id of [
      "comp_adas_simmer_base",
      "comp_foul_batch_pot",
      "comp_boiled_eggs_batch",
      "comp_tahini_quraish_sauce",
      "comp_spiced_yogurt_garlic_sauce",
      "comp_quraish_yogurt_whipped_base",
      "comp_baneh_pan_sear_neutral",
      "comp_steamed_rice_batch",
    ]) {
      expect(compById.get(id)?.media?.image_source).toBe("web_og");
      expect(compById.get(id)?.media?.image_path).toBe(`/recipes/${id}.webp`);
      expect(compById.get(id)?.media?.source_ref).toMatch(/^https?:\/\//);
    }
    expect(compById.get("comp_foul_batch_pot")?.media).toMatchObject({
      image_source: "web_og",
      image_path: "/recipes/comp_foul_batch_pot.webp",
      source_ref: "https://www.blendwithspices.com/ful-medames-egyptian-fava-beans/",
    });

    // Upgraded existing seed meals (`web_og`)
    expect(byId.get("meal_tuna_quraish_crunch_lunch")?.media).toMatchObject({
      image_source: "web_og",
      image_path: "/recipes/meal_tuna_quraish_crunch_lunch.webp",
      source_ref: "https://www.ketofocus.com/recipes/tuna-and-cottage-cheese-bowl/",
    });
    for (const id of [
      "meal_tuna_quraish_crunch_lunch",
      "meal_baneh_yogurt_garlic_skillet",
      "meal_foul_egg_shakshuka_pan",
      "meal_adas_quraish_power_bowl",
      "meal_tuna_foul_protein_salad",
      "meal_eggs_quraish_tahini_plate",
      "meal_tuna_lentil_dukkah_bowl",
      "meal_baneh_foul_smoky_bowl",
      "meal_foul_tahini_protein_plate",
      "meal_lentil_citrus_egg_lunch",
      "meal_baneh_garlic_lentil_lunch",
      "meal_quraish_espresso_tiramisu",
      "meal_quraish_vanilla_oat_parfait",
    ]) {
      expect(byId.get(id)?.media?.image_source).toBe("web_og");
      expect(byId.get(id)?.media?.image_path).toBe(`/recipes/${id}.webp`);
      expect(byId.get(id)?.media?.source_ref).toMatch(/^https?:\/\//);
    }

    // Newly merged cookbook-photo meals from egypt-starter-bundle & egypt-cookbook-additions
    const expectedCookbookMeals = [
      "meal_ln_tuna_rice_cakes_open",
      "meal_bf_skillet_oat_egg_flatcake",
      "meal_quraish_cocoa_protein_mousse",
      "meal_dn_cacciatore_chicken_lentil_bowl",
      "meal_ln_citrus_orange_chicken_bowl",
      "meal_bf_spinach_quraish_omelette",
      "meal_dessert_quraish_berry_dream",
    ];
    for (const id of expectedCookbookMeals) {
      expect(byId.get(id)?.media?.image_source).toBe("cookbook");
      expect(byId.get(id)?.media?.image_path).toBe(`/recipes/${id}.webp`);
      expect((byId.get(id)?.instructions ?? []).length).toBeGreaterThanOrEqual(2);
    }

    // Distinct tuna dish photos (no duplicate filename/source sharing between the two tuna rice cake dishes)
    expect(byId.get("meal_tuna_quraish_crunch_lunch")?.media?.image_path).not.toBe(
      byId.get("meal_ln_tuna_rice_cakes_open")?.media?.image_path,
    );

    // Stale blueprint `image_path` stripped cleanly; custom user_photo preserved intact
    expect(byId.get("meal_custom_stale_blueprint")?.media?.image_source).toBe("blueprint");
    expect(byId.get("meal_custom_stale_blueprint")?.media?.image_path).toBeUndefined();
    expect(byId.get("meal_baneh_adas_warm_bowl")?.media).toEqual({
      image_source: "user_photo",
      blob_key: "recipe-media:meal_baneh_adas_warm_bowl",
      blueprint_vessel: "bowl",
    });
  });

  it("links Today view and activePlan entries dynamically to canonical catalog meals without data redundancy", async () => {
    const adapter = new InMemoryStorageAdapter();
    const seed = createDefaultWorkspaceSeed("2026-11-28T12:00:00Z");

    const generated = generateWeeklyPlan({
      components: seed.components,
      meals: seed.meals.map((m) => ({
        ...m,
        media: {
          image_source: "blueprint",
          blueprint_vessel: m.media?.blueprint_vessel ?? "plate",
        },
      })),
      ingredients: seed.ingredients,
      equipment_catalog: seed.equipment_catalog,
      profile: seed.profile,
      seed: 42,
    });
    expect(generated.ok).toBe(true);
    if (!generated.ok) return;

    // Persist an older workspace where activePlan entries still carry blueprint copies of meals
    await adapter.initialize({
      ...seed,
      meals: seed.meals.map((m) => ({
        ...m,
        media: {
          image_source: "blueprint",
          blueprint_vessel: m.media?.blueprint_vessel ?? "plate",
        },
      })),
      active_plan: {
        id: "active",
        week_key: "2026-W48",
        saved_at_iso: "2026-11-28T12:00:00Z",
        plan: generated.value,
      },
    });

    // Reconciling catalog upgrades BOTH catalog meals AND stale scheduled entries in activePlan
    await syncBuiltInCookbookCatalog(adapter);
    const snapRes = await loadWorkspaceSnapshotData(adapter);
    expect(snapRes.ok).toBe(true);
    if (!snapRes.ok || !snapRes.value.activePlan) return;

    for (const entry of snapRes.value.activePlan.plan.entries) {
      expect(entry.meal.media?.image_source).not.toBe("blueprint");
      expect(entry.meal.media?.image_path).toBe(`/recipes/${entry.meal.id}.webp`);
    }

    // Simulate editing a catalog meal title/photo in memory (without separately mutating activePlan):
    // buildTodayViewModel must resolve live catalog data with zero divergence.
    const todayBefore = buildTodayViewModel(snapRes.value, snapRes.value.activePlan, 0);
    expect(todayBefore.ok).toBe(true);
    if (!todayBefore.ok || !todayBefore.value.nextMeal) return;

    const targetMealId = todayBefore.value.nextMeal.entry.meal.id;
    const editedSnapshot = {
      ...snapRes.value,
      meals: snapRes.value.meals.map((m) =>
        m.id === targetMealId ? { ...m, name: "Edited Canonical Dinner Title" } : m,
      ),
    };
    const todayLinked = buildTodayViewModel(editedSnapshot, snapRes.value.activePlan, 0);
    expect(todayLinked.ok).toBe(true);
    if (!todayLinked.ok || !todayLinked.value.nextMeal) return;
    expect(todayLinked.value.nextMeal.entry.meal.name).toBe("Edited Canonical Dinner Title");

    // Capturing/updating a photo persists onto the canonical meal AND relinks activePlan in storage
    const userPhotoMedia = {
      image_source: "user_photo" as const,
      blob_key: `recipe-media:${targetMealId}`,
      blueprint_vessel: "bowl" as const,
    };
    const persistRes = await persistRecipeMediaUpdate({
      port: adapter,
      snapshot: snapRes.value,
      recipeId: targetMealId,
      nextMedia: userPhotoMedia,
    });
    expect(persistRes.ok).toBe(true);

    const reloadedRes = await loadWorkspaceSnapshotData(adapter);
    expect(reloadedRes.ok).toBe(true);
    if (!reloadedRes.ok || !reloadedRes.value.activePlan) return;
    expect(reloadedRes.value.meals.find((m) => m.id === targetMealId)?.media).toEqual(
      userPhotoMedia,
    );
    const reloadedToday = buildTodayViewModel(reloadedRes.value, reloadedRes.value.activePlan, 0);
    expect(reloadedToday.ok).toBe(true);
    if (!reloadedToday.ok || !reloadedToday.value.nextMeal) return;
    expect(reloadedToday.value.nextMeal.entry.meal.media).toEqual(userPhotoMedia);
  });
});
