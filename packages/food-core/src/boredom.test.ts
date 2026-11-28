import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-02/oracle.json" with { type: "json" };
import {
  BOREDOM_FEATURE_PARAMS,
  BOREDOM_WINDOW_DAYS,
  CIRCADIAN_SLOT_MULTIPLIERS,
  DINNER_EXACT_COOLDOWN_DAYS,
  SENSORY_COMPLEXITY_BONUS,
  SENSORY_CONTRAST_THRESHOLD,
  evaluateMealBoredom,
  rankBoredomCandidates,
  resolvePrimaryProtein,
  simulateScheduleBoredom,
  toMealHistoryEntry,
  type AssemblyMeal,
  type BatchComponent,
  type BoredomEvaluation,
  type BoredomFeatureKey,
  type MealHistoryEntry,
  type MealSlot,
  type ScheduledMealEntry,
} from "./index.js";

const ABS_TOL = 1e-6;
const FEATURE_KEYS: readonly BoredomFeatureKey[] = [
  "recipe_id",
  "flavor_profile",
  "texture_class",
  "primary_protein",
  "temp_class",
];

const componentsCatalog = oracle.components_catalog as readonly BatchComponent[];
const componentsById = new Map<string, BatchComponent>(
  componentsCatalog.map((component) => [component.id, component]),
);

function expectClose(actual: number, expected: number, label: string): void {
  expect(
    Math.abs(actual - expected),
    `${label}: expected ${expected}, received ${actual}`,
  ).toBeLessThanOrEqual(ABS_TOL);
}

function expectEvaluationMatches(actual: BoredomEvaluation, expected: BoredomEvaluation): void {
  expect(actual.meal_id).toBe(expected.meal_id);
  expect(actual.day_index).toBe(expected.day_index);
  expect(actual.slot).toBe(expected.slot);
  expect(actual.alpha_m).toBe(expected.alpha_m);
  expectClose(actual.raw_penalty, expected.raw_penalty, `${expected.meal_id}@d${expected.day_index}.raw`);
  expectClose(
    actual.sensory_bonus,
    expected.sensory_bonus,
    `${expected.meal_id}@d${expected.day_index}.sensory_bonus`,
  );
  expectClose(
    actual.total_penalty,
    expected.total_penalty,
    `${expected.meal_id}@d${expected.day_index}.total`,
  );
  for (const key of FEATURE_KEYS) {
    expectClose(
      actual.feature_contributions[key],
      expected.feature_contributions[key],
      `${expected.meal_id}@d${expected.day_index}.${key}`,
    );
  }
  expect(actual.cooldown_violations).toEqual(expected.cooldown_violations);
  expect(actual.blocked).toBe(expected.blocked);
  expect(actual.meets_sensory_complexity_target).toBe(expected.meets_sensory_complexity_target);
}

describe("SLICE-02: Boredom Penalty, Circadian Cooldowns & Sensory Contrast Scorer", () => {
  it("exports mathematical constants aligned with docs/ARCHITECTURE.md and oracle.json", () => {
    expect(BOREDOM_WINDOW_DAYS).toBe(oracle.constants.window_days);
    expect(DINNER_EXACT_COOLDOWN_DAYS).toBe(oracle.constants.dinner_exact_cooldown_days);
    expect(SENSORY_CONTRAST_THRESHOLD).toBe(oracle.constants.sensory_contrast_threshold);
    expect(SENSORY_COMPLEXITY_BONUS).toBe(oracle.constants.sensory_complexity_bonus);
    expect(CIRCADIAN_SLOT_MULTIPLIERS).toEqual(oracle.constants.circadian_slot_multipliers);
    expect(BOREDOM_FEATURE_PARAMS).toEqual(oracle.constants.feature_weights);
  });

  describe("Monolithic vs Component Prep Weekly Benchmarks", () => {
    it("penalizes 5-day monolithic dinner prep to ~2.90 on Day 3 and ~4.41 on Day 5 with cooldown blocks", () => {
      const scheduledMeals = oracle.benchmark_monolithic_5day
        .scheduled_meals as readonly ScheduledMealEntry[];
      const expected = oracle.benchmark_monolithic_5day.expected;

      const res = simulateScheduleBoredom(scheduledMeals, [], componentsById);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.evaluations).toHaveLength(expected.evaluations.length);
      for (let i = 0; i < expected.evaluations.length; i += 1) {
        expectEvaluationMatches(
          res.value.evaluations[i]!,
          expected.evaluations[i] as BoredomEvaluation,
        );
      }
      expectClose(res.value.evaluations[2]!.raw_penalty, 2.8956390558988687, "mono day3");
      expectClose(res.value.evaluations[4]!.raw_penalty, 4.407609485667228, "mono day5");
      expectClose(
        res.value.max_dinner_raw_penalty,
        expected.max_dinner_raw_penalty,
        "mono max_dinner_raw_penalty",
      );
      expectClose(
        res.value.max_dinner_total_penalty,
        expected.max_dinner_total_penalty,
        "mono max_dinner_total_penalty",
      );
      expect(res.value.blocked_count).toBe(expected.blocked_count);
      expect(res.value.all_dinners_under_half).toBe(expected.all_dinners_under_half);
    });

    it("keeps 7-day single-chicken Component Prep in [0.19, 0.26] protein decay and < 0.50 total across Days 1-7", () => {
      const scheduledMeals = oracle.benchmark_component_prep_7day
        .scheduled_meals as readonly ScheduledMealEntry[];
      const expected = oracle.benchmark_component_prep_7day.expected;

      const res = simulateScheduleBoredom(scheduledMeals, [], componentsById);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.evaluations).toHaveLength(expected.evaluations.length);
      for (let i = 0; i < expected.evaluations.length; i += 1) {
        expectEvaluationMatches(
          res.value.evaluations[i]!,
          expected.evaluations[i] as BoredomEvaluation,
        );
      }

      // Days 3..7 primary_protein repeats remain tightly bounded in [0.19, 0.26] across Wave A -> Wave B
      for (let i = 2; i <= 6; i += 1) {
        const proteinContrib = res.value.evaluations[i]!.feature_contributions.primary_protein;
        expect(proteinContrib).toBeGreaterThanOrEqual(0.19);
        expect(proteinContrib).toBeLessThanOrEqual(0.26);
      }
      // Days 3..6 raw_penalty stays in [0.19, 0.26]
      for (let i = 2; i <= 5; i += 1) {
        expect(res.value.evaluations[i]!.raw_penalty).toBeGreaterThanOrEqual(0.19);
        expect(res.value.evaluations[i]!.raw_penalty).toBeLessThanOrEqual(0.26);
      }

      expectClose(
        res.value.max_dinner_raw_penalty,
        expected.max_dinner_raw_penalty,
        "cp max_dinner_raw_penalty",
      );
      expectClose(
        res.value.max_dinner_total_penalty,
        expected.max_dinner_total_penalty,
        "cp max_dinner_total_penalty",
      );
      expect(res.value.blocked_count).toBe(0);
      expect(res.value.all_dinners_under_half).toBe(true);
    });

    it("produces identical canonical chronological schedule results when input entries arrive unsorted", () => {
      const scheduledMeals = oracle.benchmark_component_prep_7day
        .scheduled_meals as readonly ScheduledMealEntry[];
      const reversed = [...scheduledMeals].reverse();

      const forwardRes = simulateScheduleBoredom(scheduledMeals, [], componentsById);
      const reversedRes = simulateScheduleBoredom(reversed, [], componentsById);
      expect(forwardRes.ok).toBe(true);
      expect(reversedRes.ok).toBe(true);
      if (!forwardRes.ok || !reversedRes.ok) return;

      expect(reversedRes.value.evaluations.map((e) => e.day_index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
      for (let i = 0; i < forwardRes.value.evaluations.length; i += 1) {
        expectEvaluationMatches(reversedRes.value.evaluations[i]!, forwardRes.value.evaluations[i]!);
      }
    });
  });

  describe("Circadian Slot Multipliers & Sensory Complexity Bonus", () => {
    it("evaluates every circadian slot case (0.35 / 0.50 / 0.85 / 1.00) and -0.15 bonus matching oracle", () => {
      for (const testCase of oracle.circadian_slot_cases) {
        const res = evaluateMealBoredom(
          testCase.candidate as AssemblyMeal,
          testCase.day_index,
          testCase.history as readonly MealHistoryEntry[],
          componentsById,
        );
        expect(res.ok, testCase.name).toBe(true);
        if (!res.ok) continue;
        expectEvaluationMatches(res.value, testCase.expected as BoredomEvaluation);
      }
    });

    it("allows signed -0.15 total_penalty on empty history when sensory_contrasts_count >= 3", () => {
      const candidate = oracle.benchmark_component_prep_7day.scheduled_meals[0]!.meal as AssemblyMeal;
      const res = evaluateMealBoredom(candidate, 0, [], componentsById);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.raw_penalty).toBe(0);
      expect(res.value.sensory_bonus).toBe(-0.15);
      expect(res.value.total_penalty).toBe(-0.15);
      expect(res.value.blocked).toBe(false);
    });
  });

  describe("Hard Cooldown Boundaries & 14-Day Decay Window", () => {
    it("enforces exact boundary rules across oracle cooldown_and_window_cases", () => {
      for (const testCase of oracle.cooldown_and_window_cases) {
        const res = evaluateMealBoredom(
          testCase.candidate as AssemblyMeal,
          testCase.day_index,
          testCase.history as readonly MealHistoryEntry[],
          componentsById,
        );
        expect(res.ok, testCase.name).toBe(true);
        if (!res.ok) continue;
        expectEvaluationMatches(res.value, testCase.expected as BoredomEvaluation);
      }
    });

    it("normalizes trimmed/mixed-case flavor and texture strings consistently and ignores future history days", () => {
      const baseMeal = oracle.benchmark_component_prep_7day.scheduled_meals[0]!.meal as AssemblyMeal;
      const candidate: AssemblyMeal = {
        ...baseMeal,
        id: "meal_case_variant",
        flavor_profile: "  SHAWARMA_GARLIC ",
        texture_class: "  Crisp_Toasted_Wrap  ",
      };
      const history: readonly MealHistoryEntry[] = [
        {
          day_index: 1,
          slot: "DINNER",
          meal_id: "meal_yesterday",
          flavor_profile: "shawarma_garlic",
          texture_class: "crisp_toasted_wrap",
          temp_class: "HOT",
          primary_protein: "Chicken",
        },
        {
          day_index: 5,
          slot: "DINNER",
          meal_id: "meal_case_variant",
          flavor_profile: "shawarma_garlic",
          texture_class: "crisp_toasted_wrap",
          temp_class: "HOT",
          primary_protein: "chicken",
        },
      ];

      const res = evaluateMealBoredom(candidate, 2, history, componentsById);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.blocked).toBe(true);
      expect(res.value.cooldown_violations).toHaveLength(1);
      expect(res.value.cooldown_violations[0]?.conflicting_day_index).toBe(1);
      // Future day_index=5 entry must not contribute to trailing decay or repeat violations at dayIndex=2
      expectClose(
        res.value.feature_contributions.recipe_id,
        0,
        "future history entry must not match recipe_id",
      );
      expect(res.value.feature_contributions.flavor_profile).toBeGreaterThan(0.5);
    });
  });

  describe("Primary Protein Resolution & Null Non-Match", () => {
    it("evaluates oracle protein_resolution_cases accurately", () => {
      for (const testCase of oracle.protein_resolution_cases) {
        const res = evaluateMealBoredom(
          testCase.candidate as AssemblyMeal,
          testCase.day_index,
          testCase.history as readonly MealHistoryEntry[],
          componentsById,
        );
        expect(res.ok, testCase.name).toBe(true);
        if (!res.ok) continue;
        expectEvaluationMatches(res.value, testCase.expected as BoredomEvaluation);
      }
    });

    it("resolves primary_protein precedence cleanly in resolvePrimaryProtein and toMealHistoryEntry", () => {
      const explicitOverridesComponent: AssemblyMeal = {
        id: "meal_explicit_override",
        slot: "DINNER",
        component_ids: ["comp_chicken_wave_a", "comp_rice_basmati"],
        primary_protein: "  Turkey_Breast ",
        flavor_profile: "herb_lemon",
        texture_class: "seared",
        temp_class: "HOT",
        sensory_contrasts_count: 3,
        assembly_min: 7,
        dish_count: 2,
        no_chop_eligible: false,
      };

      const resolvedOverride = resolvePrimaryProtein(explicitOverridesComponent, componentsById);
      expect(resolvedOverride).toEqual({ ok: true, value: "turkey_breast" });

      const multiCompOrderMeal: AssemblyMeal = {
        ...explicitOverridesComponent,
        id: "meal_grain_first_then_protein",
        primary_protein: undefined,
        component_ids: ["comp_rice_basmati", "comp_quraish_whipped", "comp_eggs_boiled"],
      };
      const resolvedFirstProtein = resolvePrimaryProtein(multiCompOrderMeal, componentsById);
      expect(resolvedFirstProtein).toEqual({ ok: true, value: "quraish" });

      const omittedMapRes = resolvePrimaryProtein(multiCompOrderMeal);
      expect(omittedMapRes).toEqual({ ok: true, value: null });

      const entryRes = toMealHistoryEntry(multiCompOrderMeal, 3, componentsById);
      expect(entryRes).toEqual({
        ok: true,
        value: {
          day_index: 3,
          slot: "DINNER",
          meal_id: "meal_grain_first_then_protein",
          flavor_profile: "herb_lemon",
          texture_class: "seared",
          temp_class: "HOT",
          primary_protein: "quraish",
        },
      });
    });
  });

  describe("Candidate Ranking", () => {
    it("ranks candidates unblocked-first, then total_penalty asc matching oracle", () => {
      const res = rankBoredomCandidates(
        oracle.ranking_case.candidates as readonly AssemblyMeal[],
        oracle.ranking_case.day_index,
        oracle.ranking_case.history as readonly MealHistoryEntry[],
        componentsById,
      );
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.map((e) => e.meal_id)).toEqual(oracle.ranking_case.expected_order);
      for (let i = 0; i < oracle.ranking_case.expected_evaluations.length; i += 1) {
        expectEvaluationMatches(
          res.value[i]!,
          oracle.ranking_case.expected_evaluations[i] as BoredomEvaluation,
        );
      }
    });

    it("tie-breaks identical scores deterministically by meal_id UTF-16 ascending", () => {
      const base = oracle.ranking_case.candidates[1] as AssemblyMeal;
      const candB: AssemblyMeal = { ...base, id: "meal_tie_b", flavor_profile: "flavor_x" };
      const candA: AssemblyMeal = { ...base, id: "meal_tie_a", flavor_profile: "flavor_y" };

      const res = rankBoredomCandidates([candB, candA], 2, [], componentsById);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.map((e) => e.meal_id)).toEqual(["meal_tie_a", "meal_tie_b"]);
    });
  });

  describe("Validation & Typed Domain Errors", () => {
    const validMeal = oracle.ranking_case.candidates[0] as AssemblyMeal;

    it("returns INVALID_DAY_INDEX for negative or non-integer dayIndex or history.day_index", () => {
      for (const badDay of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
        const res = evaluateMealBoredom(validMeal, badDay, [], componentsById);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.error.code).toBe("INVALID_DAY_INDEX");
      }

      const badHistory: readonly MealHistoryEntry[] = [
        {
          day_index: -2,
          slot: "DINNER",
          meal_id: "x",
          flavor_profile: "f",
          texture_class: "t",
          temp_class: "HOT",
        },
      ];
      const histRes = evaluateMealBoredom(validMeal, 1, badHistory, componentsById);
      expect(histRes.ok).toBe(false);
      if (!histRes.ok) expect(histRes.error.code).toBe("INVALID_DAY_INDEX");
    });

    it("returns NON_FINITE_NUMBER or INVALID_FEATURE_VALUE for malformed meal/history features", () => {
      const nonFiniteMeal: AssemblyMeal = {
        ...validMeal,
        sensory_contrasts_count: Number.NaN,
      };
      const nonFiniteRes = evaluateMealBoredom(nonFiniteMeal, 0, [], componentsById);
      expect(nonFiniteRes.ok).toBe(false);
      if (!nonFiniteRes.ok) expect(nonFiniteRes.error.code).toBe("NON_FINITE_NUMBER");

      const badContrastMeal: AssemblyMeal = { ...validMeal, sensory_contrasts_count: -1 };
      const badContrastRes = evaluateMealBoredom(badContrastMeal, 0, [], componentsById);
      expect(badContrastRes.ok).toBe(false);
      if (!badContrastRes.ok) expect(badContrastRes.error.code).toBe("INVALID_FEATURE_VALUE");

      for (const malformed of [
        { ...validMeal, id: "   " },
        { ...validMeal, flavor_profile: "" },
        { ...validMeal, texture_class: "  " },
        { ...validMeal, primary_protein: "   " },
      ]) {
        const res = evaluateMealBoredom(malformed, 0, [], componentsById);
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.error.code).toBe("INVALID_FEATURE_VALUE");
      }
    });

    it("returns UNKNOWN_COMPONENT_ID when componentsById is passed and a component_id or sauce_id is missing", () => {
      const missingCompMeal: AssemblyMeal = {
        ...validMeal,
        primary_protein: undefined,
        component_ids: ["comp_nonexistent"],
      };
      const res1 = evaluateMealBoredom(missingCompMeal, 0, [], componentsById);
      expect(res1.ok).toBe(false);
      if (!res1.ok) expect(res1.error.code).toBe("UNKNOWN_COMPONENT_ID");

      const missingSauceMeal: AssemblyMeal = {
        ...validMeal,
        sauce_id: "sauce_nonexistent",
      };
      const res2 = evaluateMealBoredom(missingSauceMeal, 0, [], componentsById);
      expect(res2.ok).toBe(false);
      if (!res2.ok) expect(res2.error.code).toBe("UNKNOWN_COMPONENT_ID");
    });

    it("returns DUPLICATE_SLOT_ASSIGNMENT in simulateScheduleBoredom when two entries share (day_index, slot)", () => {
      const entries: readonly ScheduledMealEntry[] = [
        { day_index: 0, meal: validMeal },
        { day_index: 0, meal: { ...validMeal, id: "another_dinner", slot: "DINNER" as MealSlot } },
      ];
      const res = simulateScheduleBoredom(entries, [], componentsById);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.code).toBe("DUPLICATE_SLOT_ASSIGNMENT");
    });
  });
});
