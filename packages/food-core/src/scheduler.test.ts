import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-04/oracle.json" with { type: "json" };
import {
  DEFAULT_MAX_RESTARTS,
  DEFAULT_MAX_SWAP_ROUNDS,
  DEFAULT_SOLVER_WEIGHTS,
  DEFAULT_WAVE_A_PREP_DAY,
  DEFAULT_WAVE_B_PREP_DAY,
  DEFAULT_WEEKDAY_DAY_INDICES,
  DESSERT_FAT_MAX_G,
  DESSERT_KCAL_MAX,
  DESSERT_KCAL_MIN,
  DESSERT_PREP_MAX_MIN,
  DESSERT_PROTEIN_MIN_G,
  DINNER_BOREDOM_MAX_EXCLUSIVE,
  HEAT_CAPABILITIES,
  LOW_BATTERY_ASSEMBLY_MAX_MIN,
  WAVE_A_DAY_INDICES,
  WAVE_B_DAY_INDICES,
  WEEKDAY_ASSEMBLY_MAX_MIN,
  WEEKDAY_DISH_COUNT_MAX,
  buildBatchPrepTimeline,
  createMulberry32,
  deriveLoadout,
  generateWeeklyPlan,
  getWaveForDay,
  isDessertSlotCompliant,
  isMealSafeOnDay,
  rankMealSwapCandidates,
  triggerLowBatteryShift,
  type AssemblyMeal,
  type BatchComponent,
  type BatchPrepTimeline,
  type Capability,
  type EquipmentItem,
  type Ingredient,
  type MealSwapCandidate,
  type ScheduledMealEntry,
  type UserProfile,
  type WeeklyPlanResult,
} from "./index.js";

const ABS_TOL = 1e-6;

const equipmentCatalog = oracle.equipment_catalog as readonly EquipmentItem[];
const ingredients = oracle.ingredients as readonly Ingredient[];
const components = oracle.components as readonly BatchComponent[];
const meals = oracle.meals as readonly AssemblyMeal[];

const componentsById = new Map<string, BatchComponent>(components.map((c) => [c.id, c]));
const ingredientsById = new Map<string, Ingredient>(ingredients.map((i) => [i.id, i]));
const mealsById = new Map<string, AssemblyMeal>(meals.map((m) => [m.id, m]));

const defaultProfile = oracle.profiles.default_egypt as UserProfile;
const morningProfile = oracle.profiles.morning_dessert as UserProfile;
const plan21Profile = oracle.profiles.plan_21 as UserProfile;
const alreadyHave = oracle.already_have_ingredient_ids as readonly string[];

function expectClose(actual: number, expected: number, label: string): void {
  expect(
    Math.abs(actual - expected),
    `${label}: expected ${expected}, got ${actual} (tol=${ABS_TOL})`,
  ).toBeLessThanOrEqual(ABS_TOL);
}

function unwrapOk<T>(
  res:
    | { readonly ok: true; readonly value: T }
    | { readonly ok: false; readonly error: { readonly code: string; readonly message: string } },
): T {
  if (!res.ok) {
    throw new Error(`Expected ok Result, got error ${res.error.code}: ${res.error.message}`);
  }
  return res.value;
}

describe("SLICE-04 Two-Wave Component Scheduler, Single-Burner Timeline & Low-Battery Shifter", () => {
  it("matches frozen scheduler constants and deterministic mulberry32 bitstream", () => {
    expect(WAVE_A_DAY_INDICES).toEqual(oracle.constants.WAVE_A_DAY_INDICES);
    expect(WAVE_B_DAY_INDICES).toEqual(oracle.constants.WAVE_B_DAY_INDICES);
    expect(DEFAULT_WAVE_A_PREP_DAY).toBe(oracle.constants.DEFAULT_WAVE_A_PREP_DAY);
    expect(DEFAULT_WAVE_B_PREP_DAY).toBe(oracle.constants.DEFAULT_WAVE_B_PREP_DAY);
    expect(DEFAULT_WEEKDAY_DAY_INDICES).toEqual(oracle.constants.DEFAULT_WEEKDAY_DAY_INDICES);
    expect(WEEKDAY_ASSEMBLY_MAX_MIN).toBe(oracle.constants.WEEKDAY_ASSEMBLY_MAX_MIN);
    expect(WEEKDAY_DISH_COUNT_MAX).toBe(oracle.constants.WEEKDAY_DISH_COUNT_MAX);
    expect(DESSERT_KCAL_MIN).toBe(oracle.constants.DESSERT_KCAL_MIN);
    expect(DESSERT_KCAL_MAX).toBe(oracle.constants.DESSERT_KCAL_MAX);
    expect(DESSERT_PROTEIN_MIN_G).toBe(oracle.constants.DESSERT_PROTEIN_MIN_G);
    expect(DESSERT_FAT_MAX_G).toBe(oracle.constants.DESSERT_FAT_MAX_G);
    expect(DESSERT_PREP_MAX_MIN).toBe(oracle.constants.DESSERT_PREP_MAX_MIN);
    expect(LOW_BATTERY_ASSEMBLY_MAX_MIN).toBe(oracle.constants.LOW_BATTERY_ASSEMBLY_MAX_MIN);
    expect(DINNER_BOREDOM_MAX_EXCLUSIVE).toBe(oracle.constants.DINNER_BOREDOM_MAX_EXCLUSIVE);
    expect(DEFAULT_MAX_RESTARTS).toBe(oracle.constants.DEFAULT_MAX_RESTARTS);
    expect(DEFAULT_MAX_SWAP_ROUNDS).toBe(oracle.constants.DEFAULT_MAX_SWAP_ROUNDS);
    expect(HEAT_CAPABILITIES).toEqual(oracle.constants.HEAT_CAPABILITIES);
    expect(DEFAULT_SOLVER_WEIGHTS).toEqual(oracle.constants.DEFAULT_SOLVER_WEIGHTS);

    const rng = createMulberry32(1337);
    const samples = [rng(), rng(), rng(), rng(), rng()];
    expect(samples).toHaveLength(oracle.mulberry32_seed_1337_first_5.length);
    for (let i = 0; i < samples.length; i += 1) {
      expectClose(samples[i]!, oracle.mulberry32_seed_1337_first_5[i]!, `mulberry32[${i}]`);
    }
  });

  it("partitions waves A/B, enforces strict < fridge_life_days shelf life, and filters no-bake protein desserts", () => {
    for (const day of [0, 1, 2]) {
      expect(unwrapOk(getWaveForDay(day))).toEqual({ wave: "WAVE_A", prep_day_index: 0 });
    }
    for (const day of [3, 4, 5, 6]) {
      expect(unwrapOk(getWaveForDay(day))).toEqual({ wave: "WAVE_B", prep_day_index: 3 });
    }
    expect(getWaveForDay(-1).ok).toBe(false);
    expect(getWaveForDay(7).ok).toBe(false);
    expect(getWaveForDay(2.5).ok).toBe(false);

    const chickenMeal = mealsById.get("meal_dn_chicken_dukkah_bowl")!;
    for (const day of [0, 1, 2, 3, 4, 5]) {
      expect(unwrapOk(isMealSafeOnDay(chickenMeal, day, componentsById))).toBe(true);
    }
    expect(unwrapOk(isMealSafeOnDay(chickenMeal, 6, componentsById))).toBe(false);

    const lentilMeal = mealsById.get("meal_dn_lentil_garlic_bowl")!;
    for (const day of [0, 1, 2, 3, 4, 5, 6]) {
      expect(unwrapOk(isMealSafeOnDay(lentilMeal, day, componentsById))).toBe(true);
    }

    const loadout = unwrapOk(deriveLoadout(defaultProfile.owned_equipment_ids, equipmentCatalog));
    const userCaps = new Set<Capability>(loadout.capabilities);
    expect(
      unwrapOk(
        isDessertSlotCompliant(
          mealsById.get("meal_des_tiramisu_quraish")!,
          componentsById,
          ingredientsById,
          userCaps,
        ),
      ),
    ).toBe(true);
    expect(
      unwrapOk(
        isDessertSlotCompliant(
          mealsById.get("meal_des_cocoa_oat_mousse")!,
          componentsById,
          ingredientsById,
          userCaps,
        ),
      ),
    ).toBe(true);
    expect(
      unwrapOk(
        isDessertSlotCompliant(
          mealsById.get("meal_des_high_fat_bait")!,
          componentsById,
          ingredientsById,
          userCaps,
        ),
      ),
    ).toBe(false);
    expect(
      unwrapOk(
        isDessertSlotCompliant(
          mealsById.get("meal_des_oven_brownie_locked")!,
          componentsById,
          ingredientsById,
          userCaps,
        ),
      ),
    ).toBe(false);
    expect(
      unwrapOk(
        isDessertSlotCompliant(
          mealsById.get("meal_dn_nochop_tuna_quraish")!,
          componentsById,
          ingredientsById,
          userCaps,
        ),
      ),
    ).toBe(false);
  });

  it("generates deterministic 28-slot Two-Wave weekly plan in <200ms matching oracle invariants", () => {
    const t0 = Date.now();
    const res1 = generateWeeklyPlan({
      components,
      meals,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
      seed: 1337,
      already_have_ingredient_ids: alreadyHave,
    });
    const elapsedMs = Date.now() - t0;
    const plan: WeeklyPlanResult = unwrapOk(res1);

    const planRepeat = unwrapOk(
      generateWeeklyPlan({
        components,
        meals,
        ingredients,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        seed: 1337,
        already_have_ingredient_ids: alreadyHave,
      }),
    );

    expect(elapsedMs).toBeLessThan(200);
    expect(plan).toEqual(planRepeat);
    expect(plan.entries).toHaveLength(oracle.weekly_plan_28_case.entries.length);

    for (let i = 0; i < plan.entries.length; i += 1) {
      const actual = plan.entries[i]!;
      const exp = oracle.weekly_plan_28_case.entries[i]!;
      expect(actual.day_index).toBe(exp.day_index);
      expect(actual.meal.slot).toBe(exp.slot);
      expect(actual.meal.id).toBe(exp.meal_id);
      expect(actual.wave).toBe(exp.wave);
      expect(actual.timing_period).toBe(exp.timing_period);
      expect(actual.effective_assembly_min).toBe(exp.effective_assembly_min);
      expect(actual.playability_status).toBe(exp.playability_status);
      expect(actual.playability_status).not.toBe("LOCKED");
    }

    // Never schedules locked or fat-exceeding baits
    const scheduledIds = new Set(plan.entries.map((e) => e.meal.id));
    expect(scheduledIds.has("meal_dn_baked_beef_locked")).toBe(false);
    expect(scheduledIds.has("meal_des_oven_brownie_locked")).toBe(false);
    expect(scheduledIds.has("meal_des_high_fat_bait")).toBe(false);

    // Weekday caps, dessert compliance, Day-6 shelf life, boredom, and economics checks
    for (const entry of plan.entries) {
      if (entry.day_index <= 4) {
        expect(entry.effective_assembly_min).toBeLessThanOrEqual(WEEKDAY_ASSEMBLY_MAX_MIN);
        expect(entry.meal.dish_count).toBeLessThanOrEqual(WEEKDAY_DISH_COUNT_MAX);
      }
      if (entry.day_index === 6) {
        expect(entry.meal.component_ids).not.toContain("comp_pan_chicken");
        expect(entry.meal.component_ids).not.toContain("comp_oven_chicken_workaround");
        expect(entry.meal.component_ids).not.toContain("comp_poached_chicken_nonfreezer");
      }
    }

    expect(plan.boredom_summary.blocked_count).toBe(0);
    expect(plan.boredom_summary.all_dinners_under_half).toBe(true);
    expectClose(
      plan.boredom_summary.max_dinner_raw_penalty,
      oracle.weekly_plan_28_case.boredom_summary.max_dinner_raw_penalty,
      "max_dinner_raw_penalty",
    );
    expectClose(
      plan.boredom_summary.max_dinner_total_penalty,
      oracle.weekly_plan_28_case.boredom_summary.max_dinner_total_penalty,
      "max_dinner_total_penalty",
    );

    expect(plan.economics_summary.days_meeting_protein_floor).toBe(7);
    expect(plan.economics_summary.days_within_fat_cap).toBe(7);
    expect(plan.economics_summary.within_budget).toBe(true);
    expect(plan.economics_summary.all_perishables_overlap_ok).toBe(true);
    expectClose(
      plan.economics_summary.grocery_purchase_cost,
      oracle.weekly_plan_28_case.economics_summary.grocery_purchase_cost,
      "grocery_purchase_cost",
    );
    expectClose(
      plan.economics_summary.total_consumed_cost,
      oracle.weekly_plan_28_case.economics_summary.total_consumed_cost,
      "total_consumed_cost",
    );
    expectClose(
      plan.economics_summary.package_waste_adjusted_g,
      oracle.weekly_plan_28_case.economics_summary.package_waste_adjusted_g,
      "package_waste_adjusted_g",
    );

    expectClose(
      plan.score_breakdown.cost_ratio,
      oracle.weekly_plan_28_case.score_breakdown.cost_ratio,
      "cost_ratio",
    );
    expectClose(
      plan.score_breakdown.waste_ratio,
      oracle.weekly_plan_28_case.score_breakdown.waste_ratio,
      "waste_ratio",
    );
    expectClose(
      plan.score_breakdown.boredom_score,
      oracle.weekly_plan_28_case.score_breakdown.boredom_score,
      "boredom_score",
    );
    expectClose(
      plan.score_breakdown.macro_deviation_ratio,
      oracle.weekly_plan_28_case.score_breakdown.macro_deviation_ratio,
      "macro_deviation_ratio",
    );
    expectClose(
      plan.score_breakdown.composite_score,
      oracle.weekly_plan_28_case.score_breakdown.composite_score,
      "composite_score",
    );
    expect(plan.score_breakdown.hard_violations).toBe(0);

    // Seed 9001 check
    const plan9001 = unwrapOk(
      generateWeeklyPlan({
        components,
        meals,
        ingredients,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        seed: 9001,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    expect(
      plan9001.entries.map((e) => ({
        day_index: e.day_index,
        slot: e.meal.slot,
        meal_id: e.meal.id,
      })),
    ).toEqual(oracle.weekly_plan_seed_9001_case.entries);
    expectClose(
      plan9001.score_breakdown.composite_score,
      oracle.weekly_plan_seed_9001_case.score_breakdown.composite_score,
      "seed9001.composite_score",
    );

    // Morning dessert preference check
    const morningPlan = unwrapOk(
      generateWeeklyPlan({
        components,
        meals,
        ingredients,
        equipment_catalog: equipmentCatalog,
        profile: morningProfile,
        seed: 1337,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    expect(morningPlan.dessert_timing).toBe("MORNING");
    expect(
      morningPlan.entries.filter((e) => e.meal.slot === "DESSERT").map((e) => e.timing_period),
    ).toEqual(oracle.weekly_plan_morning_dessert_case.dessert_timing_periods);
  });

  it("supports 21-slot (14 mains + 7 daily desserts) plan when BREAKFAST slot is excluded", () => {
    const plan21 = unwrapOk(
      generateWeeklyPlan({
        components,
        meals,
        ingredients,
        equipment_catalog: equipmentCatalog,
        profile: plan21Profile,
        seed: 1337,
        slots: ["LUNCH", "DINNER", "DESSERT"],
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    expect(plan21.entries).toHaveLength(21);
    expect(plan21.entries.some((e) => e.meal.slot === "BREAKFAST")).toBe(false);
    expect(
      plan21.entries.map((e) => ({
        day_index: e.day_index,
        slot: e.meal.slot,
        meal_id: e.meal.id,
      })),
    ).toEqual(oracle.weekly_plan_21_case.entries);
    expectClose(
      plan21.score_breakdown.composite_score,
      oracle.weekly_plan_21_case.score_breakdown.composite_score,
      "plan21.composite_score",
    );
    expectClose(
      plan21.economics_summary.grocery_purchase_cost,
      oracle.weekly_plan_21_case.economics_summary.grocery_purchase_cost,
      "plan21.grocery_purchase_cost",
    );
  });

  it("serializes single-burner batch timelines Worst-Task-First with zero-heat interleaving", () => {
    const assertTimeline = (actual: BatchPrepTimeline, expected: BatchPrepTimeline): void => {
      expect(actual.wave).toBe(expected.wave);
      expect(actual.total_heat_lanes).toBe(expected.total_heat_lanes);
      expect(actual.component_ids).toEqual(expected.component_ids);
      expect(actual.total_wall_clock_min).toBe(expected.total_wall_clock_min);
      expect(actual.uninterleaved_serial_min).toBe(expected.uninterleaved_serial_min);
      expect(actual.interleaved_time_saved_min).toBe(expected.interleaved_time_saved_min);
      expect(actual.max_concurrent_heat_lanes).toBe(expected.max_concurrent_heat_lanes);
      expect(actual.heat_lane_violations).toBe(0);
      expect(actual.steps).toEqual(expected.steps);
    };

    const tlA = unwrapOk(
      buildBatchPrepTimeline({
        wave: "WAVE_A",
        component_ids: [
          "comp_oven_chicken_workaround",
          "comp_spiced_rice",
          "comp_sauce_dukkah_lemon",
          "comp_sauce_garlic_yogurt",
        ],
        componentsById,
        equipment_catalog: equipmentCatalog,
        owned_equipment_ids: defaultProfile.owned_equipment_ids,
      }),
    );
    assertTimeline(
      tlA,
      oracle.single_burner_timeline_cases.wave_a_with_workaround as unknown as BatchPrepTimeline,
    );
    expect(tlA.max_concurrent_heat_lanes).toBe(1);
    expect(tlA.interleaved_time_saved_min).toBe(11);

    const tlB = unwrapOk(
      buildBatchPrepTimeline({
        wave: "WAVE_B",
        component_ids: [
          "comp_stewed_foul",
          "comp_lentil_simmer",
          "comp_sauce_spicy_tomato",
          "comp_sauce_tahini_herb",
          "comp_sauce_dukkah_lemon",
        ],
        componentsById,
        equipment_catalog: equipmentCatalog,
        owned_equipment_ids: defaultProfile.owned_equipment_ids,
      }),
    );
    assertTimeline(
      tlB,
      oracle.single_burner_timeline_cases.wave_b_multi_sauce as unknown as BatchPrepTimeline,
    );

    const tlDual = unwrapOk(
      buildBatchPrepTimeline({
        wave: "WAVE_A",
        component_ids: [
          "comp_oven_chicken_workaround",
          "comp_spiced_rice",
          "comp_sauce_dukkah_lemon",
          "comp_sauce_garlic_yogurt",
        ],
        componentsById,
        equipment_catalog: equipmentCatalog,
        owned_equipment_ids: [...defaultProfile.owned_equipment_ids, "eq_second_hotplate"],
      }),
    );
    assertTimeline(
      tlDual,
      oracle.single_burner_timeline_cases.dual_lane_upgrade as unknown as BatchPrepTimeline,
    );
    expect(tlDual.total_wall_clock_min).toBeLessThan(tlA.total_wall_clock_min);
  });

  it("ranks meal swap candidates by minimal full-week pooled marginal grocery delta", () => {
    const plan = unwrapOk(
      generateWeeklyPlan({
        components,
        meals,
        ingredients,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        seed: 1337,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    const currentEntries: ScheduledMealEntry[] = plan.entries.map((e) => ({
      day_index: e.day_index,
      meal: e.meal,
    }));

    const candidates: readonly MealSwapCandidate[] = unwrapOk(
      rankMealSwapCandidates({
        current_entries: currentEntries,
        target_day_index: oracle.swapper_case.target_day_index,
        target_slot: "DINNER",
        candidate_meals: meals,
        componentsById,
        ingredientsById,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        already_have_ingredient_ids: alreadyHave,
      }),
    );

    const expectedList = oracle.swapper_case.ranked_candidates;
    expect(candidates.map((c) => c.meal.id)).toEqual(expectedList.map((e) => e.meal_id));
    for (let i = 0; i < candidates.length; i += 1) {
      const c = candidates[i]!;
      const exp = expectedList[i]!;
      expectClose(c.marginal_grocery_delta, exp.marginal_grocery_delta, `swap[${i}].mgd`);
      expectClose(c.consumed_cost_delta, exp.consumed_cost_delta, `swap[${i}].consumed`);
      expectClose(c.waste_delta_g, exp.waste_delta_g, `swap[${i}].waste`);
      expectClose(c.boredom_delta, exp.boredom_delta, `swap[${i}].boredom`);
      expectClose(
        c.swapped_grocery_purchase_cost,
        exp.swapped_grocery_purchase_cost,
        `swap[${i}].total_grocery`,
      );
      expect(c.all_perishables_overlap_ok).toBe(exp.all_perishables_overlap_ok);
    }
  });

  it("triggers Low-Battery escape swaps and emits accurate +24h shift / freeze / expiry alerts", () => {
    const basePlan = unwrapOk(
      generateWeeklyPlan({
        components,
        meals,
        ingredients,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        seed: 1337,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    const baseEntries: ScheduledMealEntry[] = basePlan.entries.map((e) => ({
      day_index: e.day_index,
      meal: e.meal,
    }));

    const replaceDayDinner = (dayIndex: number, mealId: string): ScheduledMealEntry[] =>
      baseEntries.map((e) =>
        e.day_index === dayIndex && e.meal.slot === "DINNER"
          ? { day_index: dayIndex, meal: mealsById.get(mealId)! }
          : e,
      );

    // Case 1: Wave A Day 1 -> Day 2 shift within 3d fridge life
    const c1Entries = replaceDayDinner(1, "meal_dn_chicken_dukkah_bowl");
    const c1 = unwrapOk(
      triggerLowBatteryShift({
        current_entries: c1Entries,
        target_day_index: 1,
        target_slot: "DINNER",
        candidate_meals: meals,
        componentsById,
        ingredientsById,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    const exp1 = oracle.low_battery_cases.wave_a_day1_safe_shift;
    expect(c1.replacement_meal.id).toBe(exp1.replacement_meal_id);
    expect(c1.used_flex_fallback).toBe(exp1.used_flex_fallback);
    expectClose(c1.marginal_grocery_delta, exp1.marginal_grocery_delta, "lb1.mgd");
    expect(c1.shifted_components).toEqual(exp1.shifted_components);

    // Case 2: Wave A Day 2 -> Day 3 hits 3d fridge limit on freezer_safe poultry => FREEZE_PROMPT
    const c2Entries = replaceDayDinner(2, "meal_dn_chicken_dukkah_bowl");
    const c2 = unwrapOk(
      triggerLowBatteryShift({
        current_entries: c2Entries,
        target_day_index: 2,
        target_slot: "DINNER",
        candidate_meals: meals,
        componentsById,
        ingredientsById,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    const exp2 = oracle.low_battery_cases.wave_a_day2_freeze_prompt;
    expect(c2.replacement_meal.id).toBe(exp2.replacement_meal_id);
    expect(c2.shifted_components).toEqual(exp2.shifted_components);
    expect(c2.shifted_components.some((s) => s.action === "FREEZE_PROMPT")).toBe(true);

    // Case 3: Wave B Day 5 -> Day 6 hits 3d limit on !freezer_safe component => EXPIRY_WARNING
    const c3Entries = replaceDayDinner(5, "meal_dn_delicate_chicken_nonfreezer");
    const c3 = unwrapOk(
      triggerLowBatteryShift({
        current_entries: c3Entries,
        target_day_index: 5,
        target_slot: "DINNER",
        candidate_meals: meals,
        componentsById,
        ingredientsById,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    const exp3 = oracle.low_battery_cases.wave_b_day5_expiry_warning;
    expect(c3.replacement_meal.id).toBe(exp3.replacement_meal_id);
    expect(c3.shifted_components).toEqual(exp3.shifted_components);
    expect(c3.shifted_components.some((s) => s.action === "EXPIRY_WARNING")).toBe(true);

    // Case 4: Flex/Takeout fallback when no <=5m non-flex no_chop_eligible meal is available
    const flexOnlyMeals = meals.filter((m) => m.id !== "meal_dn_nochop_tuna_quraish");
    const c4 = unwrapOk(
      triggerLowBatteryShift({
        current_entries: c2Entries,
        target_day_index: 2,
        target_slot: "DINNER",
        candidate_meals: flexOnlyMeals,
        componentsById,
        ingredientsById,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    const exp4 = oracle.low_battery_cases.flex_fallback_case;
    expect(c4.replacement_meal.id).toBe(exp4.replacement_meal_id);
    expect(c4.used_flex_fallback).toBe(true);
    expect(c4.replacement_meal.is_flex).toBe(true);
  });

  it("returns typed DomainError results on invalid inputs and infeasible constraints", () => {
    const invalidSeed = generateWeeklyPlan({
      components,
      meals,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
      seed: Number.NaN,
    });
    expect(invalidSeed.ok).toBe(false);
    if (!invalidSeed.ok) expect(invalidSeed.error.code).toBe("INVALID_SEED");

    const invalidWeight = generateWeeklyPlan({
      components,
      meals,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
      weights: { cost: Number.POSITIVE_INFINITY },
    });
    expect(invalidWeight.ok).toBe(false);
    if (!invalidWeight.ok) expect(invalidWeight.error.code).toBe("NON_FINITE_NUMBER");

    const unknownEq = generateWeeklyPlan({
      components,
      meals,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: { ...defaultProfile, owned_equipment_ids: ["eq_nonexistent"] },
    });
    expect(unknownEq.ok).toBe(false);
    if (!unknownEq.ok) expect(unknownEq.error.code).toBe("UNKNOWN_EQUIPMENT_ID");

    const onlyBadDesserts = meals.filter(
      (m) => m.slot !== "DESSERT" || m.id === "meal_des_high_fat_bait",
    );
    const infeasibleDessert = generateWeeklyPlan({
      components,
      meals: onlyBadDesserts,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
    });
    expect(infeasibleDessert.ok).toBe(false);
    if (!infeasibleDessert.ok) expect(infeasibleDessert.error.code).toBe("INFEASIBLE_SCHEDULE");

    const noDinners = meals.filter((m) => m.slot !== "DINNER");
    const noPlayable = generateWeeklyPlan({
      components,
      meals: noDinners,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
    });
    expect(noPlayable.ok).toBe(false);
    if (!noPlayable.ok) expect(noPlayable.error.code).toBe("NO_PLAYABLE_MEALS");

    const zeroHeatTimeline = buildBatchPrepTimeline({
      wave: "WAVE_A",
      component_ids: ["comp_stewed_foul"],
      componentsById,
      equipment_catalog: equipmentCatalog,
      owned_equipment_ids: ["eq_deep_pan"],
    });
    expect(zeroHeatTimeline.ok).toBe(false);
    if (!zeroHeatTimeline.ok) expect(zeroHeatTimeline.error.code).toBe("INFEASIBLE_SCHEDULE");

    const negativePrepComp: BatchComponent = {
      ...components[0]!,
      id: "comp_bad_time",
      active_prep_min: -5,
    };
    const badTimelineInput = buildBatchPrepTimeline({
      wave: "WAVE_A",
      component_ids: ["comp_bad_time"],
      componentsById: new Map([...componentsById, [negativePrepComp.id, negativePrepComp]]),
      equipment_catalog: equipmentCatalog,
      owned_equipment_ids: defaultProfile.owned_equipment_ids,
    });
    expect(badTimelineInput.ok).toBe(false);
    if (!badTimelineInput.ok) expect(badTimelineInput.error.code).toBe("INVALID_TIMELINE_INPUT");

    const missingSlotSwap = rankMealSwapCandidates({
      current_entries: [],
      target_day_index: 2,
      target_slot: "DINNER",
      candidate_meals: meals,
      componentsById,
      ingredientsById,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
    });
    expect(missingSlotSwap.ok).toBe(false);
    if (!missingSlotSwap.ok) expect(missingSlotSwap.error.code).toBe("SLOT_NOT_FOUND");

    const invalidShiftDay = triggerLowBatteryShift({
      current_entries: [],
      target_day_index: 8,
      candidate_meals: meals,
      componentsById,
      ingredientsById,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
    });
    expect(invalidShiftDay.ok).toBe(false);
    if (!invalidShiftDay.ok) expect(invalidShiftDay.error.code).toBe("INVALID_DAY_INDEX");
  });

  it("verifies waves/wave_timelines structure, Day-6 week boundary shift, -0 normalization, ties, and sequential interleaving", () => {
    const plan = unwrapOk(
      generateWeeklyPlan({
        components,
        meals,
        ingredients,
        equipment_catalog: equipmentCatalog,
        profile: { ...defaultProfile, prep_days: [-0, 3] },
        seed: -0,
        already_have_ingredient_ids: alreadyHave,
      }),
    );

    expect(Object.is(plan.seed, -0)).toBe(false);
    expect(Object.is(plan.waves[0]?.prep_day_index, -0)).toBe(false);
    expect(plan.waves).toHaveLength(2);
    expect(plan.waves[0]!.wave).toBe("WAVE_A");
    expect(plan.waves[1]!.wave).toBe("WAVE_B");
    expect(plan.wave_timelines.WAVE_A.heat_lane_violations).toBe(0);
    expect(plan.wave_timelines.WAVE_B.heat_lane_violations).toBe(0);

    // Day-6 Low-Battery shift crosses week boundary (shifted_day_index: 7)
    const baseEntries: ScheduledMealEntry[] = plan.entries.map((e) => ({
      day_index: e.day_index,
      meal: e.meal,
    }));
    const d6 = unwrapOk(
      triggerLowBatteryShift({
        current_entries: baseEntries,
        target_day_index: 6,
        target_slot: "DINNER",
        candidate_meals: meals,
        componentsById,
        ingredientsById,
        equipment_catalog: equipmentCatalog,
        profile: defaultProfile,
        already_have_ingredient_ids: alreadyHave,
      }),
    );
    expect(d6.shifted_components.length).toBeGreaterThan(0);
    for (const notice of d6.shifted_components) {
      expect(notice.crosses_week_boundary).toBe(true);
      expect(notice.shifted_day_index).toBe(7);
    }

    // Empty component list timeline returns 0 metrics cleanly
    const emptyTl = unwrapOk(
      buildBatchPrepTimeline({
        wave: "WAVE_A",
        component_ids: [],
        componentsById,
        equipment_catalog: equipmentCatalog,
        owned_equipment_ids: defaultProfile.owned_equipment_ids,
      }),
    );
    expect(emptyTl.steps).toEqual([]);
    expect(emptyTl.total_wall_clock_min).toBe(0);
    expect(emptyTl.uninterleaved_serial_min).toBe(0);
    expect(emptyTl.interleaved_time_saved_min).toBe(0);

    // Tied total_min & dish_count sorts by component_id asc without hidden active-time tie-break
    const tieCompA: BatchComponent = {
      id: "comp_tie_a",
      role: "PROTEIN",
      required_caps: ["BOIL_SIMMER"],
      accelerator_caps: [],
      workarounds: [],
      active_prep_min: 2,
      passive_cook_min: 18,
      fridge_life_days: 4,
      freezer_safe: true,
      dish_count: 1,
    };
    const tieCompB: BatchComponent = {
      id: "comp_tie_b",
      role: "PROTEIN",
      required_caps: ["BOIL_SIMMER"],
      accelerator_caps: [],
      workarounds: [],
      active_prep_min: 10,
      passive_cook_min: 10,
      fridge_life_days: 4,
      freezer_safe: true,
      dish_count: 1,
    };
    const tieMap = new Map<string, BatchComponent>([
      [tieCompA.id, tieCompA],
      [tieCompB.id, tieCompB],
    ]);
    const tieTl = unwrapOk(
      buildBatchPrepTimeline({
        wave: "WAVE_A",
        component_ids: ["comp_tie_b", "comp_tie_a"],
        componentsById: tieMap,
        equipment_catalog: equipmentCatalog,
        owned_equipment_ids: defaultProfile.owned_equipment_ids,
      }),
    );
    expect(tieTl.steps[0]?.component_id).toBe("comp_tie_a");

    // 2-lane overlapping passive simmer windows still serialize zero-heat prep sequentially without overlap
    const z1: BatchComponent = {
      id: "comp_z_1",
      role: "SAUCE",
      required_caps: ["CHOP_MINCE"],
      accelerator_caps: [],
      workarounds: [],
      active_prep_min: 7,
      passive_cook_min: 0,
      fridge_life_days: 5,
      freezer_safe: true,
      dish_count: 1,
    };
    const z2: BatchComponent = {
      id: "comp_z_2",
      role: "SAUCE",
      required_caps: ["WHIP_EMULSIFY"],
      accelerator_caps: [],
      workarounds: [],
      active_prep_min: 6,
      passive_cook_min: 0,
      fridge_life_days: 5,
      freezer_safe: true,
      dish_count: 1,
    };
    const twoLaneTl = unwrapOk(
      buildBatchPrepTimeline({
        wave: "WAVE_B",
        component_ids: ["comp_tie_a", "comp_tie_b", "comp_z_1", "comp_z_2"],
        componentsById: new Map([...tieMap, [z1.id, z1], [z2.id, z2]]),
        equipment_catalog: equipmentCatalog,
        owned_equipment_ids: [...defaultProfile.owned_equipment_ids, "eq_second_hotplate"],
      }),
    );
    const zSteps = twoLaneTl.steps.filter((s) => s.kind === "ZERO_HEAT_PREP");
    expect(zSteps).toHaveLength(2);
    expect(zSteps[0]!.end_min).toBeLessThanOrEqual(zSteps[1]!.start_min);
  });

  it("rejects empty catalogs, duplicate meal ids, invalid solver_config, NaN/negative specs, and swapper/shifter validation errors", () => {
    const emptyMeals = generateWeeklyPlan({
      components,
      meals: [],
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
    });
    expect(emptyMeals.ok).toBe(false);
    if (!emptyMeals.ok) expect(emptyMeals.error.code).toBe("NO_PLAYABLE_MEALS");

    const emptySlots = generateWeeklyPlan({
      components,
      meals,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
      slots: [],
    });
    expect(emptySlots.ok).toBe(false);
    if (!emptySlots.ok) expect(emptySlots.error.code).toBe("NO_PLAYABLE_MEALS");

    const dupMeal = generateWeeklyPlan({
      components,
      meals: [meals[0]!, meals[0]!],
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
    });
    expect(dupMeal.ok).toBe(false);
    if (!dupMeal.ok) expect(dupMeal.error.code).toBe("DUPLICATE_CATALOG_ID");

    const infRestarts = generateWeeklyPlan({
      components,
      meals,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
      solver_config: { restarts: Number.POSITIVE_INFINITY },
    });
    expect(infRestarts.ok).toBe(false);
    if (!infRestarts.ok) expect(infRestarts.error.code).toBe("NON_FINITE_NUMBER");

    const zeroRestarts = generateWeeklyPlan({
      components,
      meals,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
      solver_config: { restarts: 0 },
    });
    expect(zeroRestarts.ok).toBe(false);
    if (!zeroRestarts.ok) expect(zeroRestarts.error.code).toBe("INVALID_TIMELINE_INPUT");

    const negSwaps = generateWeeklyPlan({
      components,
      meals,
      ingredients,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
      solver_config: { swap_rounds: -1 },
    });
    expect(negSwaps.ok).toBe(false);
    if (!negSwaps.ok) expect(negSwaps.error.code).toBe("INVALID_TIMELINE_INPUT");

    const nanDessert: AssemblyMeal = {
      ...mealsById.get("meal_des_tiramisu_quraish")!,
      assembly_min: Number.NaN,
    };
    const loadout = unwrapOk(deriveLoadout(defaultProfile.owned_equipment_ids, equipmentCatalog));
    const nanDessertRes = isDessertSlotCompliant(
      nanDessert,
      componentsById,
      ingredientsById,
      new Set<Capability>(loadout.capabilities),
    );
    expect(nanDessertRes.ok).toBe(false);
    if (!nanDessertRes.ok) expect(nanDessertRes.error.code).toBe("NON_FINITE_NUMBER");

    const badProfileSwap = rankMealSwapCandidates({
      current_entries: [{ day_index: 0, meal: meals[0]! }],
      target_day_index: 0,
      target_slot: meals[0]!.slot,
      candidate_meals: meals,
      componentsById,
      ingredientsById,
      equipment_catalog: equipmentCatalog,
      profile: { ...defaultProfile, daily_protein_floor_g: -10 },
    });
    expect(badProfileSwap.ok).toBe(false);
    if (!badProfileSwap.ok) expect(badProfileSwap.error.code).toBe("INVALID_PROFILE_TARGET");

    const missingSlotShift = triggerLowBatteryShift({
      current_entries: [],
      target_day_index: 2,
      target_slot: "DINNER",
      candidate_meals: meals,
      componentsById,
      ingredientsById,
      equipment_catalog: equipmentCatalog,
      profile: defaultProfile,
    });
    expect(missingSlotShift.ok).toBe(false);
    if (!missingSlotShift.ok) expect(missingSlotShift.error.code).toBe("SLOT_NOT_FOUND");
  });
});
