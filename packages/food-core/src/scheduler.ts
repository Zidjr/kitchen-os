import {
  BOREDOM_FEATURE_PARAMS,
  BOREDOM_WINDOW_DAYS,
  CIRCADIAN_SLOT_MULTIPLIERS,
  DINNER_EXACT_COOLDOWN_DAYS,
  SENSORY_COMPLEXITY_BONUS,
  SENSORY_CONTRAST_THRESHOLD,
  resolvePrimaryProtein,
  simulateScheduleBoredom,
} from "./boredom.js";
import {
  DEFAULT_FX_RATES_TO_EGP,
  DEFAULT_TOLERANCE_G,
  calculateMealEconomics,
  evaluatePlanEconomics,
} from "./economics.js";
import {
  deriveLoadout,
  evaluateComponentPlayability,
  evaluateMealPlayability,
} from "./equipment.js";
import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type BatchPrepTimeline,
  type BatchPrepTimelineInput,
  type BatchTimelineStep,
  type Capability,
  type ComponentShiftNotice,
  type CompositeObjectiveWeights,
  type CompositeScoreBreakdown,
  type CurrencyCode,
  type Ingredient,
  type LowBatteryAction,
  type LowBatteryShiftInput,
  type LowBatteryShiftResult,
  type MealHistoryEntry,
  type MealSlot,
  type MealSwapCandidate,
  type MealSwapInput,
  type PlayabilityStatus,
  type Result,
  type ScheduledMealEntry,
  type TempClass,
  type UserProfile,
  type WaveId,
  type WeeklyPlanInput,
  type WeeklyPlanResult,
  type WeeklyScheduleSlotEntry,
} from "./types.js";

export const WAVE_A_DAY_INDICES: readonly number[] = [0, 1, 2];
export const WAVE_B_DAY_INDICES: readonly number[] = [3, 4, 5, 6];
export const DEFAULT_WAVE_A_PREP_DAY = 0;
export const DEFAULT_WAVE_B_PREP_DAY = 3;
export const DEFAULT_WEEKDAY_DAY_INDICES: readonly number[] = [0, 1, 2, 3, 4];
export const WEEKDAY_ASSEMBLY_MAX_MIN = 10;
export const WEEKDAY_DISH_COUNT_MAX = 2;
export const DESSERT_KCAL_MIN = 150;
export const DESSERT_KCAL_MAX = 300;
export const DESSERT_PROTEIN_MIN_G = 20;
export const DESSERT_FAT_MAX_G = 6;
export const DESSERT_PREP_MAX_MIN = 5;
export const LOW_BATTERY_ASSEMBLY_MAX_MIN = 5;
export const DINNER_BOREDOM_MAX_EXCLUSIVE = 0.5;
export const DEFAULT_MAX_RESTARTS = 4;
export const DEFAULT_MAX_SWAP_ROUNDS = 4;

export const HEAT_CAPABILITIES: readonly Capability[] = [
  "SEAR_SAUTE",
  "BOIL_SIMMER",
  "OVEN_BAKE",
  "DRY_CONVECTION",
  "CRISP_AIR_FRY",
  "BROIL",
  "MICROWAVE_REHEAT",
  "BOIL_WATER_FAST",
  "PRESSURE_COOK",
];

export const DEFAULT_SOLVER_WEIGHTS: CompositeObjectiveWeights = {
  cost: 0.35,
  waste: 0.25,
  boredom: 0.2,
  macro: 0.2,
};

const HEAT_CAP_SET: ReadonlySet<Capability> = new Set(HEAT_CAPABILITIES);
const EPS = 1e-9;
const SCORE_EPS = 1e-9;
const DAYS_IN_WEEK = 7;

const SLOT_ORDER: Readonly<Record<MealSlot, number>> = {
  BREAKFAST: 0,
  LUNCH: 1,
  DINNER: 2,
  DESSERT: 3,
};

const TEMP_CODE: Readonly<Record<TempClass, number>> = {
  HOT: 0,
  WARM: 1,
  COLD: 2,
  MIXED: 3,
};

interface ResolvedMealAccess {
  readonly status: PlayabilityStatus;
  readonly effective_caps: ReadonlySet<Capability>;
  readonly meal_own_time_delta_min: number;
}

interface FastIngredientMeta {
  readonly isPerishable: boolean;
  readonly stdPackG: number;
  readonly toleranceG: number;
  readonly packPrice: number;
  readonly alreadyHave: boolean;
}

interface FastMealMeta {
  readonly meal: AssemblyMeal;
  readonly playability: ResolvedMealAccess;
  readonly proteinG: number;
  readonly fatG: number;
  readonly consumedCost: number;
  readonly ingredientIndices: readonly number[];
  readonly ingredientGrams: readonly number[];
  readonly mealCode: number;
  readonly slotCode: number;
  readonly flavorCode: number;
  readonly textureCode: number;
  readonly proteinCode: number;
  readonly tempCode: number;
  readonly alphaM: number;
  readonly sensoryBonus: number;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function collectMealComponentIds(meal: AssemblyMeal): readonly string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const cid of meal.component_ids) {
    if (!seen.has(cid)) {
      seen.add(cid);
      out.push(cid);
    }
  }
  if (meal.sauce_id !== undefined && !seen.has(meal.sauce_id)) {
    seen.add(meal.sauce_id);
    out.push(meal.sauce_id);
  }
  return out;
}

function validateComponentSpec(comp: BatchComponent): Result<void> {
  if (
    !Number.isFinite(comp.active_prep_min) ||
    !Number.isFinite(comp.passive_cook_min) ||
    !Number.isFinite(comp.dish_count) ||
    !Number.isFinite(comp.fridge_life_days)
  ) {
    return err("NON_FINITE_NUMBER", `Component "${comp.id}" has non-finite numeric fields`, {
      component_id: comp.id,
    });
  }
  if (
    comp.active_prep_min < 0 ||
    comp.passive_cook_min < 0 ||
    !Number.isInteger(comp.dish_count) ||
    comp.dish_count < 0
  ) {
    return err(
      "INVALID_TIMELINE_INPUT",
      `Component "${comp.id}" has invalid active_prep_min, passive_cook_min, or dish_count`,
      { component_id: comp.id },
    );
  }
  if (!Number.isInteger(comp.fridge_life_days) || comp.fridge_life_days <= 0) {
    return err("INVALID_FEATURE_VALUE", "fridge_life_days must be a positive integer", {
      component_id: comp.id,
      fridge_life_days: comp.fridge_life_days,
    });
  }
  return ok(undefined);
}

function validateMealSpec(meal: AssemblyMeal): Result<void> {
  if (!Number.isFinite(meal.assembly_min) || !Number.isFinite(meal.dish_count)) {
    return err("NON_FINITE_NUMBER", `Meal "${meal.id}" has non-finite assembly_min or dish_count`, {
      meal_id: meal.id,
    });
  }
  if (meal.assembly_min < 0 || !Number.isInteger(meal.dish_count) || meal.dish_count < 0) {
    return err(
      "INVALID_FEATURE_VALUE",
      `Meal "${meal.id}" must have assembly_min >= 0 and integer dish_count >= 0`,
      { meal_id: meal.id },
    );
  }
  return ok(undefined);
}

function validateSolverConfig(config?: {
  readonly restarts?: number;
  readonly swap_rounds?: number;
}): Result<{ readonly restarts: number; readonly swapRounds: number }> {
  const restarts = config?.restarts ?? DEFAULT_MAX_RESTARTS;
  const swapRounds = config?.swap_rounds ?? DEFAULT_MAX_SWAP_ROUNDS;
  if (!Number.isFinite(restarts)) {
    return err("NON_FINITE_NUMBER", "solver_config.restarts must be finite", { restarts });
  }
  if (!Number.isInteger(restarts) || restarts < 1) {
    return err("INVALID_TIMELINE_INPUT", "solver_config.restarts must be an integer >= 1", {
      restarts,
    });
  }
  if (!Number.isFinite(swapRounds)) {
    return err("NON_FINITE_NUMBER", "solver_config.swap_rounds must be finite", { swapRounds });
  }
  if (!Number.isInteger(swapRounds) || swapRounds < 0) {
    return err("INVALID_TIMELINE_INPUT", "solver_config.swap_rounds must be an integer >= 0", {
      swapRounds,
    });
  }
  return ok({ restarts: normalizeZero(restarts), swapRounds: normalizeZero(swapRounds) });
}

function validateProfileAndFx(
  profile: UserProfile,
  fxRates: Readonly<Record<CurrencyCode, number>>,
): Result<void> {
  const res = evaluatePlanEconomics({
    entries: [],
    profile,
    componentsById: new Map(),
    ingredientsById: new Map(),
    fx_rates: fxRates,
  });
  return res.ok ? ok(undefined) : res;
}

function validatePrepDays(prepDays?: readonly number[]): Result<readonly [number, number]> {
  const resolved = prepDays ?? [DEFAULT_WAVE_A_PREP_DAY, DEFAULT_WAVE_B_PREP_DAY];
  if (resolved.length !== 2) {
    return err(
      "INVALID_TIMELINE_INPUT",
      "prep_days must have exactly 2 wave prep days [waveA, waveB]",
    );
  }
  const [waRaw, wbRaw] = [resolved[0]!, resolved[1]!];
  if (
    !Number.isInteger(waRaw) ||
    !Number.isInteger(wbRaw) ||
    waRaw < 0 ||
    waRaw > 2 ||
    wbRaw < 3 ||
    wbRaw > 6 ||
    waRaw === wbRaw
  ) {
    return err(
      "INVALID_TIMELINE_INPUT",
      "prep_days must assign waveA in [0..2] and waveB in [3..6]",
      { waveA: waRaw, waveB: wbRaw },
    );
  }
  return ok([normalizeZero(waRaw), normalizeZero(wbRaw)]);
}

/**
 * Deterministic 32-bit seeded PRNG matching unsigned integer semantics.
 */
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state) >>> 0;
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Maps a 0-based `dayIndex` (`0..6`) into `WAVE_A` (`0..2`) or `WAVE_B` (`3..6`).
 */
export function getWaveForDay(
  dayIndex: number,
  prepDays?: readonly number[],
): Result<{ readonly wave: WaveId; readonly prep_day_index: number }> {
  if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex >= DAYS_IN_WEEK) {
    return err("INVALID_DAY_INDEX", "dayIndex must be an integer in [0..6]", { dayIndex });
  }
  const prepRes = validatePrepDays(prepDays);
  if (!prepRes.ok) return prepRes;
  const [prepA, prepB] = prepRes.value;
  return normalizeZero(dayIndex) <= 2
    ? ok({ wave: "WAVE_A", prep_day_index: prepA })
    : ok({ wave: "WAVE_B", prep_day_index: prepB });
}

/**
 * Checks whether all batch components referenced by `meal` stay strictly within `fridge_life_days`
 * (`consume_day - prep_day < fridge_life_days`) on `dayIndex`.
 */
export function isMealSafeOnDay(
  meal: AssemblyMeal,
  dayIndex: number,
  componentsById: ReadonlyMap<string, BatchComponent>,
  prepDays?: readonly number[],
): Result<boolean> {
  const waveRes = getWaveForDay(dayIndex, prepDays);
  if (!waveRes.ok) return waveRes;

  const normDay = normalizeZero(dayIndex);
  const prepDay = waveRes.value.prep_day_index;
  for (const cid of collectMealComponentIds(meal)) {
    const comp = componentsById.get(cid);
    if (comp === undefined) {
      return err(
        "UNKNOWN_COMPONENT_ID",
        `Meal "${meal.id}" references unknown component "${cid}"`,
        {
          meal_id: meal.id,
          component_id: cid,
        },
      );
    }
    if (!Number.isFinite(comp.fridge_life_days)) {
      return err("NON_FINITE_NUMBER", "fridge_life_days must be finite", {
        component_id: cid,
        fridge_life_days: comp.fridge_life_days,
      });
    }
    if (!Number.isInteger(comp.fridge_life_days) || comp.fridge_life_days <= 0) {
      return err("INVALID_FEATURE_VALUE", "fridge_life_days must be a positive integer", {
        component_id: cid,
        fridge_life_days: comp.fridge_life_days,
      });
    }
    const age = normDay - prepDay;
    if (age < 0 || age >= comp.fridge_life_days) {
      return ok(false);
    }
  }
  return ok(true);
}

function collectEffectiveCaps(
  requiredCaps: readonly Capability[],
  missingCaps: readonly Capability[],
  appliedAltCaps: readonly (readonly Capability[])[],
): Set<Capability> {
  const missingSet = new Set(missingCaps);
  const eff = new Set<Capability>();
  for (const c of requiredCaps) {
    if (!missingSet.has(c)) eff.add(c);
  }
  for (const altList of appliedAltCaps) {
    for (const c of altList) eff.add(c);
  }
  return eff;
}

function evaluateMealEffectiveAccess(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  userCaps: ReadonlySet<Capability>,
): Result<ResolvedMealAccess> {
  const playRes = evaluateMealPlayability(meal, componentsById, userCaps);
  if (!playRes.ok) return playRes;

  const effCaps = new Set<Capability>();
  let ownDelta = 0;

  if (playRes.value.status !== "LOCKED") {
    for (const cid of collectMealComponentIds(meal)) {
      const comp = componentsById.get(cid)!;
      const cEval = evaluateComponentPlayability(comp, userCaps);
      if (!cEval.ok) return cEval;
      const cEff = collectEffectiveCaps(
        comp.required_caps,
        cEval.value.missing_caps,
        cEval.value.applied_workarounds.map((w) => w.alt_caps),
      );
      for (const c of cEff) effCaps.add(c);
    }
    const ownCompRes = evaluateComponentPlayability(
      {
        id: meal.id,
        role: "PROTEIN",
        required_caps: meal.required_caps ?? [],
        accelerator_caps: meal.accelerator_caps ?? [],
        workarounds: meal.workarounds ?? [],
        active_prep_min: meal.assembly_min,
        passive_cook_min: 0,
        fridge_life_days: 7,
        freezer_safe: false,
        dish_count: meal.dish_count,
      },
      userCaps,
    );
    if (!ownCompRes.ok) return ownCompRes;
    ownDelta = ownCompRes.value.workaround_time_delta_min;
    const ownEff = collectEffectiveCaps(
      meal.required_caps ?? [],
      ownCompRes.value.missing_caps,
      ownCompRes.value.applied_workarounds.map((w) => w.alt_caps),
    );
    for (const c of ownEff) effCaps.add(c);
  }

  return ok({
    status: playRes.value.status,
    effective_caps: effCaps,
    meal_own_time_delta_min: ownDelta,
  });
}

/**
 * Checks Daily Protein Dessert Slot compliance:
 * - slot === "DESSERT"
 * - playable (not LOCKED) & no-bake (zero effective HEAT_CAPABILITIES, passive_cook_min === 0)
 * - effective prep <= 5 min
 * - 150 <= kcal <= 300, protein_g >= 20, fat_g <= 6
 */
export function isDessertSlotCompliant(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  ingredientsById: ReadonlyMap<string, Ingredient>,
  userCaps: ReadonlySet<Capability>,
  fxRates: Readonly<Record<CurrencyCode, number>> = DEFAULT_FX_RATES_TO_EGP,
): Result<boolean> {
  const mealSpecRes = validateMealSpec(meal);
  if (!mealSpecRes.ok) return mealSpecRes;

  const accessRes = evaluateMealEffectiveAccess(meal, componentsById, userCaps);
  if (!accessRes.ok) return accessRes;

  for (const cid of collectMealComponentIds(meal)) {
    const compSpecRes = validateComponentSpec(componentsById.get(cid)!);
    if (!compSpecRes.ok) return compSpecRes;
  }

  const econRes = calculateMealEconomics(meal, componentsById, ingredientsById, "EGP", fxRates);
  if (!econRes.ok) return econRes;

  if (meal.slot !== "DESSERT") return ok(false);
  if (accessRes.value.status === "LOCKED") return ok(false);
  for (const cap of accessRes.value.effective_caps) {
    if (HEAT_CAP_SET.has(cap)) return ok(false);
  }
  for (const cid of collectMealComponentIds(meal)) {
    const comp = componentsById.get(cid)!;
    if (comp.passive_cook_min > 0) return ok(false);
  }

  const effPrep = meal.assembly_min + accessRes.value.meal_own_time_delta_min;
  if (effPrep > DESSERT_PREP_MAX_MIN + EPS) return ok(false);

  const m = econRes.value;
  return ok(
    m.kcal >= DESSERT_KCAL_MIN - EPS &&
      m.kcal <= DESSERT_KCAL_MAX + EPS &&
      m.protein_g + EPS >= DESSERT_PROTEIN_MIN_G &&
      m.fat_g <= DESSERT_FAT_MAX_G + EPS,
  );
}

function measurePeakConcurrentHeatLanes(steps: readonly BatchTimelineStep[]): number {
  const events: { readonly time: number; readonly delta: number }[] = [];
  for (const step of steps) {
    if (step.heat_lane_index !== null && step.duration_min > 0) {
      events.push({ time: step.start_min, delta: 1 });
      events.push({ time: step.end_min, delta: -1 });
    }
  }
  events.sort((a, b) => a.time - b.time || a.delta - b.delta);
  let active = 0;
  let peak = 0;
  for (const ev of events) {
    active += ev.delta;
    if (active > peak) peak = active;
  }
  return peak;
}

/**
 * Serializes a Wave batch session across available heat lanes (`heat_lanes == 1` by default)
 * sorted Worst Task First (`total_min` desc, `dish_count` desc, `id` asc), interleaving zero-heat
 * prep steps inside open `PASSIVE_SIMMER` windows.
 */
export function buildBatchPrepTimeline(input: BatchPrepTimelineInput): Result<BatchPrepTimeline> {
  const loadoutRes = deriveLoadout(input.owned_equipment_ids, input.equipment_catalog);
  if (!loadoutRes.ok) return loadoutRes;

  const userCaps = new Set<Capability>(loadoutRes.value.capabilities);
  const heatLanes = loadoutRes.value.total_heat_lanes;
  const uniqueIds = [...new Set(input.component_ids)];

  const heated: {
    readonly component_id: string;
    readonly active: number;
    readonly passive: number;
    readonly total: number;
    readonly dish_count: number;
  }[] = [];
  const zeroHeat: {
    readonly component_id: string;
    readonly duration: number;
    readonly dish_count: number;
  }[] = [];

  for (const cid of uniqueIds) {
    const comp = input.componentsById.get(cid);
    if (comp === undefined) {
      return err("UNKNOWN_COMPONENT_ID", `Unknown batch component "${cid}"`, {
        component_id: cid,
      });
    }
    const specRes = validateComponentSpec(comp);
    if (!specRes.ok) return specRes;

    const playRes = evaluateComponentPlayability(comp, userCaps);
    if (!playRes.ok) return playRes;
    if (playRes.value.status === "LOCKED") {
      return err("INFEASIBLE_SCHEDULE", `Locked component "${cid}" cannot enter batch timeline`, {
        component_id: cid,
      });
    }

    const effCaps = collectEffectiveCaps(
      comp.required_caps,
      playRes.value.missing_caps,
      playRes.value.applied_workarounds.map((w) => w.alt_caps),
    );
    const active = normalizeZero(
      Math.max(0, comp.active_prep_min + playRes.value.workaround_time_delta_min),
    );
    const passive = normalizeZero(comp.passive_cook_min);
    const dishCount = normalizeZero(comp.dish_count);
    const needsHeat = [...effCaps].some((c) => HEAT_CAP_SET.has(c)) || passive > 0;

    if (needsHeat) {
      if (heatLanes === 0) {
        return err(
          "INFEASIBLE_SCHEDULE",
          `Heated batch component "${cid}" requires at least 1 heat lane`,
          { component_id: cid },
        );
      }
      heated.push({
        component_id: cid,
        active,
        passive,
        total: normalizeZero(active + passive),
        dish_count: dishCount,
      });
    } else {
      zeroHeat.push({
        component_id: cid,
        duration: active,
        dish_count: dishCount,
      });
    }
  }

  heated.sort(
    (a, b) =>
      b.total - a.total ||
      b.dish_count - a.dish_count ||
      compareAscii(a.component_id, b.component_id),
  );
  zeroHeat.sort(
    (a, b) =>
      b.duration - a.duration ||
      b.dish_count - a.dish_count ||
      compareAscii(a.component_id, b.component_id),
  );

  const laneFree = Array.from({ length: heatLanes }, () => 0);
  const steps: BatchTimelineStep[] = [];
  const passiveWindows: {
    readonly component_id: string;
    cursor: number;
    readonly end: number;
  }[] = [];

  const wavePrefix = input.wave.toLowerCase();

  for (const h of heated) {
    let bestLane = 0;
    for (let i = 1; i < laneFree.length; i += 1) {
      if (laneFree[i]! < laneFree[bestLane]!) bestLane = i;
    }
    const start = laneFree[bestLane]!;
    const activeEnd = normalizeZero(start + h.active);
    const end = normalizeZero(activeEnd + h.passive);

    if (h.active > 0 || h.passive === 0) {
      steps.push({
        step_id: `${wavePrefix}:${h.component_id}:active`,
        component_id: h.component_id,
        kind: "ACTIVE_HEAT",
        start_min: start,
        end_min: activeEnd,
        duration_min: h.active,
        heat_lane_index: normalizeZero(bestLane),
        dish_count: h.dish_count,
      });
    }
    if (h.passive > 0) {
      steps.push({
        step_id: `${wavePrefix}:${h.component_id}:passive`,
        component_id: h.component_id,
        kind: "PASSIVE_SIMMER",
        start_min: activeEnd,
        end_min: end,
        duration_min: h.passive,
        heat_lane_index: normalizeZero(bestLane),
        dish_count: h.dish_count,
      });
      passiveWindows.push({
        component_id: h.component_id,
        cursor: activeEnd,
        end,
      });
    }
    laneFree[bestLane] = end;
  }

  passiveWindows.sort(
    (a, b) => a.cursor - b.cursor || a.end - b.end || compareAscii(a.component_id, b.component_id),
  );

  let zeroHeatCursor = 0;
  let spillCursor = laneFree.length > 0 ? Math.max(...laneFree) : 0;

  for (const z of zeroHeat) {
    let placed = false;
    for (const win of passiveWindows) {
      const start = Math.max(win.cursor, zeroHeatCursor);
      if (win.end - start >= z.duration) {
        const end = normalizeZero(start + z.duration);
        steps.push({
          step_id: `${wavePrefix}:${z.component_id}:prep`,
          component_id: z.component_id,
          kind: "ZERO_HEAT_PREP",
          start_min: normalizeZero(start),
          end_min: end,
          duration_min: z.duration,
          heat_lane_index: null,
          interleaved_inside_component_id: win.component_id,
          dish_count: z.dish_count,
        });
        win.cursor = end;
        zeroHeatCursor = end;
        placed = true;
        break;
      }
    }
    if (!placed) {
      const start = Math.max(spillCursor, zeroHeatCursor);
      const end = normalizeZero(start + z.duration);
      steps.push({
        step_id: `${wavePrefix}:${z.component_id}:prep`,
        component_id: z.component_id,
        kind: "ZERO_HEAT_PREP",
        start_min: normalizeZero(start),
        end_min: end,
        duration_min: z.duration,
        heat_lane_index: null,
        dish_count: z.dish_count,
      });
      spillCursor = end;
      zeroHeatCursor = end;
    }
  }

  steps.sort(
    (a, b) =>
      a.start_min - b.start_min ||
      a.end_min - b.end_min ||
      (a.kind === "ZERO_HEAT_PREP" ? 1 : 0) - (b.kind === "ZERO_HEAT_PREP" ? 1 : 0) ||
      compareAscii(a.component_id, b.component_id),
  );

  const wallClock = normalizeZero(steps.reduce((acc, s) => Math.max(acc, s.end_min), 0));
  const serialTotal = normalizeZero(
    heated.reduce((acc, h) => acc + h.total, 0) + zeroHeat.reduce((acc, z) => acc + z.duration, 0),
  );
  const peakConcurrent = normalizeZero(measurePeakConcurrentHeatLanes(steps));

  return ok({
    wave: input.wave,
    total_heat_lanes: normalizeZero(heatLanes),
    component_ids: uniqueIds.sort(compareAscii),
    steps,
    total_wall_clock_min: wallClock,
    uninterleaved_serial_min: serialTotal,
    interleaved_time_saved_min: normalizeZero(serialTotal - wallClock),
    max_concurrent_heat_lanes: peakConcurrent,
    heat_lane_violations: peakConcurrent > heatLanes ? 1 : 0,
  });
}

function resolveWeights(
  partial?: Partial<CompositeObjectiveWeights>,
): Result<CompositeObjectiveWeights> {
  const weights: CompositeObjectiveWeights = {
    cost: partial?.cost ?? DEFAULT_SOLVER_WEIGHTS.cost,
    waste: partial?.waste ?? DEFAULT_SOLVER_WEIGHTS.waste,
    boredom: partial?.boredom ?? DEFAULT_SOLVER_WEIGHTS.boredom,
    macro: partial?.macro ?? DEFAULT_SOLVER_WEIGHTS.macro,
  };
  for (const [key, val] of Object.entries(weights)) {
    if (!Number.isFinite(val) || val < 0) {
      return err("NON_FINITE_NUMBER", `Solver weight "${key}" must be finite and >= 0`, {
        weight: key,
        value: val,
      });
    }
  }
  return ok(weights);
}

function resolveWeekdays(indices?: readonly number[]): Result<ReadonlySet<number>> {
  const list = indices ?? DEFAULT_WEEKDAY_DAY_INDICES;
  for (const d of list) {
    if (!Number.isInteger(d) || d < 0 || d >= DAYS_IN_WEEK) {
      return err("INVALID_DAY_INDEX", `weekday_day_indices entry ${d} must be integer in [0..6]`, {
        dayIndex: d,
      });
    }
  }
  return ok(new Set(list));
}

function resolvePackFast(
  totalGrams: number,
  packSizeG: number,
  uses: number,
  toleranceG: number,
  applyTolerance: boolean,
): { readonly adjustedPacks: number; readonly adjustedLeftover: number } {
  if (totalGrams <= EPS) return { adjustedPacks: 0, adjustedLeftover: 0 };
  const rawPacks = Math.max(1, Math.ceil((totalGrams - EPS) / packSizeG));
  const rawLeft = Math.max(0, rawPacks * packSizeG - totalGrams);
  const flex = applyTolerance ? uses * toleranceG : 0;
  const floorPacks = Math.floor((totalGrams + EPS) / packSizeG);
  const excess = totalGrams - floorPacks * packSizeG;
  if (floorPacks >= 1 && excess > EPS && excess <= flex + EPS) {
    return { adjustedPacks: floorPacks, adjustedLeftover: 0 };
  }
  if (rawLeft > EPS && rawLeft <= flex + EPS) {
    return { adjustedPacks: rawPacks, adjustedLeftover: 0 };
  }
  return { adjustedPacks: rawPacks, adjustedLeftover: rawLeft };
}

function buildCompositeBreakdownFromParts(
  econ: {
    readonly grocery_purchase_cost: number;
    readonly weekly_budget_cap: number;
    readonly within_budget: boolean;
    readonly package_waste_adjusted_g: number;
    readonly total_raw_grams: number;
    readonly flagged_count: number;
    readonly protein_deficit_g: number;
    readonly fat_excess_g: number;
  },
  boredomEvalTotals: readonly number[],
  blockedCount: number,
  allDinnersUnderHalf: boolean,
  dailyProteinFloor: number,
  dailyFatCap: number,
  numDays: number,
  weights: CompositeObjectiveWeights,
): CompositeScoreBreakdown {
  const budgetDenom = Math.max(1, econ.weekly_budget_cap);
  const costRatio =
    econ.grocery_purchase_cost / budgetDenom +
    (econ.within_budget
      ? 0
      : (2 * (econ.grocery_purchase_cost - econ.weekly_budget_cap)) / budgetDenom);
  const wasteRatio =
    econ.package_waste_adjusted_g / Math.max(1, econ.total_raw_grams) + 0.15 * econ.flagged_count;
  const nEvals = Math.max(1, boredomEvalTotals.length);
  let bSum = 0;
  for (const val of boredomEvalTotals) {
    if (val > 0) bSum += val;
  }
  const boredomScore = bSum / nEvals;
  const dCount = Math.max(1, numDays);
  const macroDevRatio =
    econ.protein_deficit_g / Math.max(1, dCount * dailyProteinFloor) +
    econ.fat_excess_g / Math.max(1, dCount * Math.max(1, dailyFatCap));
  const compositeScore =
    weights.cost * costRatio +
    weights.waste * wasteRatio +
    weights.boredom * boredomScore +
    weights.macro * macroDevRatio;
  const hardViolations = blockedCount + (allDinnersUnderHalf ? 0 : 1);

  return {
    cost_ratio: normalizeZero(costRatio),
    waste_ratio: normalizeZero(wasteRatio),
    boredom_score: normalizeZero(boredomScore),
    macro_deviation_ratio: normalizeZero(macroDevRatio),
    composite_score: normalizeZero(compositeScore),
    hard_violations: hardViolations,
  };
}

function evaluateCompositeFull(
  entries: readonly ScheduledMealEntry[],
  profile: UserProfile,
  componentsById: ReadonlyMap<string, BatchComponent>,
  ingredientsById: ReadonlyMap<string, Ingredient>,
  initialHistory: readonly MealHistoryEntry[],
  alreadyHaveIds: readonly string[],
  applyTolerance: boolean,
  fxRates: Readonly<Record<CurrencyCode, number>>,
  weights: CompositeObjectiveWeights,
): Result<{
  readonly score_breakdown: CompositeScoreBreakdown;
  readonly boredom_summary: ReturnType<typeof simulateScheduleBoredom> extends Result<infer T>
    ? T
    : never;
  readonly economics_summary: ReturnType<typeof evaluatePlanEconomics> extends Result<infer T>
    ? T
    : never;
}> {
  const bRes = simulateScheduleBoredom(entries, initialHistory, componentsById);
  if (!bRes.ok) return bRes;

  const eRes = evaluatePlanEconomics({
    entries,
    profile,
    componentsById,
    ingredientsById,
    already_have_ingredient_ids: alreadyHaveIds,
    apply_tolerance: applyTolerance,
    fx_rates: fxRates,
  });
  if (!eRes.ok) return eRes;

  let totalRawGrams = 0;
  for (const item of eRes.value.shopping_list) totalRawGrams += item.total_raw_grams;

  let protDef = 0;
  let fatExc = 0;
  for (const d of eRes.value.daily_summaries) {
    protDef += d.protein_deficit_g;
    fatExc += d.fat_excess_g;
  }

  const score = buildCompositeBreakdownFromParts(
    {
      grocery_purchase_cost: eRes.value.grocery_purchase_cost,
      weekly_budget_cap: eRes.value.weekly_budget_cap,
      within_budget: eRes.value.within_budget,
      package_waste_adjusted_g: eRes.value.package_waste_adjusted_g,
      total_raw_grams: totalRawGrams,
      flagged_count: eRes.value.flagged_single_use_perishable_ids.length,
      protein_deficit_g: protDef,
      fat_excess_g: fatExc,
    },
    bRes.value.evaluations.map((ev) => ev.total_penalty),
    bRes.value.blocked_count,
    bRes.value.all_dinners_under_half,
    profile.daily_protein_floor_g,
    profile.daily_fat_cap_g,
    eRes.value.daily_summaries.length,
    weights,
  );

  return ok({
    score_breakdown: score,
    boredom_summary: bRes.value,
    economics_summary: eRes.value,
  });
}

function validateDayMealGates(
  meal: AssemblyMeal,
  dayIndex: number,
  playAccess: ResolvedMealAccess,
  componentsById: ReadonlyMap<string, BatchComponent>,
  ingredientsById: ReadonlyMap<string, Ingredient>,
  userCaps: ReadonlySet<Capability>,
  weekdaySet: ReadonlySet<number>,
  prepDays: readonly [number, number],
  fxRates: Readonly<Record<CurrencyCode, number>>,
): Result<boolean> {
  if (playAccess.status === "LOCKED") return ok(false);
  const safeRes = isMealSafeOnDay(meal, dayIndex, componentsById, prepDays);
  if (!safeRes.ok) return safeRes;
  if (!safeRes.value) return ok(false);

  const effAsm = meal.assembly_min + playAccess.meal_own_time_delta_min;
  if (
    weekdaySet.has(dayIndex) &&
    (effAsm > WEEKDAY_ASSEMBLY_MAX_MIN + EPS || meal.dish_count > WEEKDAY_DISH_COUNT_MAX)
  ) {
    return ok(false);
  }
  if (meal.slot === "DESSERT") {
    return isDessertSlotCompliant(meal, componentsById, ingredientsById, userCaps, fxRates);
  }
  return ok(true);
}

/**
 * Deterministically plans a 7-day Wave A/Wave B meal schedule and interleaved single-burner
 * batch prep timelines in `< 200ms`.
 */
export function generateWeeklyPlan(input: WeeklyPlanInput): Result<WeeklyPlanResult> {
  const rawSeed = input.seed ?? 1337;
  if (!Number.isFinite(rawSeed)) {
    return err("INVALID_SEED", "seed must be a finite number", { seed: rawSeed });
  }
  const seed = normalizeZero(rawSeed);

  const weightsRes = resolveWeights(input.weights);
  if (!weightsRes.ok) return weightsRes;
  const weights = weightsRes.value;

  const prepDaysRes = validatePrepDays(input.profile.prep_days);
  if (!prepDaysRes.ok) return prepDaysRes;
  const prepDays = prepDaysRes.value;

  const weekdaysRes = resolveWeekdays(input.profile.weekday_day_indices);
  if (!weekdaysRes.ok) return weekdaysRes;
  const weekdaySet = weekdaysRes.value;

  const solverCfgRes = validateSolverConfig(input.solver_config);
  if (!solverCfgRes.ok) return solverCfgRes;
  const { restarts, swapRounds } = solverCfgRes.value;

  const fxRates = input.fx_rates ?? DEFAULT_FX_RATES_TO_EGP;
  const profileValidRes = validateProfileAndFx(input.profile, fxRates);
  if (!profileValidRes.ok) return profileValidRes;

  const applyTolerance = input.apply_tolerance ?? true;
  const alreadyHaveIds = input.already_have_ingredient_ids ?? [];
  const alreadyHaveSet = new Set(alreadyHaveIds);
  const initHist = input.initial_history ?? [];
  const dessertTiming = input.profile.dessert_timing ?? "EVENING";

  const loadoutRes = deriveLoadout(input.profile.owned_equipment_ids, input.equipment_catalog);
  if (!loadoutRes.ok) return loadoutRes;
  const userCaps = new Set<Capability>(loadoutRes.value.capabilities);

  const componentsById = new Map<string, BatchComponent>();
  for (const comp of input.components) {
    if (componentsById.has(comp.id)) {
      return err("DUPLICATE_CATALOG_ID", `Duplicate batch component "${comp.id}"`, {
        component_id: comp.id,
      });
    }
    const compSpecRes = validateComponentSpec(comp);
    if (!compSpecRes.ok) return compSpecRes;
    componentsById.set(comp.id, comp);
  }

  const ingredientsById = new Map<string, Ingredient>();
  for (const ing of input.ingredients) {
    if (ingredientsById.has(ing.id)) {
      return err("DUPLICATE_CATALOG_ID", `Duplicate ingredient "${ing.id}"`, {
        ingredient_id: ing.id,
      });
    }
    ingredientsById.set(ing.id, ing);
  }

  const hasBreakfast = input.meals.some((m) => m.slot === "BREAKFAST");
  const rawSlots: MealSlot[] = input.slots
    ? [...new Set(input.slots)]
    : hasBreakfast
      ? ["BREAKFAST", "LUNCH", "DINNER", "DESSERT"]
      : ["LUNCH", "DINNER", "DESSERT"];
  const activeSlots = [...rawSlots].sort((a, b) => SLOT_ORDER[a] - SLOT_ORDER[b]);
  if (activeSlots.length === 0) {
    return err("NO_PLAYABLE_MEALS", "At least one MealSlot is required");
  }

  // Validate meals once (uniqueness, finite metrics, playability, economics)
  const seenMealIds = new Set<string>();
  const accessByMealId = new Map<string, ResolvedMealAccess>();
  const econByMealId = new Map<
    string,
    ReturnType<typeof calculateMealEconomics> extends Result<infer T> ? T : never
  >();
  const playableBySlot = new Map<MealSlot, AssemblyMeal[]>();
  for (const s of activeSlots) playableBySlot.set(s, []);

  for (const meal of input.meals) {
    if (seenMealIds.has(meal.id)) {
      return err("DUPLICATE_CATALOG_ID", `Duplicate meal id "${meal.id}"`, { meal_id: meal.id });
    }
    seenMealIds.add(meal.id);

    const mealSpecRes = validateMealSpec(meal);
    if (!mealSpecRes.ok) return mealSpecRes;

    const accessRes = evaluateMealEffectiveAccess(meal, componentsById, userCaps);
    if (!accessRes.ok) return accessRes;
    accessByMealId.set(meal.id, accessRes.value);
    if (accessRes.value.status === "LOCKED") continue;

    const econRes = calculateMealEconomics(
      meal,
      componentsById,
      ingredientsById,
      input.profile.currency,
      fxRates,
    );
    if (!econRes.ok) return econRes;
    econByMealId.set(meal.id, econRes.value);
    playableBySlot.get(meal.slot)?.push(meal);
  }

  for (const s of activeSlots) {
    if ((playableBySlot.get(s)?.length ?? 0) === 0) {
      return err("NO_PLAYABLE_MEALS", `Zero playable meals exist for slot "${s}"`, { slot: s });
    }
  }

  // Precompute eligible meals for each (day, slot)
  const positions: { readonly day_index: number; readonly slot: MealSlot }[] = [];
  const eligibleByPos: FastMealMeta[][] = [];

  // Build integer interners for fast boredom/economics evaluation
  const ingMeta: FastIngredientMeta[] = [];
  const ingIdxMap = new Map<string, number>();
  const internIngredient = (ingId: string): number => {
    const existing = ingIdxMap.get(ingId);
    if (existing !== undefined) return existing;
    const ing = ingredientsById.get(ingId)!;
    const fromCurr = ing.currency ?? "EGP";
    const priceKg =
      fromCurr === input.profile.currency
        ? ing.region_price_per_kg
        : (ing.region_price_per_kg * fxRates[fromCurr]) / fxRates[input.profile.currency];
    const idx = ingMeta.length;
    ingIdxMap.set(ingId, idx);
    ingMeta.push({
      isPerishable: ing.shelf_type === "PERISHABLE",
      stdPackG: ing.std_pack_g,
      toleranceG: ing.tolerance_g ?? input.profile.tolerance_g ?? DEFAULT_TOLERANCE_G,
      packPrice: (ing.std_pack_g / 1000) * priceKg,
      alreadyHave: alreadyHaveSet.has(ingId),
    });
    return idx;
  };

  const strIntern = new Map<string, number>();
  const internStr = (value: string): number => {
    const existing = strIntern.get(value);
    if (existing !== undefined) return existing;
    const id = strIntern.size;
    strIntern.set(value, id);
    return id;
  };

  const fastMealById = new Map<string, FastMealMeta>();
  const mealCompsMap = new Map<string, ReadonlySet<string>>();
  for (const meal of input.meals) {
    const access = accessByMealId.get(meal.id)!;
    if (access.status === "LOCKED") continue;
    const econ = econByMealId.get(meal.id)!;
    const idxList: number[] = [];
    const gramList: number[] = [];
    for (const u of econ.ingredients) {
      if (u.grams <= EPS) continue;
      idxList.push(internIngredient(u.ingredient_id));
      gramList.push(u.grams);
    }
    const pRes = resolvePrimaryProtein(meal, componentsById);
    if (!pRes.ok) return pRes;
    mealCompsMap.set(meal.id, new Set(collectMealComponentIds(meal)));
    fastMealById.set(meal.id, {
      meal,
      playability: access,
      proteinG: econ.protein_g,
      fatG: econ.fat_g,
      consumedCost: econ.consumed_cost,
      ingredientIndices: idxList,
      ingredientGrams: gramList,
      mealCode: internStr(`m:${meal.id}`),
      slotCode: SLOT_ORDER[meal.slot],
      flavorCode: internStr(`f:${meal.flavor_profile.trim().toLowerCase()}`),
      textureCode: internStr(`t:${meal.texture_class.trim().toLowerCase()}`),
      proteinCode: pRes.value === null ? -1 : internStr(`p:${pRes.value}`),
      tempCode: TEMP_CODE[meal.temp_class],
      alphaM: CIRCADIAN_SLOT_MULTIPLIERS[meal.slot],
      sensoryBonus:
        meal.sensory_contrasts_count >= SENSORY_CONTRAST_THRESHOLD ? -SENSORY_COMPLEXITY_BONUS : 0,
    });
  }

  for (let d = 0; d < DAYS_IN_WEEK; d += 1) {
    for (const s of activeSlots) {
      const candidates: FastMealMeta[] = [];
      for (const m of playableBySlot.get(s)!) {
        const access = accessByMealId.get(m.id)!;
        const okRes = validateDayMealGates(
          m,
          d,
          access,
          componentsById,
          ingredientsById,
          userCaps,
          weekdaySet,
          prepDays,
          fxRates,
        );
        if (!okRes.ok) return okRes;
        if (okRes.value) candidates.push(fastMealById.get(m.id)!);
      }
      if (candidates.length === 0) {
        return err("INFEASIBLE_SCHEDULE", `No eligible meals pass gates for day ${d} slot "${s}"`, {
          dayIndex: d,
          slot: s,
        });
      }
      candidates.sort((a, b) => compareAscii(a.meal.id, b.meal.id));
      positions.push({ day_index: d, slot: s });
      eligibleByPos.push(candidates);
    }
  }

  // Validate initial history once via simulateScheduleBoredom on empty entries
  const histCheck = simulateScheduleBoredom([], initHist, componentsById);
  if (!histCheck.ok) return histCheck;

  const encodedHist = initHist.map((h) => ({
    dayIndex: h.day_index,
    slotCode: SLOT_ORDER[h.slot],
    mealCode: internStr(`m:${h.meal_id}`),
    flavorCode: internStr(`f:${h.flavor_profile.trim().toLowerCase()}`),
    textureCode: internStr(`t:${h.texture_class.trim().toLowerCase()}`),
    proteinCode:
      h.primary_protein && h.primary_protein.trim().length > 0
        ? internStr(`p:${h.primary_protein.trim().toLowerCase()}`)
        : -1,
    tempCode: TEMP_CODE[h.temp_class],
  }));

  // Precompute exp(-d / tau) tables for d=1..14
  const expRecipe = Array.from({ length: BOREDOM_WINDOW_DAYS + 1 }, (_, d) =>
    Math.exp(-d / BOREDOM_FEATURE_PARAMS.recipe_id.tau_days),
  );
  const expFlavor = Array.from({ length: BOREDOM_WINDOW_DAYS + 1 }, (_, d) =>
    Math.exp(-d / BOREDOM_FEATURE_PARAMS.flavor_profile.tau_days),
  );
  const expTexture = Array.from({ length: BOREDOM_WINDOW_DAYS + 1 }, (_, d) =>
    Math.exp(-d / BOREDOM_FEATURE_PARAMS.texture_class.tau_days),
  );
  const expProtein = Array.from({ length: BOREDOM_WINDOW_DAYS + 1 }, (_, d) =>
    Math.exp(-d / BOREDOM_FEATURE_PARAMS.primary_protein.tau_days),
  );
  const expTemp = Array.from({ length: BOREDOM_WINDOW_DAYS + 1 }, (_, d) =>
    Math.exp(-d / BOREDOM_FEATURE_PARAMS.temp_class.tau_days),
  );

  const evalCandidateAgainstEncoded = (
    cur: FastMealMeta,
    dCur: number,
    gridSliceEnd: number,
    extraGrid?: readonly FastMealMeta[],
    extraPrior?: readonly { readonly dayIndex: number; readonly meta: FastMealMeta }[],
  ): { readonly blocked: boolean; readonly totalPenalty: number } => {
    const sCur = cur.slotCode;
    const savoryCur = sCur === 1 || sCur === 2;
    let recP = 0;
    let flvP = 0;
    let texP = 0;
    let prtP = 0;
    let tmpP = 0;
    let blocked = false;

    const scan = (
      hDay: number,
      hSlot: number,
      hMeal: number,
      hFlv: number,
      hTex: number,
      hPrt: number,
      hTmp: number,
    ): void => {
      const d = dCur - hDay;
      if (d < 0) return;
      if (hSlot === sCur && d >= 1 && d <= BOREDOM_WINDOW_DAYS) {
        if (cur.mealCode === hMeal)
          recP += cur.alphaM * BOREDOM_FEATURE_PARAMS.recipe_id.weight * expRecipe[d]!;
        if (cur.flavorCode === hFlv)
          flvP += cur.alphaM * BOREDOM_FEATURE_PARAMS.flavor_profile.weight * expFlavor[d]!;
        if (cur.textureCode === hTex)
          texP += cur.alphaM * BOREDOM_FEATURE_PARAMS.texture_class.weight * expTexture[d]!;
        if (cur.proteinCode !== -1 && hPrt !== -1 && cur.proteinCode === hPrt)
          prtP += cur.alphaM * BOREDOM_FEATURE_PARAMS.primary_protein.weight * expProtein[d]!;
        if (cur.tempCode === hTmp)
          tmpP += cur.alphaM * BOREDOM_FEATURE_PARAMS.temp_class.weight * expTemp[d]!;
      }
      if (
        sCur === 2 &&
        hSlot === 2 &&
        hMeal === cur.mealCode &&
        d >= 1 &&
        d < DINNER_EXACT_COOLDOWN_DAYS
      ) {
        blocked = true;
      }
      if (
        savoryCur &&
        (hSlot === 1 || hSlot === 2) &&
        hFlv === cur.flavorCode &&
        (d === 1 || (d === 0 && hSlot !== sCur))
      ) {
        blocked = true;
      }
    };

    for (const h of encodedHist) {
      scan(
        h.dayIndex,
        h.slotCode,
        h.mealCode,
        h.flavorCode,
        h.textureCode,
        h.proteinCode,
        h.tempCode,
      );
    }
    if (extraGrid !== undefined) {
      for (let q = 0; q < gridSliceEnd; q += 1) {
        const prev = extraGrid[q]!;
        scan(
          positions[q]!.day_index,
          prev.slotCode,
          prev.mealCode,
          prev.flavorCode,
          prev.textureCode,
          prev.proteinCode,
          prev.tempCode,
        );
      }
    }
    if (extraPrior !== undefined) {
      for (const pr of extraPrior) {
        const h = pr.meta;
        scan(
          pr.dayIndex,
          h.slotCode,
          h.mealCode,
          h.flavorCode,
          h.textureCode,
          h.proteinCode,
          h.tempCode,
        );
      }
    }

    return { blocked, totalPenalty: recP + flvP + texP + prtP + tmpP + cur.sensoryBonus };
  };

  const scoreFastGrid = (grid: readonly FastMealMeta[]): CompositeScoreBreakdown => {
    const nPos = grid.length;
    const mCount = ingMeta.length;
    const ingGrams = new Float64Array(mCount);
    const ingUses = new Int32Array(mCount);
    const dayProt = new Float64Array(DAYS_IN_WEEK);
    const dayFat = new Float64Array(DAYS_IN_WEEK);

    for (let p = 0; p < nPos; p += 1) {
      const meta = grid[p]!;
      const d = positions[p]!.day_index;
      dayProt[d] = dayProt[d]! + meta.proteinG;
      dayFat[d] = dayFat[d]! + meta.fatG;
      for (let j = 0; j < meta.ingredientIndices.length; j += 1) {
        const idx = meta.ingredientIndices[j]!;
        ingGrams[idx] = ingGrams[idx]! + meta.ingredientGrams[j]!;
        ingUses[idx] = ingUses[idx]! + 1;
      }
    }

    let groceryCost = 0;
    let wasteAdj = 0;
    let totalRaw = 0;
    let flaggedCount = 0;
    for (let k = 0; k < mCount; k += 1) {
      const g = ingGrams[k]!;
      if (g <= EPS) continue;
      totalRaw += g;
      const meta = ingMeta[k]!;
      const uses = ingUses[k]!;
      const pack = resolvePackFast(g, meta.stdPackG, uses, meta.toleranceG, applyTolerance);
      if (!meta.alreadyHave) groceryCost += pack.adjustedPacks * meta.packPrice;
      const itemWaste = meta.isPerishable ? pack.adjustedLeftover : 0;
      wasteAdj += itemWaste;
      if (meta.isPerishable && uses < 2 && itemWaste > EPS) flaggedCount += 1;
    }

    let protDef = 0;
    let fatExc = 0;
    for (let d = 0; d < DAYS_IN_WEEK; d += 1) {
      protDef += Math.max(0, input.profile.daily_protein_floor_g - dayProt[d]!);
      fatExc += Math.max(0, dayFat[d]! - input.profile.daily_fat_cap_g);
    }

    // Evaluate chronological boredom over encodedHist + grid (positions already sorted by day, slot)
    const totalPenalties: number[] = [];
    let blockedCount = 0;
    let allDinnersUnderHalf = true;

    for (let p = 0; p < nPos; p += 1) {
      const cur = grid[p]!;
      const ev = evalCandidateAgainstEncoded(cur, positions[p]!.day_index, p, grid);
      totalPenalties.push(ev.totalPenalty);
      if (ev.blocked) blockedCount += 1;
      if (cur.slotCode === 2 && ev.totalPenalty >= DINNER_BOREDOM_MAX_EXCLUSIVE) {
        allDinnersUnderHalf = false;
      }
    }

    return buildCompositeBreakdownFromParts(
      {
        grocery_purchase_cost: normalizeZero(groceryCost),
        weekly_budget_cap: normalizeZero(input.profile.weekly_budget_cap),
        within_budget: normalizeZero(groceryCost) <= input.profile.weekly_budget_cap + EPS,
        package_waste_adjusted_g: normalizeZero(wasteAdj),
        total_raw_grams: normalizeZero(totalRaw),
        flagged_count: flaggedCount,
        protein_deficit_g: protDef,
        fat_excess_g: fatExc,
      },
      totalPenalties,
      blockedCount,
      allDinnersUnderHalf,
      input.profile.daily_protein_floor_g,
      input.profile.daily_fat_cap_g,
      DAYS_IN_WEEK,
      weights,
    );
  };

  const rng = createMulberry32(seed);
  let bestGrid: FastMealMeta[] | null = null;
  let bestScoreKey: {
    readonly hard: number;
    readonly roundedScore: number;
    readonly tie: string;
  } | null = null;

  const evalSingleForwardBoredom = (
    cand: FastMealMeta,
    dayIndex: number,
    prior: readonly { readonly dayIndex: number; readonly meta: FastMealMeta }[],
  ): { readonly blocked: boolean; readonly totalPenalty: number } =>
    evalCandidateAgainstEncoded(cand, dayIndex, 0, undefined, prior);

  for (let r = 0; r < restarts; r += 1) {
    const grid: FastMealMeta[] = [];
    const waveAComps = new Set<string>();
    const waveBComps = new Set<string>();
    const prior: { readonly dayIndex: number; readonly meta: FastMealMeta }[] = [];

    for (let p = 0; p < positions.length; p += 1) {
      const pos = positions[p]!;
      const waveSet = pos.day_index <= 2 ? waveAComps : waveBComps;
      const cands = eligibleByPos[p]!;
      let chosen = cands[0]!;
      let chosenKey: readonly [number, number, string] | null = null;

      for (const c of cands) {
        const bev = evalSingleForwardBoredom(c, pos.day_index, prior);
        const dinnerFail =
          pos.slot === "DINNER" && bev.totalPenalty >= DINNER_BOREDOM_MAX_EXCLUSIVE ? 1 : 0;
        const hard = (bev.blocked ? 1 : 0) + dinnerFail;
        let newComps = 0;
        for (const cid of mealCompsMap.get(c.meal.id)!) {
          if (!waveSet.has(cid)) newComps += 1;
        }
        const perUnitPDef = Math.max(
          0,
          input.profile.daily_protein_floor_g / activeSlots.length - c.proteinG,
        );
        const perUnitFExc = Math.max(
          0,
          c.fatG - input.profile.daily_fat_cap_g / activeSlots.length,
        );
        const jitter = r === 0 ? 0 : 0.35 * rng();
        const gScore =
          c.consumedCost / Math.max(1, input.profile.weekly_budget_cap / DAYS_IN_WEEK) +
          0.25 * newComps +
          0.4 * Math.max(0, bev.totalPenalty) +
          0.02 * perUnitPDef +
          0.03 * perUnitFExc +
          jitter;

        if (
          chosenKey === null ||
          hard < chosenKey[0] ||
          (hard === chosenKey[0] &&
            (gScore < chosenKey[1] ||
              (gScore === chosenKey[1] && compareAscii(c.meal.id, chosenKey[2]) < 0)))
        ) {
          chosen = c;
          chosenKey = [hard, gScore, c.meal.id];
        }
      }

      grid.push(chosen);
      for (const cid of mealCompsMap.get(chosen.meal.id)!) waveSet.add(cid);
      prior.push({ dayIndex: pos.day_index, meta: chosen });
    }

    // Local-swap refinement
    for (let round = 0; round < swapRounds; round += 1) {
      let improved = false;
      let curEval = scoreFastGrid(grid);
      for (let p = 0; p < positions.length; p += 1) {
        const orig = grid[p]!;
        let bestAlt = orig;
        let bestAltEval = curEval;
        for (const alt of eligibleByPos[p]!) {
          if (alt.meal.id === orig.meal.id) continue;
          grid[p] = alt;
          const trialEval = scoreFastGrid(grid);
          if (
            trialEval.hard_violations < bestAltEval.hard_violations ||
            (trialEval.hard_violations === bestAltEval.hard_violations &&
              trialEval.composite_score < bestAltEval.composite_score - SCORE_EPS)
          ) {
            bestAlt = alt;
            bestAltEval = trialEval;
          }
        }
        grid[p] = bestAlt;
        if (bestAlt.meal.id !== orig.meal.id) {
          curEval = bestAltEval;
          improved = true;
        }
      }
      if (!improved) break;
    }

    const candScore = scoreFastGrid(grid);
    const rounded = Math.round(candScore.composite_score * 1e9) / 1e9;
    const tie = grid
      .map((meta, idx) => `${positions[idx]!.day_index}:${meta.meal.slot}:${meta.meal.id}`)
      .join("|");

    if (
      bestScoreKey === null ||
      candScore.hard_violations < bestScoreKey.hard ||
      (candScore.hard_violations === bestScoreKey.hard &&
        (rounded < bestScoreKey.roundedScore ||
          (rounded === bestScoreKey.roundedScore && compareAscii(tie, bestScoreKey.tie) < 0)))
    ) {
      bestScoreKey = { hard: candScore.hard_violations, roundedScore: rounded, tie };
      bestGrid = [...grid];
    }
  }

  if (bestGrid === null || bestScoreKey === null || bestScoreKey.hard > 0) {
    return err(
      "INFEASIBLE_SCHEDULE",
      "Unable to construct a 7-day schedule satisfying all cooldown and dinner boredom limits",
    );
  }

  const finalEntries: ScheduledMealEntry[] = bestGrid.map((meta, idx) => ({
    day_index: positions[idx]!.day_index,
    meal: meta.meal,
  }));

  const verifiedRes = evaluateCompositeFull(
    finalEntries,
    input.profile,
    componentsById,
    ingredientsById,
    initHist,
    alreadyHaveIds,
    applyTolerance,
    fxRates,
    weights,
  );
  if (!verifiedRes.ok) return verifiedRes;

  const waveACompsSet = new Set<string>();
  const waveBCompsSet = new Set<string>();
  const slotEntries: WeeklyScheduleSlotEntry[] = bestGrid.map((meta, idx) => {
    const dayIndex = positions[idx]!.day_index;
    const wave: WaveId = dayIndex <= 2 ? "WAVE_A" : "WAVE_B";
    const targetSet = wave === "WAVE_A" ? waveACompsSet : waveBCompsSet;
    for (const cid of collectMealComponentIds(meta.meal)) targetSet.add(cid);
    return {
      day_index: dayIndex,
      meal: meta.meal,
      wave,
      timing_period: meta.meal.slot === "DESSERT" ? dessertTiming : "DAY",
      effective_assembly_min: normalizeZero(
        meta.meal.assembly_min + meta.playability.meal_own_time_delta_min,
      ),
      playability_status: meta.playability.status,
    };
  });

  const waCompIds = [...waveACompsSet].sort(compareAscii);
  const wbCompIds = [...waveBCompsSet].sort(compareAscii);

  const tlARes = buildBatchPrepTimeline({
    wave: "WAVE_A",
    component_ids: waCompIds,
    componentsById,
    equipment_catalog: input.equipment_catalog,
    owned_equipment_ids: input.profile.owned_equipment_ids,
  });
  if (!tlARes.ok) return tlARes;

  const tlBRes = buildBatchPrepTimeline({
    wave: "WAVE_B",
    component_ids: wbCompIds,
    componentsById,
    equipment_catalog: input.equipment_catalog,
    owned_equipment_ids: input.profile.owned_equipment_ids,
  });
  if (!tlBRes.ok) return tlBRes;

  return ok({
    seed,
    dessert_timing: dessertTiming,
    entries: slotEntries,
    waves: [
      {
        wave: "WAVE_A",
        prep_day_index: prepDays[0],
        served_day_indices: WAVE_A_DAY_INDICES,
        batch_component_ids: waCompIds,
      },
      {
        wave: "WAVE_B",
        prep_day_index: prepDays[1],
        served_day_indices: WAVE_B_DAY_INDICES,
        batch_component_ids: wbCompIds,
      },
    ],
    wave_timelines: {
      WAVE_A: tlARes.value,
      WAVE_B: tlBRes.value,
    },
    boredom_summary: verifiedRes.value.boredom_summary,
    economics_summary: verifiedRes.value.economics_summary,
    score_breakdown: verifiedRes.value.score_breakdown,
  });
}

/**
 * Ranks feasible replacements for `(target_day_index, target_slot)` by minimal full-week pooled
 * `marginal_grocery_delta` ascending (`waste_delta_g`, `boredom_delta`, `meal.id` tie-breakers).
 */
export function rankMealSwapCandidates(input: MealSwapInput): Result<readonly MealSwapCandidate[]> {
  if (
    !Number.isInteger(input.target_day_index) ||
    input.target_day_index < 0 ||
    input.target_day_index >= DAYS_IN_WEEK
  ) {
    return err("INVALID_DAY_INDEX", "target_day_index must be an integer in [0..6]", {
      dayIndex: input.target_day_index,
    });
  }
  const targetDay = normalizeZero(input.target_day_index);

  const weightsRes = resolveWeights(input.weights);
  if (!weightsRes.ok) return weightsRes;
  const weights = weightsRes.value;

  const prepDaysRes = validatePrepDays(input.profile.prep_days);
  if (!prepDaysRes.ok) return prepDaysRes;
  const prepDays = prepDaysRes.value;

  const weekdaysRes = resolveWeekdays(input.profile.weekday_day_indices);
  if (!weekdaysRes.ok) return weekdaysRes;
  const weekdaySet = weekdaysRes.value;

  const fxRates = input.fx_rates ?? DEFAULT_FX_RATES_TO_EGP;
  const profileValidRes = validateProfileAndFx(input.profile, fxRates);
  if (!profileValidRes.ok) return profileValidRes;

  const loadoutRes = deriveLoadout(input.profile.owned_equipment_ids, input.equipment_catalog);
  if (!loadoutRes.ok) return loadoutRes;
  const userCaps = new Set<Capability>(loadoutRes.value.capabilities);

  const applyTolerance = input.apply_tolerance ?? true;
  const alreadyHaveIds = input.already_have_ingredient_ids ?? [];
  const initHist = input.initial_history ?? [];

  const targetIdx = input.current_entries.findIndex(
    (e) => normalizeZero(e.day_index) === targetDay && e.meal.slot === input.target_slot,
  );
  if (targetIdx < 0) {
    return err(
      "SLOT_NOT_FOUND",
      `Schedule has no entry at day ${targetDay} slot "${input.target_slot}"`,
      { dayIndex: targetDay, slot: input.target_slot },
    );
  }

  const baseEvalRes = evaluateCompositeFull(
    input.current_entries,
    input.profile,
    input.componentsById,
    input.ingredientsById,
    initHist,
    alreadyHaveIds,
    applyTolerance,
    fxRates,
    weights,
  );
  if (!baseEvalRes.ok) return baseEvalRes;

  const origMeal = input.current_entries[targetIdx]!.meal;
  const baseTargetBoredom = baseEvalRes.value.boredom_summary.evaluations.find(
    (ev) => ev.day_index === targetDay && ev.slot === input.target_slot,
  )!;
  const baseEcon = baseEvalRes.value.economics_summary;

  const ranked: MealSwapCandidate[] = [];

  for (const cand of input.candidate_meals) {
    if (cand.slot !== input.target_slot || cand.id === origMeal.id) continue;
    const mealSpecRes = validateMealSpec(cand);
    if (!mealSpecRes.ok) return mealSpecRes;

    const accessRes = evaluateMealEffectiveAccess(cand, input.componentsById, userCaps);
    if (!accessRes.ok) return accessRes;

    for (const cid of collectMealComponentIds(cand)) {
      const compSpecRes = validateComponentSpec(input.componentsById.get(cid)!);
      if (!compSpecRes.ok) return compSpecRes;
    }

    const gateRes = validateDayMealGates(
      cand,
      targetDay,
      accessRes.value,
      input.componentsById,
      input.ingredientsById,
      userCaps,
      weekdaySet,
      prepDays,
      fxRates,
    );
    if (!gateRes.ok) return gateRes;
    if (!gateRes.value) continue;

    const swappedEntries = [...input.current_entries];
    swappedEntries[targetIdx] = { day_index: targetDay, meal: cand };

    const swEvalRes = evaluateCompositeFull(
      swappedEntries,
      input.profile,
      input.componentsById,
      input.ingredientsById,
      initHist,
      alreadyHaveIds,
      applyTolerance,
      fxRates,
      weights,
    );
    if (!swEvalRes.ok) return swEvalRes;

    if (
      swEvalRes.value.boredom_summary.blocked_count > 0 ||
      !swEvalRes.value.boredom_summary.all_dinners_under_half
    ) {
      continue;
    }

    const swTargetBoredom = swEvalRes.value.boredom_summary.evaluations.find(
      (ev) => ev.day_index === targetDay && ev.slot === input.target_slot,
    )!;
    const swEcon = swEvalRes.value.economics_summary;

    ranked.push({
      meal: cand,
      marginal_grocery_delta: normalizeZero(
        swEcon.grocery_purchase_cost - baseEcon.grocery_purchase_cost,
      ),
      consumed_cost_delta: normalizeZero(swEcon.total_consumed_cost - baseEcon.total_consumed_cost),
      waste_delta_g: normalizeZero(
        swEcon.package_waste_adjusted_g - baseEcon.package_waste_adjusted_g,
      ),
      boredom_delta: normalizeZero(swTargetBoredom.total_penalty - baseTargetBoredom.total_penalty),
      swapped_grocery_purchase_cost: swEcon.grocery_purchase_cost,
      all_perishables_overlap_ok: swEcon.all_perishables_overlap_ok,
      score_after_swap: swEvalRes.value.score_breakdown,
    });
  }

  ranked.sort((a, b) => {
    const mgdA = Math.round(a.marginal_grocery_delta * 1e9) / 1e9;
    const mgdB = Math.round(b.marginal_grocery_delta * 1e9) / 1e9;
    if (mgdA !== mgdB) return mgdA - mgdB;
    const wasteA = Math.round(a.waste_delta_g * 1e9) / 1e9;
    const wasteB = Math.round(b.waste_delta_g * 1e9) / 1e9;
    if (wasteA !== wasteB) return wasteA - wasteB;
    const boreA = Math.round(a.boredom_delta * 1e9) / 1e9;
    const boreB = Math.round(b.boredom_delta * 1e9) / 1e9;
    if (boreA !== boreB) return boreA - boreB;
    return compareAscii(a.meal.id, b.meal.id);
  });

  return ok(ranked);
}

function buildShiftPromptMessages(
  compId: string,
  action: LowBatteryAction,
  shiftedDayIndex: number,
  shiftedAgeDays: number,
  fridgeLifeDays: number,
): { readonly en: string; readonly ar: string } {
  if (action === "FREEZE_PROMPT") {
    return {
      en: `Freeze unused '${compId}' tonight: +24h shift reaches fridge limit (${fridgeLifeDays}d).`,
      ar: `جمّد '${compId}' الليلة: التأجيل ٢٤ ساعة يتجاوز صلاحية الثلاجة (${fridgeLifeDays} أيام).`,
    };
  }
  if (action === "EXPIRY_WARNING") {
    return {
      en: `Warning: '${compId}' expires on +24h shift (${fridgeLifeDays}d limit) and is not freezer-safe — use or discard tonight.`,
      ar: `تنبيه: '${compId}' تنتهي صلاحيته بالتأجيل ٢٤ ساعة (${fridgeLifeDays} أيام) ولا يصلح للتجميد — استخدمه الليلة.`,
    };
  }
  return {
    en: `Safe to shift '${compId}' +24h to Day ${shiftedDayIndex + 1} (${shiftedAgeDays}/${fridgeLifeDays}d fridge age).`,
    ar: `آمن لتأجيل '${compId}' ٢٤ ساعة إلى اليوم ${shiftedDayIndex + 1} (${shiftedAgeDays}/${fridgeLifeDays} أيام في الثلاجة).`,
  };
}

/**
 * Swaps `target_day_index` target slot (default `"DINNER"`) to the lowest-marginal-cost
 * `<= 5` min `no_chop_eligible` plate (else `is_flex` fallback) and emits `+24h` component
 * shift/freeze/expiry notices for displaced batch components.
 */
export function triggerLowBatteryShift(input: LowBatteryShiftInput): Result<LowBatteryShiftResult> {
  if (
    !Number.isInteger(input.target_day_index) ||
    input.target_day_index < 0 ||
    input.target_day_index >= DAYS_IN_WEEK
  ) {
    return err("INVALID_DAY_INDEX", "target_day_index must be an integer in [0..6]", {
      dayIndex: input.target_day_index,
    });
  }
  const targetDay = normalizeZero(input.target_day_index);

  const targetSlot: MealSlot = input.target_slot ?? "DINNER";
  const prepDaysRes = validatePrepDays(input.profile.prep_days);
  if (!prepDaysRes.ok) return prepDaysRes;
  const prepDays = prepDaysRes.value;

  const fxRates = input.fx_rates ?? DEFAULT_FX_RATES_TO_EGP;
  const profileValidRes = validateProfileAndFx(input.profile, fxRates);
  if (!profileValidRes.ok) return profileValidRes;

  const loadoutRes = deriveLoadout(input.profile.owned_equipment_ids, input.equipment_catalog);
  if (!loadoutRes.ok) return loadoutRes;
  const userCaps = new Set<Capability>(loadoutRes.value.capabilities);

  const targetIdx = input.current_entries.findIndex(
    (e) => normalizeZero(e.day_index) === targetDay && e.meal.slot === targetSlot,
  );
  if (targetIdx < 0) {
    return err("SLOT_NOT_FOUND", `Schedule has no entry at day ${targetDay} slot "${targetSlot}"`, {
      dayIndex: targetDay,
      slot: targetSlot,
    });
  }

  const applyTolerance = input.apply_tolerance ?? true;
  const alreadyHaveIds = input.already_have_ingredient_ids ?? [];

  const baseEconRes = evaluatePlanEconomics({
    entries: input.current_entries,
    profile: input.profile,
    componentsById: input.componentsById,
    ingredientsById: input.ingredientsById,
    already_have_ingredient_ids: alreadyHaveIds,
    apply_tolerance: applyTolerance,
    fx_rates: fxRates,
  });
  if (!baseEconRes.ok) return baseEconRes;

  const origMeal = input.current_entries[targetIdx]!.meal;

  interface RescueChoice {
    readonly meal: AssemblyMeal;
    readonly roundedMgd: number;
    readonly mgd: number;
    readonly updatedEntries: readonly ScheduledMealEntry[];
    readonly usedFlex: boolean;
  }

  const noChopChoices: RescueChoice[] = [];
  const flexChoices: RescueChoice[] = [];

  for (const cand of input.candidate_meals) {
    if (cand.slot !== targetSlot || cand.id === origMeal.id) continue;
    const mealSpecRes = validateMealSpec(cand);
    if (!mealSpecRes.ok) return mealSpecRes;

    const accessRes = evaluateMealEffectiveAccess(cand, input.componentsById, userCaps);
    if (!accessRes.ok) return accessRes;
    if (accessRes.value.status === "LOCKED") continue;

    const safeRes = isMealSafeOnDay(cand, targetDay, input.componentsById, prepDays);
    if (!safeRes.ok) return safeRes;
    if (!safeRes.value) continue;

    const effAsm = cand.assembly_min + accessRes.value.meal_own_time_delta_min;
    const qualifiesHomeNoChop =
      cand.no_chop_eligible &&
      effAsm <= LOW_BATTERY_ASSEMBLY_MAX_MIN + EPS &&
      cand.dish_count <= WEEKDAY_DISH_COUNT_MAX &&
      cand.is_flex !== true;
    const qualifiesFlex = cand.is_flex === true;
    if (!qualifiesHomeNoChop && !qualifiesFlex) continue;

    const swappedEntries = [...input.current_entries];
    swappedEntries[targetIdx] = { day_index: targetDay, meal: cand };

    const swEconRes = evaluatePlanEconomics({
      entries: swappedEntries,
      profile: input.profile,
      componentsById: input.componentsById,
      ingredientsById: input.ingredientsById,
      already_have_ingredient_ids: alreadyHaveIds,
      apply_tolerance: applyTolerance,
      fx_rates: fxRates,
    });
    if (!swEconRes.ok) return swEconRes;

    const mgd = normalizeZero(
      swEconRes.value.grocery_purchase_cost - baseEconRes.value.grocery_purchase_cost,
    );
    const choice: RescueChoice = {
      meal: cand,
      roundedMgd: Math.round(mgd * 1e9) / 1e9,
      mgd,
      updatedEntries: swappedEntries,
      usedFlex: qualifiesFlex && !qualifiesHomeNoChop,
    };
    if (qualifiesHomeNoChop) {
      noChopChoices.push(choice);
    } else {
      flexChoices.push(choice);
    }
  }

  const pool = noChopChoices.length > 0 ? noChopChoices : flexChoices;
  if (pool.length === 0) {
    return err(
      "INFEASIBLE_SCHEDULE",
      `No playable Low-Battery rescue meal available for day ${targetDay} slot "${targetSlot}"`,
      { dayIndex: targetDay, slot: targetSlot },
    );
  }

  pool.sort((a, b) =>
    a.roundedMgd !== b.roundedMgd
      ? a.roundedMgd - b.roundedMgd
      : compareAscii(a.meal.id, b.meal.id),
  );
  const picked = pool[0]!;

  const prepDay = targetDay <= 2 ? prepDays[0] : prepDays[1];
  const shiftedDay = targetDay + 1;
  const replacementCompIds = new Set(collectMealComponentIds(picked.meal));
  const displacedCompIds = collectMealComponentIds(origMeal)
    .filter((cid) => !replacementCompIds.has(cid))
    .sort(compareAscii);

  const shiftedComponents: ComponentShiftNotice[] = [];
  for (const cid of displacedCompIds) {
    const comp = input.componentsById.get(cid);
    if (comp === undefined) {
      return err("UNKNOWN_COMPONENT_ID", `Unknown batch component "${cid}"`, {
        component_id: cid,
      });
    }
    const compSpecRes = validateComponentSpec(comp);
    if (!compSpecRes.ok) return compSpecRes;

    const shiftedAge = shiftedDay - prepDay;
    const expires = shiftedAge >= comp.fridge_life_days;
    const action: LowBatteryAction = expires
      ? comp.freezer_safe
        ? "FREEZE_PROMPT"
        : "EXPIRY_WARNING"
      : "SHIFT_SAFE_24H";
    const prompts = buildShiftPromptMessages(
      cid,
      action,
      shiftedDay,
      shiftedAge,
      comp.fridge_life_days,
    );

    shiftedComponents.push({
      component_id: cid,
      original_day_index: targetDay,
      shifted_day_index: shiftedDay,
      prep_day_index: prepDay,
      fridge_life_days: normalizeZero(comp.fridge_life_days),
      shifted_age_days: shiftedAge,
      expires_on_shift: expires,
      crosses_week_boundary: shiftedDay >= DAYS_IN_WEEK,
      freezer_safe: comp.freezer_safe,
      action,
      prompt_message: prompts.en,
      prompt_message_ar: prompts.ar,
    });
  }

  return ok({
    target_day_index: targetDay,
    target_slot: targetSlot,
    original_meal: origMeal,
    replacement_meal: picked.meal,
    used_flex_fallback: picked.usedFlex,
    updated_entries: picked.updatedEntries,
    marginal_grocery_delta: picked.mgd,
    shifted_components: shiftedComponents,
  });
}
