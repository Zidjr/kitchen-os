import {
  AISLE_ORDER,
  buildBatchPrepTimeline,
  createMulberry32,
  DEFAULT_SOLVER_WEIGHTS,
  DEFAULT_WAVE_A_PREP_DAY,
  DEFAULT_WAVE_B_PREP_DAY,
  deriveLoadout,
  err,
  evaluateMealPlayability,
  evaluatePlanEconomics,
  generateWeeklyPlan,
  isMealSafeOnDay,
  ok,
  rankMealSwapCandidates,
  simulateScheduleBoredom,
  WAVE_A_DAY_INDICES,
  WAVE_B_DAY_INDICES,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
  type CompositeScoreBreakdown,
  type CurrencyCode,
  type Ingredient,
  type MealSlot,
  type MealSwapCandidate,
  type PlanEconomicsSummary,
  type PlayabilityEvaluation,
  type PlayabilityStatus,
  type Result,
  type SavedWeeklyPlanRecord,
  type ScheduledMealEntry,
  type ShoppingAisle,
  type ShoppingListItem,
  type UserProfile,
  type WaveId,
  type WeeklyPlanResult,
  type WeeklyScheduleSlotEntry,
} from "food-core";
import { linkWeeklyPlanToCatalogMeals, toIsoWeekKey, type StoragePort } from "storage-local";
import type { WorkspaceSnapshotData } from "../storage/workspaceStorage.js";
import { auditActivePlan, type ActiveScheduleAudit } from "./gearLockerModel.js";

const EPS = 1e-9;

export interface WeeklyTelemetrySummary {
  readonly weeklyGroceryCost: number;
  readonly weeklyBudgetCap: number;
  readonly budgetDelta: number;
  readonly withinBudget: boolean;
  readonly avgDailyProteinG: number;
  readonly packageWasteAdjustedG: number;
  readonly wasteAvoidedG: number;
  readonly activePrepWallClockMin: number;
  readonly allPerishablesOverlapOk: boolean;
  readonly flaggedSingleUsePerishableIds: readonly string[];
  readonly currency: CurrencyCode;
}

export interface AisleChecklistGroup {
  readonly aisle: ShoppingAisle;
  readonly items: readonly ShoppingListItem[];
}

export interface WeeklyPlannerViewModel {
  readonly planRecord: SavedWeeklyPlanRecord;
  readonly effectivePlan: WeeklyPlanResult;
  readonly lockedSlotKeys: ReadonlySet<string>;
  readonly checkedIngredientIds: ReadonlySet<string>;
  readonly priceOverridesEgp: Readonly<Record<string, number>>;
  readonly telemetry: WeeklyTelemetrySummary;
  readonly aisleGroups: readonly AisleChecklistGroup[];
  readonly totalShoppingItems: number;
  readonly checkedShoppingItemsCount: number;
  readonly audit: ActiveScheduleAudit;
}

export interface SwapCandidateOption {
  readonly candidate: MealSwapCandidate;
  readonly playabilityStatus: PlayabilityStatus;
  readonly effectiveAssemblyMin: number;
  readonly proteinG: number;
  readonly fatG: number;
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function normalizeZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

export function makeSlotLockKey(dayIndex: number, slot: MealSlot): string {
  return `${dayIndex}:${slot}`;
}

/**
 * Parses and validates user-submitted local EGP per-kg price input before touching storage.
 */
export function validateLocalEgpPrice(rawValue: string): Result<number> {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return err("INVALID_PRICE", "Price per kg must be a non-negative number.");
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return err("INVALID_PRICE", "Price per kg must be a finite number >= 0.");
  }
  return ok(normalizeZero(parsed));
}

/**
 * Applies saved local EGP/kg price overrides on top of workspace catalog ingredients.
 */
export function applyIngredientPriceOverrides(
  ingredients: readonly Ingredient[],
  priceOverrides?: Readonly<Record<string, number>>,
): readonly Ingredient[] {
  if (!priceOverrides) {
    return ingredients;
  }
  return ingredients.map((ing) => {
    const override = priceOverrides[ing.id];
    if (override === undefined || !Number.isFinite(override) || override < 0) {
      return ing;
    }
    return {
      ...ing,
      region_price_per_kg: normalizeZero(override),
      currency: "EGP",
    };
  });
}

function collectMealComponentIds(meal: AssemblyMeal): readonly string[] {
  return meal.sauce_id ? [...meal.component_ids, meal.sauce_id] : [...meal.component_ids];
}

function resolveMealOwnTimeDeltaMin(meal: AssemblyMeal, userCaps: ReadonlySet<Capability>): number {
  let delta = 0;
  for (const cap of meal.required_caps ?? []) {
    if (userCaps.has(cap)) continue;
    const workaround = (meal.workarounds ?? []).find(
      (w) => w.replaces_cap === cap && w.alt_caps.every((alt) => userCaps.has(alt)),
    );
    if (workaround) {
      delta += workaround.time_delta_min;
    }
  }
  return normalizeZero(delta);
}

function buildMealEvaluationsMap(snapshot: WorkspaceSnapshotData): {
  readonly mealEvaluations: ReadonlyMap<string, PlayabilityEvaluation>;
  readonly componentsById: ReadonlyMap<string, BatchComponent>;
} {
  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const loadoutRes = deriveLoadout(snapshot.profile.owned_equipment_ids, snapshot.equipment);
  const userCaps = new Set<Capability>(loadoutRes.ok ? loadoutRes.value.capabilities : []);
  const mealEvaluations = new Map<string, PlayabilityEvaluation>();

  for (const meal of snapshot.meals) {
    const res = evaluateMealPlayability(meal, componentsById, userCaps);
    if (res.ok) {
      mealEvaluations.set(meal.id, res.value);
    }
  }
  return { mealEvaluations, componentsById };
}

function computeCompositeScoreBreakdown(
  econ: PlanEconomicsSummary,
  boredomPenalties: readonly number[],
  blockedCount: number,
  allDinnersUnderHalf: boolean,
  profile: UserProfile,
): CompositeScoreBreakdown {
  let totalRawGrams = 0;
  for (const item of econ.shopping_list) {
    totalRawGrams += item.total_raw_grams;
  }

  let proteinDeficitG = 0;
  let fatExcessG = 0;
  for (const day of econ.daily_summaries) {
    proteinDeficitG += day.protein_deficit_g;
    fatExcessG += day.fat_excess_g;
  }

  const budgetDenom = Math.max(1, econ.weekly_budget_cap);
  const costRatio =
    econ.grocery_purchase_cost / budgetDenom +
    (econ.within_budget
      ? 0
      : (2 * (econ.grocery_purchase_cost - econ.weekly_budget_cap)) / budgetDenom);
  const wasteRatio =
    econ.package_waste_adjusted_g / Math.max(1, totalRawGrams) +
    0.15 * econ.flagged_single_use_perishable_ids.length;

  const nEvals = Math.max(1, boredomPenalties.length);
  let bSum = 0;
  for (const val of boredomPenalties) {
    if (val > 0) bSum += val;
  }
  const boredomScore = bSum / nEvals;
  const numDays = Math.max(1, econ.daily_summaries.length);
  const macroDevRatio =
    proteinDeficitG / Math.max(1, numDays * profile.daily_protein_floor_g) +
    fatExcessG / Math.max(1, numDays * Math.max(1, profile.daily_fat_cap_g));

  const weights = DEFAULT_SOLVER_WEIGHTS;
  const compositeScore =
    weights.cost * costRatio +
    weights.waste * wasteRatio +
    weights.boredom * boredomScore +
    weights.macro * macroDevRatio;

  return {
    cost_ratio: normalizeZero(costRatio),
    waste_ratio: normalizeZero(wasteRatio),
    boredom_score: normalizeZero(boredomScore),
    macro_deviation_ratio: normalizeZero(macroDevRatio),
    composite_score: normalizeZero(compositeScore),
    hard_violations: blockedCount + (allDinnersUnderHalf ? 0 : 1),
  };
}

export interface RebuildPlanInput {
  readonly entries: readonly ScheduledMealEntry[];
  readonly snapshot: WorkspaceSnapshotData;
  readonly seed: number;
  readonly checkedIngredientIds: readonly string[];
  readonly priceOverridesEgp?: Readonly<Record<string, number>>;
  readonly enforceHardConstraints?: boolean;
}

/**
 * Deterministically reconstructs a complete WeeklyPlanResult (timelines, boredom, and pooled economics)
 * from scheduled meal entries, keeping the active plan free of LOCKED recipes and shelf-life issues.
 */
export function rebuildWeeklyPlanResult(input: RebuildPlanInput): Result<WeeklyPlanResult> {
  const { entries, snapshot, seed, checkedIngredientIds, priceOverridesEgp } = input;
  const enforceHardConstraints = input.enforceHardConstraints ?? true;

  const loadoutRes = deriveLoadout(snapshot.profile.owned_equipment_ids, snapshot.equipment);
  if (!loadoutRes.ok) {
    return loadoutRes;
  }
  const userCaps = new Set<Capability>(loadoutRes.value.capabilities);
  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const overriddenIngredients = applyIngredientPriceOverrides(
    snapshot.ingredients,
    priceOverridesEgp,
  );
  const ingredientsById = new Map(overriddenIngredients.map((i) => [i.id, i]));
  const dessertTiming = snapshot.profile.dessert_timing ?? "EVENING";
  const prepDays = snapshot.profile.prep_days ?? [DEFAULT_WAVE_A_PREP_DAY, DEFAULT_WAVE_B_PREP_DAY];
  const prepDayA = prepDays[0] ?? DEFAULT_WAVE_A_PREP_DAY;
  const prepDayB = prepDays[1] ?? DEFAULT_WAVE_B_PREP_DAY;
  const slotRank: Readonly<Record<MealSlot, number>> = {
    BREAKFAST: 0,
    LUNCH: 1,
    DINNER: 2,
    DESSERT: 3,
  };

  const sortedEntries = [...entries].sort(
    (a, b) => a.day_index - b.day_index || slotRank[a.meal.slot] - slotRank[b.meal.slot],
  );

  const waveAComps = new Set<string>();
  const waveBComps = new Set<string>();
  const slotEntries: WeeklyScheduleSlotEntry[] = [];

  for (const entry of sortedEntries) {
    const playRes = evaluateMealPlayability(entry.meal, componentsById, userCaps);
    if (!playRes.ok) return playRes;
    if (enforceHardConstraints && playRes.value.status === "LOCKED") {
      return err(
        "INFEASIBLE_SCHEDULE",
        `Scheduled meal "${entry.meal.id}" is LOCKED for current hardware.`,
        { mealId: entry.meal.id, dayIndex: entry.day_index },
      );
    }
    if (enforceHardConstraints) {
      const safeRes = isMealSafeOnDay(entry.meal, entry.day_index, componentsById, prepDays);
      if (!safeRes.ok) return safeRes;
      if (!safeRes.value) {
        return err(
          "INFEASIBLE_SCHEDULE",
          `Scheduled meal "${entry.meal.id}" exceeds shelf life on day ${entry.day_index + 1}.`,
          { mealId: entry.meal.id, dayIndex: entry.day_index },
        );
      }
    }

    const wave: WaveId = entry.day_index <= 2 ? "WAVE_A" : "WAVE_B";
    const targetSet = wave === "WAVE_A" ? waveAComps : waveBComps;
    for (const cid of collectMealComponentIds(entry.meal)) {
      targetSet.add(cid);
    }

    slotEntries.push({
      day_index: entry.day_index,
      meal: entry.meal,
      wave,
      timing_period: entry.meal.slot === "DESSERT" ? dessertTiming : "DAY",
      effective_assembly_min: normalizeZero(
        entry.meal.assembly_min + resolveMealOwnTimeDeltaMin(entry.meal, userCaps),
      ),
      playability_status: playRes.value.status,
    });
  }

  const boredomRes = simulateScheduleBoredom(sortedEntries, snapshot.mealHistory, componentsById);
  if (!boredomRes.ok) return boredomRes;

  if (
    enforceHardConstraints &&
    (boredomRes.value.blocked_count > 0 || !boredomRes.value.all_dinners_under_half)
  ) {
    return err(
      "INFEASIBLE_SCHEDULE",
      "Schedule violates repeat cooldown or consecutive flavor limits.",
      { blockedCount: boredomRes.value.blocked_count },
    );
  }

  const econRes = evaluatePlanEconomics({
    entries: sortedEntries,
    profile: snapshot.profile,
    componentsById,
    ingredientsById,
    already_have_ingredient_ids: checkedIngredientIds,
    apply_tolerance: true,
  });
  if (!econRes.ok) return econRes;

  const waCompIds = [...waveAComps].sort(compareAscii);
  const wbCompIds = [...waveBComps].sort(compareAscii);

  const tlARes = buildBatchPrepTimeline({
    wave: "WAVE_A",
    component_ids: waCompIds,
    componentsById,
    equipment_catalog: snapshot.equipment,
    owned_equipment_ids: snapshot.profile.owned_equipment_ids,
  });
  if (!tlARes.ok) return tlARes;

  const tlBRes = buildBatchPrepTimeline({
    wave: "WAVE_B",
    component_ids: wbCompIds,
    componentsById,
    equipment_catalog: snapshot.equipment,
    owned_equipment_ids: snapshot.profile.owned_equipment_ids,
  });
  if (!tlBRes.ok) return tlBRes;

  const scoreBreakdown = computeCompositeScoreBreakdown(
    econRes.value,
    boredomRes.value.evaluations.map((ev) => ev.total_penalty),
    boredomRes.value.blocked_count,
    boredomRes.value.all_dinners_under_half,
    snapshot.profile,
  );

  return ok({
    seed,
    dessert_timing: dessertTiming,
    entries: slotEntries,
    waves: [
      {
        wave: "WAVE_A",
        prep_day_index: prepDayA,
        served_day_indices: WAVE_A_DAY_INDICES,
        batch_component_ids: waCompIds,
      },
      {
        wave: "WAVE_B",
        prep_day_index: prepDayB,
        served_day_indices: WAVE_B_DAY_INDICES,
        batch_component_ids: wbCompIds,
      },
    ],
    wave_timelines: {
      WAVE_A: tlARes.value,
      WAVE_B: tlBRes.value,
    },
    boredom_summary: boredomRes.value,
    economics_summary: econRes.value,
    score_breakdown: scoreBreakdown,
  });
}

function buildSavedPlanRecord(
  baseRecord: Pick<SavedWeeklyPlanRecord, "id" | "week_key"> &
    Partial<
      Pick<SavedWeeklyPlanRecord, "locked_slots" | "checked_ingredient_ids" | "price_overrides_egp">
    >,
  plan: WeeklyPlanResult,
  nowIso?: string,
): SavedWeeklyPlanRecord {
  const lockedSlots = baseRecord.locked_slots
    ? [...new Set(baseRecord.locked_slots)].sort(compareAscii)
    : undefined;
  const checkedIds = baseRecord.checked_ingredient_ids
    ? [...new Set(baseRecord.checked_ingredient_ids)].sort(compareAscii)
    : undefined;
  const overrides = baseRecord.price_overrides_egp;

  return {
    id: baseRecord.id,
    week_key: baseRecord.week_key,
    saved_at_iso: nowIso ?? new Date().toISOString(),
    plan,
    ...(lockedSlots && lockedSlots.length > 0 ? { locked_slots: lockedSlots } : {}),
    ...(checkedIds && checkedIds.length > 0 ? { checked_ingredient_ids: checkedIds } : {}),
    ...(overrides && Object.keys(overrides).length > 0 ? { price_overrides_egp: overrides } : {}),
  };
}

/**
 * Projects pure telemetry, aisle-grouped grocery checklist rows, and equipment audit from an active plan.
 */
export function buildWeeklyPlannerViewModel(
  snapshot: WorkspaceSnapshotData,
  planRecord: SavedWeeklyPlanRecord,
): Result<WeeklyPlannerViewModel> {
  const mealsById = new Map(snapshot.meals.map((m) => [m.id, m]));
  const linkedPlanRecord = linkWeeklyPlanToCatalogMeals(planRecord, mealsById).record;
  const { mealEvaluations, componentsById } = buildMealEvaluationsMap(snapshot);
  const audit = auditActivePlan(linkedPlanRecord, mealEvaluations);

  const checkedList = linkedPlanRecord.checked_ingredient_ids ?? [];
  const checkedSet = new Set(checkedList);
  const priceOverrides = linkedPlanRecord.price_overrides_egp ?? {};
  const overriddenIngredients = applyIngredientPriceOverrides(snapshot.ingredients, priceOverrides);
  const ingredientsById = new Map(overriddenIngredients.map((i) => [i.id, i]));

  const econRes = evaluatePlanEconomics({
    entries: linkedPlanRecord.plan.entries.map((e) => ({ day_index: e.day_index, meal: e.meal })),
    profile: snapshot.profile,
    componentsById,
    ingredientsById,
    already_have_ingredient_ids: checkedList,
    apply_tolerance: true,
  });
  if (!econRes.ok) {
    return econRes;
  }

  const effectiveEcon = econRes.value;
  const effectivePlan: WeeklyPlanResult = {
    ...linkedPlanRecord.plan,
    economics_summary: effectiveEcon,
  };

  const dayCount = Math.max(1, effectiveEcon.daily_summaries.length);
  const activePrepWallClockMin =
    effectivePlan.wave_timelines.WAVE_A.total_wall_clock_min +
    effectivePlan.wave_timelines.WAVE_B.total_wall_clock_min;

  const byAisle = new Map<ShoppingAisle, ShoppingListItem[]>();
  for (const aisle of AISLE_ORDER) {
    byAisle.set(aisle, []);
  }
  for (const item of effectiveEcon.shopping_list) {
    const list = byAisle.get(item.aisle) ?? [];
    list.push(item);
    byAisle.set(item.aisle, list);
  }

  const aisleGroups: AisleChecklistGroup[] = [];
  for (const aisle of AISLE_ORDER) {
    const items = byAisle.get(aisle) ?? [];
    if (items.length > 0) {
      aisleGroups.push({ aisle, items });
    }
  }

  const checkedShoppingItemsCount = effectiveEcon.shopping_list.filter(
    (item) => item.already_have || checkedSet.has(item.ingredient_id),
  ).length;

  return ok({
    planRecord: linkedPlanRecord,
    effectivePlan,
    lockedSlotKeys: new Set(linkedPlanRecord.locked_slots ?? []),
    checkedIngredientIds: checkedSet,
    priceOverridesEgp: priceOverrides,
    telemetry: {
      weeklyGroceryCost: effectiveEcon.grocery_purchase_cost,
      weeklyBudgetCap: effectiveEcon.weekly_budget_cap,
      budgetDelta: effectiveEcon.budget_delta,
      withinBudget: effectiveEcon.within_budget,
      avgDailyProteinG: normalizeZero(effectiveEcon.total_protein_g / dayCount),
      packageWasteAdjustedG: effectiveEcon.package_waste_adjusted_g,
      wasteAvoidedG: effectiveEcon.waste_avoided_g,
      activePrepWallClockMin: normalizeZero(activePrepWallClockMin),
      allPerishablesOverlapOk: effectiveEcon.all_perishables_overlap_ok,
      flaggedSingleUsePerishableIds: effectiveEcon.flagged_single_use_perishable_ids,
      currency: effectiveEcon.currency,
    },
    aisleGroups,
    totalShoppingItems: effectiveEcon.shopping_list.length,
    checkedShoppingItemsCount,
    audit,
  });
}

function resolveCurrentWeekKey(nowIso?: string): string {
  const iso = nowIso ?? new Date().toISOString();
  const weekRes = toIsoWeekKey(iso);
  return weekRes.ok ? weekRes.value : "2026-W48";
}

/**
 * Ensures an active 7-day plan exists cleanly on initial visit without overwriting an existing saved plan.
 */
export async function ensureInitialWeeklyPlan(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly nowIso?: string;
}): Promise<Result<SavedWeeklyPlanRecord>> {
  const currentRes = await input.port.getActivePlan("active");
  if (!currentRes.ok) {
    return currentRes;
  }
  if (currentRes.value !== null) {
    return ok(currentRes.value);
  }

  const planRes = generateWeeklyPlan({
    components: input.snapshot.components,
    meals: input.snapshot.meals,
    ingredients: input.snapshot.ingredients,
    equipment_catalog: input.snapshot.equipment,
    profile: input.snapshot.profile,
    seed: 42,
    initial_history: input.snapshot.mealHistory,
  });
  if (!planRes.ok) {
    return planRes;
  }

  const initialRecord = buildSavedPlanRecord(
    {
      id: "active",
      week_key: resolveCurrentWeekKey(input.nowIso),
    },
    planRes.value,
    input.nowIso,
  );
  return input.port.saveWeeklyPlan(initialRecord);
}

/**
 * Regenerates a compliant 0%-LOCKED schedule using current equipment loadout while keeping valid preferences.
 */
export async function rebuildSafeSchedulePlan(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly nowIso?: string;
}): Promise<Result<SavedWeeklyPlanRecord>> {
  const checkedIds = input.activePlan.checked_ingredient_ids ?? [];
  const priceOverrides = input.activePlan.price_overrides_egp;
  const overriddenIngredients = applyIngredientPriceOverrides(
    input.snapshot.ingredients,
    priceOverrides,
  );

  const planRes = generateWeeklyPlan({
    components: input.snapshot.components,
    meals: input.snapshot.meals,
    ingredients: overriddenIngredients,
    equipment_catalog: input.snapshot.equipment,
    profile: input.snapshot.profile,
    seed: input.activePlan.plan.seed,
    initial_history: input.snapshot.mealHistory,
    already_have_ingredient_ids: checkedIds,
  });
  if (!planRes.ok) {
    return planRes;
  }

  const nextRecord = buildSavedPlanRecord(
    {
      id: input.activePlan.id,
      week_key: input.activePlan.week_key,
      checked_ingredient_ids: checkedIds,
      price_overrides_egp: priceOverrides,
    },
    planRes.value,
    input.nowIso,
  );
  return input.port.saveWeeklyPlan(nextRecord);
}

/**
 * Toggles lock pinning on `(dayIndex, slot)` and persists to StoragePort.
 */
export async function toggleSlotLock(input: {
  readonly port: StoragePort;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly dayIndex: number;
  readonly slot: MealSlot;
  readonly nowIso?: string;
}): Promise<Result<SavedWeeklyPlanRecord>> {
  const key = makeSlotLockKey(input.dayIndex, input.slot);
  const nextSet = new Set(input.activePlan.locked_slots ?? []);
  if (nextSet.has(key)) {
    nextSet.delete(key);
  } else {
    nextSet.add(key);
  }

  const nextRecord = buildSavedPlanRecord(
    {
      id: input.activePlan.id,
      week_key: input.activePlan.week_key,
      locked_slots: [...nextSet],
      checked_ingredient_ids: input.activePlan.checked_ingredient_ids,
      price_overrides_egp: input.activePlan.price_overrides_egp,
    },
    input.activePlan.plan,
    input.nowIso,
  );
  return input.port.saveWeeklyPlan(nextRecord);
}

/**
 * Clears all slot locks on the active weekly plan.
 */
export async function clearAllSlotLocks(input: {
  readonly port: StoragePort;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly nowIso?: string;
}): Promise<Result<SavedWeeklyPlanRecord>> {
  const nextRecord = buildSavedPlanRecord(
    {
      id: input.activePlan.id,
      week_key: input.activePlan.week_key,
      locked_slots: [],
      checked_ingredient_ids: input.activePlan.checked_ingredient_ids,
      price_overrides_egp: input.activePlan.price_overrides_egp,
    },
    input.activePlan.plan,
    input.nowIso,
  );
  return input.port.saveWeeklyPlan(nextRecord);
}

function entriesSignature(entries: readonly ScheduledMealEntry[]): string {
  return entries.map((e) => `${e.day_index}:${e.meal.slot}:${e.meal.id}`).join("|");
}

function shuffleWithLockedFallback(input: {
  readonly snapshot: WorkspaceSnapshotData;
  readonly baseEntries: readonly ScheduledMealEntry[];
  readonly lockedSet: ReadonlySet<string>;
  readonly candidateSeed: number;
  readonly checkedIds: readonly string[];
  readonly overriddenIngredients: readonly Ingredient[];
}): Result<WeeklyPlanResult> {
  const { snapshot, baseEntries, lockedSet, candidateSeed, checkedIds, overriddenIngredients } =
    input;
  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const ingredientsById = new Map(overriddenIngredients.map((i) => [i.id, i]));
  const rng = createMulberry32(candidateSeed);

  const unlockedIndices = baseEntries
    .map((entry, idx) => ({ entry, idx }))
    .filter((item) => !lockedSet.has(makeSlotLockKey(item.entry.day_index, item.entry.meal.slot)))
    .map((item) => item.idx);

  for (let i = unlockedIndices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = unlockedIndices[i]!;
    unlockedIndices[i] = unlockedIndices[j]!;
    unlockedIndices[j] = tmp;
  }

  // Try generating a fresh seed grid and preserving locked entries with repair
  const freshRes = generateWeeklyPlan({
    components: snapshot.components,
    meals: snapshot.meals,
    ingredients: overriddenIngredients,
    equipment_catalog: snapshot.equipment,
    profile: snapshot.profile,
    seed: candidateSeed,
    initial_history: snapshot.mealHistory,
    already_have_ingredient_ids: checkedIds,
  });

  if (freshRes.ok) {
    const hybrid: ScheduledMealEntry[] = freshRes.value.entries.map((entry) => ({
      day_index: entry.day_index,
      meal: entry.meal,
    }));
    const lockedByKey = new Map<string, AssemblyMeal>();
    for (const baseEntry of baseEntries) {
      const k = makeSlotLockKey(baseEntry.day_index, baseEntry.meal.slot);
      if (lockedSet.has(k)) {
        lockedByKey.set(k, baseEntry.meal);
      }
    }
    for (let i = 0; i < hybrid.length; i += 1) {
      const entry = hybrid[i]!;
      const k = makeSlotLockKey(entry.day_index, entry.meal.slot);
      const pinned = lockedByKey.get(k);
      if (pinned) {
        hybrid[i] = { day_index: entry.day_index, meal: pinned };
      }
    }

    // Two coordinate-descent repair/cost passes over unlocked slots
    for (let round = 0; round < 2; round += 1) {
      for (const idx of unlockedIndices) {
        const cur = hybrid[idx];
        if (!cur) continue;
        const swapRes = rankMealSwapCandidates({
          current_entries: hybrid,
          target_day_index: cur.day_index,
          target_slot: cur.meal.slot,
          candidate_meals: snapshot.meals,
          componentsById,
          ingredientsById,
          equipment_catalog: snapshot.equipment,
          profile: snapshot.profile,
          initial_history: snapshot.mealHistory,
          already_have_ingredient_ids: checkedIds,
        });
        if (swapRes.ok && swapRes.value.length > 0) {
          const sorted = [...swapRes.value].sort(
            (a, b) => a.score_after_swap.composite_score - b.score_after_swap.composite_score,
          );
          const best = sorted[0]!;
          if (best.marginal_grocery_delta <= EPS || round === 0) {
            hybrid[idx] = { day_index: cur.day_index, meal: best.meal };
          }
        }
      }
    }

    const rebuiltHybrid = rebuildWeeklyPlanResult({
      entries: hybrid,
      snapshot,
      seed: candidateSeed,
      checkedIngredientIds: checkedIds,
      enforceHardConstraints: true,
    });
    if (rebuiltHybrid.ok) {
      return rebuiltHybrid;
    }
  }

  // Fallback directly from the already-valid current schedule using legal incremental swaps
  const working: ScheduledMealEntry[] = baseEntries.map((entry) => ({
    day_index: entry.day_index,
    meal: entry.meal,
  }));

  for (let passIdx = 0; passIdx < unlockedIndices.length; passIdx += 1) {
    const idx = unlockedIndices[passIdx]!;
    const cur = working[idx]!;
    const swapRes = rankMealSwapCandidates({
      current_entries: working,
      target_day_index: cur.day_index,
      target_slot: cur.meal.slot,
      candidate_meals: snapshot.meals,
      componentsById,
      ingredientsById,
      equipment_catalog: snapshot.equipment,
      profile: snapshot.profile,
      initial_history: snapshot.mealHistory,
      already_have_ingredient_ids: checkedIds,
    });
    if (swapRes.ok && swapRes.value.length > 0) {
      const affordable = swapRes.value.filter(
        (c) => c.swapped_grocery_purchase_cost <= snapshot.profile.weekly_budget_cap + EPS,
      );
      const pool = affordable.length > 0 ? affordable : swapRes.value;
      const pickIdx = passIdx < 4 ? Math.floor(rng() * Math.min(2, pool.length)) : 0;
      const picked = pool[pickIdx];
      if (picked) {
        working[idx] = { day_index: cur.day_index, meal: picked.meal };
      }
    }
  }

  return rebuildWeeklyPlanResult({
    entries: working,
    snapshot,
    seed: candidateSeed,
    checkedIngredientIds: checkedIds,
    enforceHardConstraints: true,
  });
}

/**
 * Deterministically shuffles unlocked meal slots using marginal-grocery-delta / composite swaps
 * while preserving every locked slot, checked grocery item, and local EGP price override.
 */
export async function shuffleUnlockedSchedule(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly nowIso?: string;
}): Promise<Result<SavedWeeklyPlanRecord>> {
  const lockedSlots = input.activePlan.locked_slots ?? [];
  const lockedSet = new Set(lockedSlots);
  const checkedIds = input.activePlan.checked_ingredient_ids ?? [];
  const priceOverrides = input.activePlan.price_overrides_egp;
  const overriddenIngredients = applyIngredientPriceOverrides(
    input.snapshot.ingredients,
    priceOverrides,
  );
  const snapshotWithOverrides: WorkspaceSnapshotData = {
    ...input.snapshot,
    ingredients: overriddenIngredients,
  };

  const baseEntries: ScheduledMealEntry[] = input.activePlan.plan.entries.map((entry) => ({
    day_index: entry.day_index,
    meal: entry.meal,
  }));
  const baseSig = entriesSignature(baseEntries);

  let nextPlan: WeeklyPlanResult | null = null;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const candidateSeed = input.activePlan.plan.seed + attempt;
    if (lockedSet.size === 0) {
      const genRes = generateWeeklyPlan({
        components: snapshotWithOverrides.components,
        meals: snapshotWithOverrides.meals,
        ingredients: overriddenIngredients,
        equipment_catalog: snapshotWithOverrides.equipment,
        profile: snapshotWithOverrides.profile,
        seed: candidateSeed,
        initial_history: snapshotWithOverrides.mealHistory,
        already_have_ingredient_ids: checkedIds,
      });
      if (!genRes.ok) {
        return genRes;
      }
      nextPlan = genRes.value;
      if (entriesSignature(nextPlan.entries) !== baseSig) {
        break;
      }
    } else if (lockedSet.size >= baseEntries.length) {
      return ok(input.activePlan);
    } else {
      const lockedRes = shuffleWithLockedFallback({
        snapshot: snapshotWithOverrides,
        baseEntries,
        lockedSet,
        candidateSeed,
        checkedIds,
        overriddenIngredients,
      });
      if (!lockedRes.ok) {
        return lockedRes;
      }
      nextPlan = lockedRes.value;
      if (entriesSignature(nextPlan.entries) !== baseSig) {
        break;
      }
    }
  }

  if (nextPlan === null) {
    return err("INFEASIBLE_SCHEDULE", "Unable to produce a shuffled weekly plan.");
  }

  const nextRecord = buildSavedPlanRecord(
    {
      id: input.activePlan.id,
      week_key: input.activePlan.week_key,
      locked_slots: lockedSlots,
      checked_ingredient_ids: checkedIds,
      price_overrides_egp: priceOverrides,
    },
    nextPlan,
    input.nowIso,
  );
  return input.port.saveWeeklyPlan(nextRecord);
}

/**
 * Evaluates feasible slot swap candidates ranked by ascending minimal marginal_grocery_delta.
 */
export function getRankedMealSwapsForSlot(input: {
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly dayIndex: number;
  readonly slot: MealSlot;
}): Result<readonly SwapCandidateOption[]> {
  const { snapshot, activePlan, dayIndex, slot } = input;
  const overriddenIngredients = applyIngredientPriceOverrides(
    snapshot.ingredients,
    activePlan.price_overrides_egp,
  );
  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const ingredientsById = new Map(overriddenIngredients.map((i) => [i.id, i]));
  const currentEntries: ScheduledMealEntry[] = activePlan.plan.entries.map((e) => ({
    day_index: e.day_index,
    meal: e.meal,
  }));

  const rankedRes = rankMealSwapCandidates({
    current_entries: currentEntries,
    target_day_index: dayIndex,
    target_slot: slot,
    candidate_meals: snapshot.meals,
    componentsById,
    ingredientsById,
    equipment_catalog: snapshot.equipment,
    profile: snapshot.profile,
    initial_history: snapshot.mealHistory,
    already_have_ingredient_ids: activePlan.checked_ingredient_ids ?? [],
  });
  if (!rankedRes.ok) {
    return rankedRes;
  }

  const { mealEvaluations } = buildMealEvaluationsMap(snapshot);
  const econByMealId = new Map<string, { readonly proteinG: number; readonly fatG: number }>();

  for (const cand of rankedRes.value) {
    const swapped = currentEntries.map((entry) =>
      entry.day_index === dayIndex && entry.meal.slot === slot
        ? { day_index: dayIndex, meal: cand.meal }
        : entry,
    );
    const econRes = evaluatePlanEconomics({
      entries: swapped,
      profile: snapshot.profile,
      componentsById,
      ingredientsById,
      already_have_ingredient_ids: activePlan.checked_ingredient_ids ?? [],
    });
    if (econRes.ok) {
      const daySummary = econRes.value.daily_summaries.find((d) => d.day_index === dayIndex);
      const mEval = daySummary?.meals.find((m) => m.meal_id === cand.meal.id);
      if (mEval) {
        econByMealId.set(cand.meal.id, { proteinG: mEval.protein_g, fatG: mEval.fat_g });
      }
    }
  }

  const loadoutRes = deriveLoadout(snapshot.profile.owned_equipment_ids, snapshot.equipment);
  const userCaps = new Set<Capability>(loadoutRes.ok ? loadoutRes.value.capabilities : []);

  return ok(
    rankedRes.value.map((candidate) => {
      const evalInfo = mealEvaluations.get(candidate.meal.id);
      const macros = econByMealId.get(candidate.meal.id);
      return {
        candidate,
        playabilityStatus: evalInfo?.status ?? "UNLOCKED",
        effectiveAssemblyMin: normalizeZero(
          candidate.meal.assembly_min + resolveMealOwnTimeDeltaMin(candidate.meal, userCaps),
        ),
        proteinG: macros?.proteinG ?? 0,
        fatG: macros?.fatG ?? 0,
      };
    }),
  );
}

/**
 * Returns additional playable same-slot meals excluded by strict cooldown/variety/budget filters,
 * sorted by lowest boredom delta then lowest marginal grocery delta so the swap drawer is never dead.
 */
export function getFallbackCompatibleSwapsForSlot(input: {
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly dayIndex: number;
  readonly slot: MealSlot;
  readonly excludeMealIds?: ReadonlySet<string>;
}): readonly SwapCandidateOption[] {
  const { snapshot, activePlan, dayIndex, slot, excludeMealIds } = input;
  const overriddenIngredients = applyIngredientPriceOverrides(
    snapshot.ingredients,
    activePlan.price_overrides_egp,
  );
  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const ingredientsById = new Map(overriddenIngredients.map((i) => [i.id, i]));
  const checkedIds = activePlan.checked_ingredient_ids ?? [];
  const currentEntries: ScheduledMealEntry[] = activePlan.plan.entries.map((e) => ({
    day_index: e.day_index,
    meal: e.meal,
  }));
  const currentEntry = currentEntries.find(
    (entry) => entry.day_index === dayIndex && entry.meal.slot === slot,
  );
  if (!currentEntry) {
    return [];
  }

  const baseEconRes = evaluatePlanEconomics({
    entries: currentEntries,
    profile: snapshot.profile,
    componentsById,
    ingredientsById,
    already_have_ingredient_ids: checkedIds,
  });
  const baseBoredomRes = simulateScheduleBoredom(currentEntries, snapshot.mealHistory);
  const baseCost = baseEconRes.ok ? baseEconRes.value.grocery_purchase_cost : 0;
  const baseConsumed = baseEconRes.ok ? baseEconRes.value.total_consumed_cost : 0;
  const baseWaste = baseEconRes.ok ? baseEconRes.value.package_waste_adjusted_g : 0;
  const baseBoredom = baseBoredomRes.ok ? baseBoredomRes.value.max_total_penalty : 0;

  const { mealEvaluations } = buildMealEvaluationsMap(snapshot);
  const loadoutRes = deriveLoadout(snapshot.profile.owned_equipment_ids, snapshot.equipment);
  const userCaps = new Set<Capability>(loadoutRes.ok ? loadoutRes.value.capabilities : []);

  const options: SwapCandidateOption[] = [];

  for (const meal of snapshot.meals) {
    if (meal.slot !== slot) continue;
    if (meal.id === currentEntry.meal.id) continue;
    if (excludeMealIds?.has(meal.id)) continue;

    const evalInfo = mealEvaluations.get(meal.id);
    const playabilityStatus: PlayabilityStatus = evalInfo?.status ?? "UNLOCKED";
    if (playabilityStatus === "LOCKED") continue;

    const swappedEntries = currentEntries.map((entry) =>
      entry.day_index === dayIndex && entry.meal.slot === slot
        ? { day_index: dayIndex, meal }
        : entry,
    );
    const econRes = evaluatePlanEconomics({
      entries: swappedEntries,
      profile: snapshot.profile,
      componentsById,
      ingredientsById,
      already_have_ingredient_ids: checkedIds,
    });
    const boredomRes = simulateScheduleBoredom(swappedEntries, snapshot.mealHistory);

    const swappedCost = econRes.ok ? econRes.value.grocery_purchase_cost : baseCost;
    const swappedConsumed = econRes.ok ? econRes.value.total_consumed_cost : baseConsumed;
    const swappedWaste = econRes.ok ? econRes.value.package_waste_adjusted_g : baseWaste;
    const swappedBoredom = boredomRes.ok ? boredomRes.value.max_total_penalty : baseBoredom;
    const allPerishablesOk = econRes.ok ? econRes.value.all_perishables_overlap_ok : true;
    const daySummary = econRes.ok
      ? econRes.value.daily_summaries.find((d) => d.day_index === dayIndex)
      : undefined;
    const mEval = daySummary?.meals.find((m) => m.meal_id === meal.id);

    options.push({
      candidate: {
        meal,
        marginal_grocery_delta: normalizeZero(Math.round((swappedCost - baseCost) * 100) / 100),
        consumed_cost_delta: normalizeZero(
          Math.round((swappedConsumed - baseConsumed) * 100) / 100,
        ),
        swapped_grocery_purchase_cost: normalizeZero(swappedCost),
        waste_delta_g: normalizeZero(Math.round((swappedWaste - baseWaste) * 100) / 100),
        boredom_delta: normalizeZero(Math.round((swappedBoredom - baseBoredom) * 1000) / 1000),
        all_perishables_overlap_ok: allPerishablesOk,
        score_after_swap: {
          cost_ratio:
            snapshot.profile.weekly_budget_cap > 0
              ? swappedCost / snapshot.profile.weekly_budget_cap
              : 0,
          waste_ratio: swappedWaste / 1000,
          boredom_score: swappedBoredom,
          macro_deviation_ratio: 0,
          composite_score: swappedBoredom,
          hard_violations: boredomRes.ok ? boredomRes.value.blocked_count : 0,
        },
      },
      playabilityStatus,
      effectiveAssemblyMin: normalizeZero(
        meal.assembly_min + resolveMealOwnTimeDeltaMin(meal, userCaps),
      ),
      proteinG: mEval?.protein_g ?? 0,
      fatG: mEval?.fat_g ?? 0,
    });
  }

  options.sort((a, b) => {
    if (Math.abs(a.candidate.boredom_delta - b.candidate.boredom_delta) > EPS) {
      return a.candidate.boredom_delta - b.candidate.boredom_delta;
    }
    if (Math.abs(a.candidate.marginal_grocery_delta - b.candidate.marginal_grocery_delta) > EPS) {
      return a.candidate.marginal_grocery_delta - b.candidate.marginal_grocery_delta;
    }
    return compareAscii(a.candidate.meal.id, b.candidate.meal.id);
  });

  return options;
}

/**
 * Applies a chosen slot replacement meal, rebuilds timelines/boredom/economics, and persists atomically.
 */
export async function commitMealSwap(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly dayIndex: number;
  readonly slot: MealSlot;
  readonly replacementMealId: string;
  readonly allowRelaxedConstraints?: boolean;
  readonly nowIso?: string;
}): Promise<Result<SavedWeeklyPlanRecord>> {
  const replacementMeal = input.snapshot.meals.find((m) => m.id === input.replacementMealId);
  if (!replacementMeal) {
    return err("SLOT_NOT_FOUND", `Unknown replacement meal "${input.replacementMealId}".`, {
      mealId: input.replacementMealId,
    });
  }

  let matched = false;
  const nextEntries: ScheduledMealEntry[] = input.activePlan.plan.entries.map((entry) => {
    if (entry.day_index === input.dayIndex && entry.meal.slot === input.slot) {
      matched = true;
      return { day_index: input.dayIndex, meal: replacementMeal };
    }
    return { day_index: entry.day_index, meal: entry.meal };
  });
  if (!matched) {
    return err("SLOT_NOT_FOUND", `Missing slot ${input.dayIndex}:${input.slot} in active plan.`);
  }

  const rebuilt = rebuildWeeklyPlanResult({
    entries: nextEntries,
    snapshot: input.snapshot,
    seed: input.activePlan.plan.seed,
    checkedIngredientIds: input.activePlan.checked_ingredient_ids ?? [],
    priceOverridesEgp: input.activePlan.price_overrides_egp,
    enforceHardConstraints: !input.allowRelaxedConstraints,
  });
  if (!rebuilt.ok) {
    return rebuilt;
  }

  const nextRecord = buildSavedPlanRecord(
    {
      id: input.activePlan.id,
      week_key: input.activePlan.week_key,
      locked_slots: input.activePlan.locked_slots,
      checked_ingredient_ids: input.activePlan.checked_ingredient_ids,
      price_overrides_egp: input.activePlan.price_overrides_egp,
    },
    rebuilt.value,
    input.nowIso,
  );
  return input.port.saveWeeklyPlan(nextRecord);
}

/**
 * Toggles Pre-Shop Cross-Off in storage and atomically syncs recomputed plan economics (with rollback).
 */
export async function commitShoppingCrossOff(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly ingredientId: string;
  readonly checked: boolean;
  readonly nowIso?: string;
}): Promise<Result<SavedWeeklyPlanRecord>> {
  const checkedRes = await input.port.setShoppingItemChecked(
    input.ingredientId,
    input.checked,
    input.activePlan.id,
  );
  if (!checkedRes.ok) {
    return checkedRes;
  }

  const rebuilt = rebuildWeeklyPlanResult({
    entries: checkedRes.value.plan.entries.map((e) => ({ day_index: e.day_index, meal: e.meal })),
    snapshot: input.snapshot,
    seed: checkedRes.value.plan.seed,
    checkedIngredientIds: checkedRes.value.checked_ingredient_ids ?? [],
    priceOverridesEgp: checkedRes.value.price_overrides_egp,
    enforceHardConstraints: false,
  });
  if (!rebuilt.ok) {
    await input.port.setShoppingItemChecked(
      input.ingredientId,
      !input.checked,
      input.activePlan.id,
    );
    return rebuilt;
  }

  const nextRecord = buildSavedPlanRecord(
    {
      id: checkedRes.value.id,
      week_key: checkedRes.value.week_key,
      locked_slots: checkedRes.value.locked_slots,
      checked_ingredient_ids: checkedRes.value.checked_ingredient_ids,
      price_overrides_egp: checkedRes.value.price_overrides_egp,
    },
    rebuilt.value,
    input.nowIso,
  );

  const savedRes = await input.port.saveWeeklyPlan(nextRecord);
  if (!savedRes.ok) {
    await input.port.setShoppingItemChecked(
      input.ingredientId,
      !input.checked,
      input.activePlan.id,
    );
    return savedRes;
  }
  return savedRes;
}

/**
 * Persists a local EGP/kg price override (or null to clear) and atomically syncs plan economics.
 */
export async function commitIngredientPriceOverride(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly ingredientId: string;
  readonly pricePerKgEgp: number | null;
  readonly nowIso?: string;
}): Promise<Result<SavedWeeklyPlanRecord>> {
  if (
    input.pricePerKgEgp !== null &&
    (!Number.isFinite(input.pricePerKgEgp) || input.pricePerKgEgp < 0)
  ) {
    return err("INVALID_PRICE", "Override price per kg must be a finite number >= 0.");
  }

  const previousOverride = input.activePlan.price_overrides_egp?.[input.ingredientId] ?? null;

  const overrideRes = await input.port.setIngredientPriceOverride(
    input.ingredientId,
    input.pricePerKgEgp,
    input.activePlan.id,
  );
  if (!overrideRes.ok) {
    return overrideRes;
  }

  const rebuilt = rebuildWeeklyPlanResult({
    entries: overrideRes.value.plan.entries.map((e) => ({ day_index: e.day_index, meal: e.meal })),
    snapshot: input.snapshot,
    seed: overrideRes.value.plan.seed,
    checkedIngredientIds: overrideRes.value.checked_ingredient_ids ?? [],
    priceOverridesEgp: overrideRes.value.price_overrides_egp,
    enforceHardConstraints: false,
  });
  if (!rebuilt.ok) {
    await input.port.setIngredientPriceOverride(
      input.ingredientId,
      previousOverride,
      input.activePlan.id,
    );
    return rebuilt;
  }

  const nextRecord = buildSavedPlanRecord(
    {
      id: overrideRes.value.id,
      week_key: overrideRes.value.week_key,
      locked_slots: overrideRes.value.locked_slots,
      checked_ingredient_ids: overrideRes.value.checked_ingredient_ids,
      price_overrides_egp: overrideRes.value.price_overrides_egp,
    },
    rebuilt.value,
    input.nowIso,
  );

  const savedRes = await input.port.saveWeeklyPlan(nextRecord);
  if (!savedRes.ok) {
    await input.port.setIngredientPriceOverride(
      input.ingredientId,
      previousOverride,
      input.activePlan.id,
    );
    return savedRes;
  }
  return savedRes;
}
