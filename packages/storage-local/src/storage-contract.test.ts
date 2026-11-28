import { describe, expect, it } from "vitest";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import oracle from "../../../fixtures/SLICE-05/oracle.json" with { type: "json" };
import type { RecipeBundle, SavedWeeklyPlanRecord, WorkspaceExportSnapshot } from "food-core";
import { createSpyStoragePort, type StoragePort } from "./port.js";
import { InMemoryStorageAdapter } from "./memory-adapter.js";
import { DexieStorageAdapter } from "./dexie-adapter.js";
import { serializeWorkspaceJson } from "./portability.js";

interface AdapterHarness {
  readonly label: string;
  create(): {
    readonly port: StoragePort;
    close?(): Promise<void>;
  };
}

let dbSeq = 0;

const ADAPTER_HARNESSES: readonly AdapterHarness[] = [
  {
    label: "InMemoryStorageAdapter",
    create: () => ({
      port: createSpyStoragePort(new InMemoryStorageAdapter()),
    }),
  },
  {
    label: "DexieStorageAdapter (fake-indexeddb)",
    create: () => {
      dbSeq += 1;
      const adapter = new DexieStorageAdapter({
        dbName: `kitchen_os_test_${dbSeq}`,
        indexedDB: new IDBFactory(),
        IDBKeyRange,
      });
      return {
        port: adapter,
        close: async () => {
          adapter.close();
        },
      };
    },
  },
];

describe("SLICE-05 StoragePort Dual-Adapter Contract Suite", () => {
  const starterSnapshot = oracle.starter_workspace as unknown as WorkspaceExportSnapshot;

  describe.each(ADAPTER_HARNESSES)("$label", (harness) => {
    it("initializes starter Egypt data idempotently without overwriting edits", async () => {
      const ctx = harness.create();
      try {
        const firstInit = await ctx.port.initialize();
        expect(firstInit).toEqual({ ok: true, value: true });

        const ings = await ctx.port.listIngredients();
        expect(ings.ok).toBe(true);
        if (ings.ok) {
          expect(ings.value.length).toBeGreaterThanOrEqual(13);
          expect(ings.value.some((i) => i.id === "ing_quraish_loose")).toBe(true);
        }

        const profileRes = await ctx.port.getProfile();
        expect(profileRes.ok).toBe(true);
        if (!profileRes.ok) {
          throw new Error(profileRes.error.message);
        }

        const edited = await ctx.port.saveProfile({
          ...profileRes.value,
          weekly_budget_cap: 1350,
        });
        expect(edited.ok).toBe(true);

        // Second initialize MUST preserve user's edited weekly_budget_cap
        const secondInit = await ctx.port.initialize();
        expect(secondInit).toEqual({ ok: true, value: false });

        const profileAfter = await ctx.port.getProfile();
        expect(profileAfter.ok).toBe(true);
        if (profileAfter.ok) {
          expect(profileAfter.value.weekly_budget_cap).toBe(1350);
        }
      } finally {
        await ctx.close?.();
      }
    });

    it("supports plan saving, Pre-Shop Cross-Off, and local EGP price overrides", async () => {
      const ctx = harness.create();
      try {
        await ctx.port.initialize(starterSnapshot);
        const samplePlan = starterSnapshot.active_plan as SavedWeeklyPlanRecord;
        const saved = await ctx.port.saveWeeklyPlan(samplePlan);
        expect(saved.ok).toBe(true);

        const toggledOn = await ctx.port.setShoppingItemChecked("ing_quraish_tub", true);
        expect(toggledOn.ok).toBe(true);
        if (toggledOn.ok) {
          expect(toggledOn.value.checked_ingredient_ids).toContain("ing_quraish_tub");
          expect(toggledOn.value.checked_ingredient_ids).toContain("ing_lentils_dry");
        }

        const toggledOff = await ctx.port.setShoppingItemChecked("ing_lentils_dry", false);
        expect(toggledOff.ok).toBe(true);
        if (toggledOff.ok) {
          expect(toggledOff.value.checked_ingredient_ids).not.toContain("ing_lentils_dry");
        }

        const priceUpdated = await ctx.port.setIngredientPriceOverride(
          "ing_chicken_breast_baneh",
          205,
        );
        expect(priceUpdated.ok).toBe(true);
        if (priceUpdated.ok) {
          expect(priceUpdated.value.price_overrides_egp?.ing_chicken_breast_baneh).toBe(205);
        }

        const priceCleared = await ctx.port.setIngredientPriceOverride(
          "ing_chicken_breast_baneh",
          null,
        );
        expect(priceCleared.ok).toBe(true);
        if (priceCleared.ok) {
          expect(priceCleared.value.price_overrides_egp?.ing_chicken_breast_baneh).toBeUndefined();
        }
      } finally {
        await ctx.close?.();
      }
    });

    it("tracks batch completions, Level 1-3 mastery, idempotency, streaks, and Zen Mode", async () => {
      const ctx = harness.create();
      try {
        await ctx.port.initialize();
        const zenRes = await ctx.port.setZenMode(true);
        expect(zenRes.ok).toBe(true);
        if (zenRes.ok) {
          expect(zenRes.value.zen_mode_bool).toBe(true);
        }

        // Complete comp_baneh_pan_sear_neutral 3 times across 2 weeks + 1 duplicate replay
        const s1 = await ctx.port.recordBatchCompletion({
          session_id: "b1",
          completed_at_iso: "2026-11-11T12:00:00Z",
          completed_component_ids: ["comp_baneh_pan_sear_neutral"],
        });
        expect(s1.ok).toBe(true);

        const s2 = await ctx.port.recordBatchCompletion({
          session_id: "b2",
          completed_at_iso: "2026-11-12T12:00:00Z",
          completed_component_ids: ["comp_baneh_pan_sear_neutral"],
        });
        expect(s2.ok).toBe(true);

        // Duplicate replay of b2 MUST NOT increment count again
        const s2Dup = await ctx.port.recordBatchCompletion({
          session_id: "b2",
          completed_at_iso: "2026-11-12T12:00:00Z",
          completed_component_ids: ["comp_baneh_pan_sear_neutral"],
        });
        expect(s2Dup.ok).toBe(true);
        if (s2Dup.ok) {
          expect(s2Dup.value.duplicate_ignored).toBe(true);
        }

        // Next week -> reaches 3 cooks (PRO_CARD) & streak = 2 even while Zen Mode is enabled
        const s3 = await ctx.port.recordBatchCompletion({
          session_id: "b3",
          completed_at_iso: "2026-11-18T12:00:00Z",
          completed_component_ids: ["comp_baneh_pan_sear_neutral"],
        });
        expect(s3.ok).toBe(true);
        if (s3.ok) {
          expect(s3.value.duplicate_ignored).toBe(false);
          expect(s3.value.streak_state.current_streak_weeks).toBe(2);
          expect(s3.value.profile.zen_mode_bool).toBe(true);
        }

        const mastery = await ctx.port.getMasteryMap();
        expect(mastery.ok).toBe(true);
        if (mastery.ok) {
          expect(mastery.value.comp_baneh_pan_sear_neutral).toEqual({
            target_id: "comp_baneh_pan_sear_neutral",
            cook_count: 3,
            level: 3,
            is_mastered: true,
            card_mode: "PRO_CARD",
            remaining_to_mastery: 0,
          });
        }
      } finally {
        await ctx.close?.();
      }
    });

    it("exports and re-imports full workspace snapshots losslessly and merges RecipeBundles", async () => {
      const ctx = harness.create();
      try {
        await ctx.port.clearAll();
        const imp = await ctx.port.importSnapshot(starterSnapshot);
        expect(imp.ok).toBe(true);

        const exp1 = await ctx.port.exportSnapshot("2026-11-28T12:00:00Z");
        expect(exp1.ok).toBe(true);
        if (!exp1.ok) {
          throw new Error(exp1.error.message);
        }
        expect(exp1.value).toEqual(starterSnapshot);

        const jsonRes = serializeWorkspaceJson(exp1.value);
        expect(jsonRes).toEqual({ ok: true, value: oracle.portability_cases.canonical_json });

        // Merge an additional verified RecipeBundle without losing starter items
        const extraBundle: RecipeBundle = {
          bundle_version: "1.0",
          region: "EGYPT_NOV_2026",
          ingredients: [
            {
              id: "ing_cottage_herb",
              name: "Quraish Dill Herb Blend",
              name_ar: "جبنة قريش بالشبت",
              shelf_type: "PERISHABLE",
              aisle: "DAIRY_AND_EGGS",
              std_pack_g: 250,
              region_price_per_kg: 110,
              currency: "EGP",
              protein_100g: 16,
              fat_100g: 1.5,
              kcal_100g: 95,
              tolerance_g: 10,
            },
          ],
          components: [],
          meals: [],
        };
        const merged = await ctx.port.importRecipeBundle(extraBundle);
        expect(merged.ok).toBe(true);
        const ings = await ctx.port.listIngredients();
        expect(ings.ok).toBe(true);
        if (ings.ok) {
          expect(ings.value.some((i) => i.id === "ing_cottage_herb")).toBe(true);
          expect(ings.value.some((i) => i.id === "ing_foul_dry")).toBe(true);
        }
      } finally {
        await ctx.close?.();
      }
    });

    it("enforces contract parity on CRUD upserts, mealHistory, streakState, clearAll, custom plan IDs, and error codes", async () => {
      const ctx = harness.create();
      try {
        await ctx.port.initialize(starterSnapshot);

        // Missing active plan -> SLOT_NOT_FOUND
        const customCheck = await ctx.port.setShoppingItemChecked(
          "ing_foul_dry",
          true,
          "missing_id",
        );
        expect(customCheck.ok).toBe(false);
        if (!customCheck.ok) {
          expect(customCheck.error.code).toBe("SLOT_NOT_FOUND");
        }

        // Invalid price override -> INVALID_PRICE
        const badPrice = await ctx.port.setIngredientPriceOverride("ing_foul_dry", -5);
        expect(badPrice.ok).toBe(false);
        if (!badPrice.ok) {
          expect(badPrice.error.code).toBe("INVALID_PRICE");
        }

        // Custom plan ID parity across getActivePlan & exportSnapshot
        const customPlan: SavedWeeklyPlanRecord = {
          ...(starterSnapshot.active_plan as SavedWeeklyPlanRecord),
          id: "2026-W50",
          week_key: "2026-W50",
        };
        await ctx.port.clearAll();
        await ctx.port.saveWeeklyPlan(customPlan);
        expect((await ctx.port.getActivePlan("2026-W50")).ok).toBe(true);
        const expCustom = await ctx.port.exportSnapshot("2026-12-10T10:00:00Z");
        expect(expCustom.ok).toBe(true);
        if (expCustom.ok) {
          expect(expCustom.value.active_plan?.id).toBe("2026-W50");
        }

        // MealHistory, upserts, streakState, clearAll, and listBatchSessions ordering parity
        await ctx.port.appendMealHistory(starterSnapshot.meal_history);
        const hist = await ctx.port.listMealHistory();
        expect(hist.ok).toBe(true);
        if (hist.ok) {
          expect(hist.value.length).toBe(starterSnapshot.meal_history.length);
        }

        await ctx.port.upsertEquipment([starterSnapshot.equipment_catalog[0]!]);
        await ctx.port.upsertIngredients([starterSnapshot.ingredients[0]!]);
        await ctx.port.upsertComponents([starterSnapshot.components[0]!]);
        await ctx.port.upsertMeals([starterSnapshot.meals[0]!]);
        await ctx.port.saveStreakState(starterSnapshot.streak_state);
        const st = await ctx.port.getStreakState();
        expect(st).toEqual({ ok: true, value: starterSnapshot.streak_state });

        // Concurrent initialize / batch sorting parity
        await ctx.port.clearAll();
        await ctx.port.initialize();
        await ctx.port.recordBatchCompletion({
          session_id: "z_later",
          completed_at_iso: "2026-11-25T10:00:00Z",
          completed_component_ids: ["comp_baneh_pan_sear_neutral"],
        });
        await ctx.port.recordBatchCompletion({
          session_id: "a_earlier",
          completed_at_iso: "2026-11-18T10:00:00Z",
          completed_component_ids: ["comp_baneh_pan_sear_neutral"],
        });
        const sessions = await ctx.port.listBatchSessions();
        expect(sessions.ok).toBe(true);
        if (sessions.ok) {
          expect(sessions.value.map((s) => s.session_id)).toEqual(["a_earlier", "z_later"]);
        }

        // Duplicate session_id replay short-circuits before date validation across both adapters
        const dupBadDate = await ctx.port.recordBatchCompletion({
          session_id: "a_earlier",
          completed_at_iso: "bad-date",
          completed_component_ids: ["comp_baneh_pan_sear_neutral"],
        });
        expect(dupBadDate.ok).toBe(true);
        if (dupBadDate.ok) {
          expect(dupBadDate.value.duplicate_ignored).toBe(true);
        }
      } finally {
        await ctx.close?.();
      }
    });

    it("preserves prior recordBatchCompletion state when initialize runs afterward across both adapters", async () => {
      const ctx = harness.create();
      try {
        const pre = await ctx.port.recordBatchCompletion({
          session_id: "pre_init_session",
          completed_at_iso: "2026-11-28T10:00:00Z",
          completed_component_ids: ["comp_baneh_pan_sear_neutral"],
        });
        expect(pre.ok).toBe(true);

        const subsequentInit = await ctx.port.initialize();
        expect(subsequentInit).toEqual({ ok: true, value: false });

        const mastery = await ctx.port.getMasteryMap();
        expect(mastery.ok).toBe(true);
        if (mastery.ok) {
          expect(mastery.value.comp_baneh_pan_sear_neutral?.cook_count).toBe(1);
        }
      } finally {
        await ctx.close?.();
      }
    });
  });

  it("verifies Spy seam call logging and translated STORAGE_WRITE_FAILED / STORAGE_READ_FAILED recovery", async () => {
    const memory = new InMemoryStorageAdapter();
    const spy = createSpyStoragePort(memory);

    await spy.initialize();
    await spy.getProfile();
    await spy.exportSnapshot("2026-11-28T12:00:00Z");

    expect(spy.calls.map((c) => c.method)).toEqual(["initialize", "getProfile", "exportSnapshot"]);

    spy.setFaultOn("saveProfile", "STORAGE_WRITE_FAILED");
    const profileRes = await spy.getProfile();
    expect(profileRes.ok).toBe(true);
    if (profileRes.ok) {
      const failWrite = await spy.saveProfile({ ...profileRes.value, weekly_budget_cap: 9999 });
      expect(failWrite.ok).toBe(false);
      if (!failWrite.ok) {
        expect(failWrite.error.code).toBe("STORAGE_WRITE_FAILED");
      }
    }

    spy.setFaultOn("getProfile", "STORAGE_READ_FAILED");
    const failRead = await spy.getProfile();
    expect(failRead.ok).toBe(false);
    if (!failRead.ok) {
      expect(failRead.error.code).toBe("STORAGE_READ_FAILED");
    }
  });

  it("persists Dexie data across IndexedDB close + reopen and creates zero anti-feature tables", async () => {
    const sharedFactory = new IDBFactory();
    const dbName = "kitchen_os_reopen_verify";

    const adapter1 = new DexieStorageAdapter({
      dbName,
      indexedDB: sharedFactory,
      IDBKeyRange,
    });
    expect(await adapter1.initialize(starterSnapshot)).toEqual({ ok: true, value: true });
    await adapter1.setShoppingItemChecked("ing_cocoa_powder", true);
    await adapter1.recordBatchCompletion({
      session_id: "sess_reopen_1",
      completed_at_iso: "2026-11-29T10:00:00Z",
      completed_component_ids: ["comp_foul_batch_pot"],
    });
    const storeNames = adapter1.listObjectStoreNames();
    expect(storeNames).not.toContain("calorie_diary");
    expect(storeNames).not.toContain("pantry_grams");
    expect(storeNames).not.toContain("health_scores");
    expect(storeNames).not.toContain("leaderboards");
    adapter1.close();

    // Open brand-new adapter against same IndexedDB instance
    const adapter2 = new DexieStorageAdapter({
      dbName,
      indexedDB: sharedFactory,
      IDBKeyRange,
    });
    try {
      expect(await adapter2.initialize()).toEqual({ ok: true, value: false });
      const planRes = await adapter2.getActivePlan();
      expect(planRes.ok).toBe(true);
      if (planRes.ok) {
        expect(planRes.value?.checked_ingredient_ids).toContain("ing_cocoa_powder");
      }
      const mastery = await adapter2.getMasteryMap();
      expect(mastery.ok).toBe(true);
      if (mastery.ok) {
        expect(mastery.value.comp_foul_batch_pot?.cook_count).toBe(1);
      }
    } finally {
      adapter2.close();
    }
  });

  it("translates real Dexie IndexedDB failures into STORAGE_READ_FAILED / STORAGE_WRITE_FAILED", async () => {
    const brokenFactory = {
      open() {
        throw new Error("QuotaExceededError: disk full");
      },
      deleteDatabase() {
        throw new Error("QuotaExceededError: delete blocked");
      },
      cmp() {
        return 0;
      },
      databases: async () => [],
    } as unknown as IDBFactory;

    const broken = new DexieStorageAdapter({
      dbName: "broken_db",
      indexedDB: brokenFactory,
      IDBKeyRange,
    });
    const readRes = await broken.getProfile();
    expect(readRes.ok).toBe(false);
    if (!readRes.ok) {
      expect(readRes.error.code).toBe("STORAGE_READ_FAILED");
    }
    const writeRes = await broken.saveProfile(starterSnapshot.profile);
    expect(writeRes.ok).toBe(false);
    if (!writeRes.ok) {
      expect(writeRes.error.code).toBe("STORAGE_WRITE_FAILED");
    }
    broken.close();
  });
});
