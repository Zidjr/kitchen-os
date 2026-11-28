import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-05/oracle.json" with { type: "json" };
import {
  generateWeeklyPlan,
  isDessertSlotCompliant,
  toMealHistoryEntry,
  type Capability,
  type WorkspaceExportSnapshot,
} from "food-core";
import {
  EGYPT_STARTER_BUNDLE,
  DEFAULT_EQUIPMENT_CATALOG,
  DEFAULT_STARTER_PROFILE,
  createDefaultWorkspaceSeed,
} from "./seed.js";
import {
  FORBIDDEN_ANTI_FEATURE_KEYS,
  exportWorkspaceMarkdown,
  parseRecipeBundleJson,
  parseWorkspaceJson,
  serializeWorkspaceJson,
  validateRecipeBundle,
  validateWorkspaceSnapshot,
} from "./portability.js";

describe("SLICE-05 Lossless JSON & Bilingual Markdown Portability + Seed Validation", () => {
  const starterSnapshot = oracle.starter_workspace as unknown as WorkspaceExportSnapshot;

  it("serializes canonical sorted JSON matching the oracle byte-for-byte regardless of input array order", () => {
    const serialized = serializeWorkspaceJson(starterSnapshot);
    expect(serialized.ok).toBe(true);
    if (!serialized.ok) {
      throw new Error(serialized.error.message);
    }
    expect(serialized.value).toBe(oracle.portability_cases.canonical_json);

    // Shuffle entity collections -> export must still be byte-for-byte identical
    const shuffled: WorkspaceExportSnapshot = {
      ...starterSnapshot,
      equipment_catalog: [...starterSnapshot.equipment_catalog].reverse(),
      ingredients: [...starterSnapshot.ingredients].reverse(),
      components: [...starterSnapshot.components].reverse(),
      meals: [...starterSnapshot.meals].reverse(),
      batch_sessions: [...starterSnapshot.batch_sessions].reverse(),
      meal_history: [...starterSnapshot.meal_history].reverse(),
      streak_state: {
        ...starterSnapshot.streak_state,
        completed_prep_week_keys: [
          ...starterSnapshot.streak_state.completed_prep_week_keys,
        ].reverse(),
      },
    };
    const serializedShuffled = serializeWorkspaceJson(shuffled);
    expect(serializedShuffled).toEqual(serialized);
  });

  it("maintains strict lossless import -> export -> import round-trip structural equality", () => {
    const json1 = serializeWorkspaceJson(starterSnapshot);
    expect(json1.ok).toBe(true);
    if (!json1.ok) {
      throw new Error(json1.error.message);
    }

    const imported1 = parseWorkspaceJson(json1.value);
    expect(imported1.ok).toBe(true);
    if (!imported1.ok) {
      throw new Error(imported1.error.message);
    }
    expect(imported1.value).toEqual(starterSnapshot);

    const json2 = serializeWorkspaceJson(imported1.value);
    expect(json2).toEqual(json1);
  });

  it("renders deterministic bilingual EN/AR Markdown matching standard and Zen Mode oracles", () => {
    const mdStandard = exportWorkspaceMarkdown(starterSnapshot);
    expect(mdStandard.ok).toBe(true);
    if (mdStandard.ok) {
      expect(mdStandard.value).toBe(oracle.portability_cases.markdown_standard);
    }

    const zenSnapshot: WorkspaceExportSnapshot = {
      ...starterSnapshot,
      profile: {
        ...starterSnapshot.profile,
        zen_mode_bool: true,
      },
    };
    const mdZen = exportWorkspaceMarkdown(zenSnapshot);
    expect(mdZen.ok).toBe(true);
    if (mdZen.ok) {
      expect(mdZen.value).toBe(oracle.portability_cases.markdown_zen);
      expect(mdZen.value).toContain("Zen Mode Active (streak counters hidden)");
    }

    // Fallback when active_plan is null lists grouped ingredient checklist
    const noPlanSnapshot: WorkspaceExportSnapshot = {
      ...starterSnapshot,
      active_plan: null,
    };
    const mdNoPlan = exportWorkspaceMarkdown(noPlanSnapshot);
    expect(mdNoPlan.ok).toBe(true);
    if (mdNoPlan.ok) {
      expect(mdNoPlan.value).toContain("_No active weekly plan saved._");
      expect(mdNoPlan.value).toContain("Dry Fava Beans (Foul)");
    }
  });

  it("seeds valid Egypt Nov-2026 staples and no-bake protein tiramisu compatible with food-core", () => {
    const seed = createDefaultWorkspaceSeed("2026-11-28T12:00:00Z");
    expect(validateWorkspaceSnapshot(seed).ok).toBe(true);
    expect(validateRecipeBundle(EGYPT_STARTER_BUNDLE).ok).toBe(true);
    expect(seed.equipment_catalog).toEqual(DEFAULT_EQUIPMENT_CATALOG);
    expect(seed.profile.currency).toBe(DEFAULT_STARTER_PROFILE.currency);
    expect(seed.ingredients.length).toBeGreaterThanOrEqual(13);

    // Check tiramisu dessert compliance directly through food-core domain gate
    const compsById = new Map(EGYPT_STARTER_BUNDLE.components.map((c) => [c.id, c]));
    const ingsById = new Map(EGYPT_STARTER_BUNDLE.ingredients.map((i) => [i.id, i]));
    const dessert = EGYPT_STARTER_BUNDLE.meals.find((m) => m.slot === "DESSERT");
    expect(dessert).toBeDefined();
    if (dessert) {
      const caps = new Set<Capability>([
        "SEAR_SAUTE",
        "BOIL_SIMMER",
        "DEEP_PAN",
        "COVERED_SKILLET",
        "CHOP_MINCE",
        "PUREE_SOFT",
        "WHIP_EMULSIFY",
        "REFRIGERATION",
        "FREEZER",
      ]);
      expect(isDessertSlotCompliant(dessert, compsById, ingsById, caps)).toEqual({
        ok: true,
        value: true,
      });
    }

    // Verify starter catalog plans cleanly via food-core SLICE-04 solver
    const planRes = generateWeeklyPlan({
      components: EGYPT_STARTER_BUNDLE.components,
      meals: EGYPT_STARTER_BUNDLE.meals,
      ingredients: EGYPT_STARTER_BUNDLE.ingredients,
      equipment_catalog: DEFAULT_EQUIPMENT_CATALOG,
      profile: DEFAULT_STARTER_PROFILE,
      seed: 42,
      slots: ["LUNCH", "DINNER", "DESSERT"],
    });
    expect(planRes.ok).toBe(true);
    if (planRes.ok) {
      expect(planRes.value.entries.length).toBe(21);
    }

    const bundleJson = JSON.stringify(EGYPT_STARTER_BUNDLE);
    const parsedBundle = parseRecipeBundleJson(bundleJson);
    expect(parsedBundle).toEqual({ ok: true, value: EGYPT_STARTER_BUNDLE });
  });

  it("rejects unsupported versions, malformed JSON, non-finite numbers, dangling refs, and anti-feature fields", () => {
    for (const invalid of oracle.invalid_import_payloads) {
      const res = validateWorkspaceSnapshot(invalid.payload);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe(invalid.expected_error);
      }
    }

    // Check every explicitly banned anti-feature key anywhere recursively
    expect(FORBIDDEN_ANTI_FEATURE_KEYS.length).toBeGreaterThanOrEqual(7);
    for (const badKey of FORBIDDEN_ANTI_FEATURE_KEYS) {
      const tainted = {
        ...starterSnapshot,
        profile: {
          ...starterSnapshot.profile,
          [badKey]: 100,
        },
      };
      const res = validateWorkspaceSnapshot(tainted);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_IMPORT_BUNDLE");
      }
    }

    expect(parseWorkspaceJson("{invalid-json").ok).toBe(false);
    expect(parseRecipeBundleJson('{"bundle_version":"1.0"}').ok).toBe(false);
    expect(
      validateRecipeBundle({
        ...EGYPT_STARTER_BUNDLE,
        ingredients: [
          {
            ...EGYPT_STARTER_BUNDLE.ingredients[0],
            region_price_per_kg: Number.NaN,
          },
        ],
      }).ok,
    ).toBe(false);

    // Malformed nested structures, duplicate sessions, invalid grams, Infinity, and missing snapshot ingredients
    expect(
      validateWorkspaceSnapshot({
        ...starterSnapshot,
        active_plan: {},
      }).ok,
    ).toBe(false);

    expect(
      validateWorkspaceSnapshot({
        ...starterSnapshot,
        streak_state: { current_streak_weeks: 1 },
      }).ok,
    ).toBe(false);

    expect(
      validateWorkspaceSnapshot({
        ...starterSnapshot,
        components: [
          {
            ...starterSnapshot.components[0],
            workarounds: undefined,
          },
        ],
      }).ok,
    ).toBe(false);

    expect(
      validateWorkspaceSnapshot({
        ...starterSnapshot,
        batch_sessions: [starterSnapshot.batch_sessions[0], starterSnapshot.batch_sessions[0]],
      }).ok,
    ).toBe(false);

    expect(
      validateWorkspaceSnapshot({
        ...starterSnapshot,
        profile: { ...starterSnapshot.profile, weekly_budget_cap: Number.POSITIVE_INFINITY },
      }).ok,
    ).toBe(false);

    // Self-contained WorkspaceExportSnapshot must include referenced ingredient in snapshot.ingredients
    expect(
      validateWorkspaceSnapshot({
        ...starterSnapshot,
        ingredients: starterSnapshot.ingredients.filter((i) => i.id !== "ing_chicken_breast_baneh"),
      }).ok,
    ).toBe(false);

    expect(
      validateRecipeBundle({
        ...EGYPT_STARTER_BUNDLE,
        components: [
          {
            ...EGYPT_STARTER_BUNDLE.components[0],
            ingredient_usages: [
              { ingredient_id: "ing_chicken_breast_baneh", grams_per_serving: 0 },
            ],
          },
        ],
      }).ok,
    ).toBe(false);

    // Normalizes -0 cleanly during validation & JSON round-trip
    const withNegZero = validateWorkspaceSnapshot({
      ...starterSnapshot,
      profile: {
        ...starterSnapshot.profile,
        daily_fat_cap_g: -0,
      },
    });
    expect(withNegZero.ok).toBe(true);
    if (withNegZero.ok) {
      expect(Object.is(withNegZero.value.profile.daily_fat_cap_g, -0)).toBe(false);
    }

    // Accepts canonical food-core MealHistoryEntry (without component_ids/sensory_contrasts_count) + negative history day_index
    const compsById = new Map(starterSnapshot.components.map((c) => [c.id, c]));
    const histRes = toMealHistoryEntry(starterSnapshot.meals[0]!, 0, compsById);
    expect(histRes.ok).toBe(true);
    if (histRes.ok) {
      const withCanonicalHistory: WorkspaceExportSnapshot = {
        ...starterSnapshot,
        meal_history: [{ ...histRes.value, day_index: -2 }],
      };
      const serializedHist = serializeWorkspaceJson(withCanonicalHistory);
      expect(serializedHist.ok).toBe(true);
      if (serializedHist.ok) {
        const reparsedHist = parseWorkspaceJson(serializedHist.value);
        expect(reparsedHist).toEqual({ ok: true, value: withCanonicalHistory });
      }
    }

    expect(
      validateWorkspaceSnapshot({
        ...starterSnapshot,
        meal_history: [
          {
            day_index: 0,
            slot: "DINNER",
            meal_id: "meal_1",
            flavor_profile: "garlic",
            texture_class: "crisp",
            temp_class: "WARM",
            primary_protein: 123,
          },
        ],
      }).ok,
    ).toBe(false);
  });
});
