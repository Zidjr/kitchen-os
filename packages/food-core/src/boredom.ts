import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type BoredomEvaluation,
  type BoredomFeatureBreakdown,
  type BoredomFeatureKey,
  type CooldownViolation,
  type MealHistoryEntry,
  type MealSlot,
  type Result,
  type ScheduleBoredomSummary,
  type ScheduledMealEntry,
  type TempClass,
} from "./types.js";

export const BOREDOM_WINDOW_DAYS = 14;
export const DINNER_EXACT_COOLDOWN_DAYS = 10;
export const SENSORY_CONTRAST_THRESHOLD = 3;
export const SENSORY_COMPLEXITY_BONUS = 0.15;

export const CIRCADIAN_SLOT_MULTIPLIERS: Readonly<Record<MealSlot, number>> = {
  BREAKFAST: 0.35,
  DESSERT: 0.5,
  LUNCH: 0.85,
  DINNER: 1.0,
};

export const BOREDOM_FEATURE_PARAMS: Readonly<
  Record<BoredomFeatureKey, { readonly weight: number; readonly tau_days: number }>
> = {
  recipe_id: { weight: 1.0, tau_days: 5.0 },
  flavor_profile: { weight: 0.75, tau_days: 2.5 },
  texture_class: { weight: 0.35, tau_days: 1.5 },
  primary_protein: { weight: 0.25, tau_days: 1.5 },
  temp_class: { weight: 0.2, tau_days: 1.0 },
};

const SLOT_ORDER: Readonly<Record<MealSlot, number>> = {
  BREAKFAST: 0,
  LUNCH: 1,
  DINNER: 2,
  DESSERT: 3,
};

const SAVORY_CONSECUTIVE_FLAVOR_GAP_DAYS = 2;

interface NormalizedMealFeatures {
  readonly id: string;
  readonly slot: MealSlot;
  readonly flavor_raw: string;
  readonly flavor_norm: string;
  readonly texture_norm: string;
  readonly temp_class: TempClass;
  readonly primary_protein: string | null;
  readonly sensory_contrasts_count: number;
}

interface NormalizedHistoryEntry {
  readonly day_index: number;
  readonly slot: MealSlot;
  readonly meal_id: string;
  readonly flavor_norm: string;
  readonly texture_norm: string;
  readonly temp_class: TempClass;
  readonly primary_protein: string | null;
}

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function normalizeDayIndex(
  dayIndex: number,
  context?: Record<string, string | number>,
): Result<number> {
  if (!Number.isInteger(dayIndex) || dayIndex < 0) {
    return err("INVALID_DAY_INDEX", "dayIndex must be a non-negative integer", {
      dayIndex,
      ...context,
    });
  }
  // Eliminate IEEE-754 negative zero (-0) before storing or comparing day indices.
  return ok(dayIndex + 0);
}

function isSavoryMainSlot(slot: MealSlot): boolean {
  return slot === "LUNCH" || slot === "DINNER";
}

function requireNonEmptyTrimmed(value: string, field: string, targetId: string): Result<string> {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return err("INVALID_FEATURE_VALUE", `${field} must be a non-empty string`, {
      field,
      targetId,
    });
  }
  return ok(trimmed);
}

function normalizeOptionalFeature(
  value: string | undefined,
  field: string,
  targetId: string,
): Result<string | null> {
  if (value === undefined) return ok(null);
  const trimmed = requireNonEmptyTrimmed(value, field, targetId);
  if (!trimmed.ok) return trimmed;
  return ok(trimmed.value.toLowerCase());
}

/**
 * Resolves the canonical lowercase `primary_protein` identifier for an `AssemblyMeal`,
 * preferring `meal.primary_protein` and falling back to the first `PROTEIN`-role
 * component in `meal.component_ids` when `componentsById` is provided.
 */
export function resolvePrimaryProtein(
  meal: AssemblyMeal,
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<string | null> {
  const validId = requireNonEmptyTrimmed(meal.id, "id", meal.id);
  if (!validId.ok) return validId;

  if (componentsById !== undefined) {
    for (const componentId of meal.component_ids) {
      if (!componentsById.has(componentId)) {
        return err("UNKNOWN_COMPONENT_ID", `Unknown component_id "${componentId}" in meal`, {
          mealId: meal.id,
          componentId,
        });
      }
    }
    if (meal.sauce_id !== undefined && !componentsById.has(meal.sauce_id)) {
      return err("UNKNOWN_COMPONENT_ID", `Unknown sauce_id "${meal.sauce_id}" in meal`, {
        mealId: meal.id,
        componentId: meal.sauce_id,
      });
    }
  }

  const explicit = normalizeOptionalFeature(meal.primary_protein, "primary_protein", meal.id);
  if (!explicit.ok) return explicit;
  if (explicit.value !== null) return ok(explicit.value);

  if (componentsById === undefined) return ok(null);

  for (const componentId of meal.component_ids) {
    const component = componentsById.get(componentId);
    if (component === undefined || component.role !== "PROTEIN") continue;
    const compProtein = normalizeOptionalFeature(
      component.primary_protein,
      "primary_protein",
      component.id,
    );
    if (!compProtein.ok) return compProtein;
    if (compProtein.value !== null) return ok(compProtein.value);
    const validCompId = requireNonEmptyTrimmed(component.id, "component.id", component.id);
    if (!validCompId.ok) return validCompId;
    return ok(validCompId.value.toLowerCase());
  }

  return ok(null);
}

function validateAndNormalizeMeal(
  meal: AssemblyMeal,
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<NormalizedMealFeatures> {
  const validId = requireNonEmptyTrimmed(meal.id, "id", meal.id);
  if (!validId.ok) return validId;

  const validFlavor = requireNonEmptyTrimmed(meal.flavor_profile, "flavor_profile", meal.id);
  if (!validFlavor.ok) return validFlavor;

  const validTexture = requireNonEmptyTrimmed(meal.texture_class, "texture_class", meal.id);
  if (!validTexture.ok) return validTexture;

  if (!Number.isFinite(meal.sensory_contrasts_count)) {
    return err("NON_FINITE_NUMBER", "sensory_contrasts_count must be finite", {
      mealId: meal.id,
    });
  }
  if (!Number.isInteger(meal.sensory_contrasts_count) || meal.sensory_contrasts_count < 0) {
    return err("INVALID_FEATURE_VALUE", "sensory_contrasts_count must be a non-negative integer", {
      mealId: meal.id,
      value: meal.sensory_contrasts_count,
    });
  }

  const resolvedProtein = resolvePrimaryProtein(meal, componentsById);
  if (!resolvedProtein.ok) return resolvedProtein;

  return ok({
    id: meal.id,
    slot: meal.slot,
    flavor_raw: validFlavor.value,
    flavor_norm: validFlavor.value.toLowerCase(),
    texture_norm: validTexture.value.toLowerCase(),
    temp_class: meal.temp_class,
    primary_protein: resolvedProtein.value,
    sensory_contrasts_count: meal.sensory_contrasts_count,
  });
}

function normalizeHistoryEntries(
  history: readonly MealHistoryEntry[],
): Result<readonly NormalizedHistoryEntry[]> {
  const normalized: NormalizedHistoryEntry[] = [];
  for (let i = 0; i < history.length; i += 1) {
    const entry = history[i]!;
    const dayRes = normalizeDayIndex(entry.day_index, { historyIndex: i });
    if (!dayRes.ok) return dayRes;

    const validMealId = requireNonEmptyTrimmed(entry.meal_id, "meal_id", entry.meal_id);
    if (!validMealId.ok) return validMealId;

    const validFlavor = requireNonEmptyTrimmed(
      entry.flavor_profile,
      "flavor_profile",
      entry.meal_id,
    );
    if (!validFlavor.ok) return validFlavor;

    const validTexture = requireNonEmptyTrimmed(
      entry.texture_class,
      "texture_class",
      entry.meal_id,
    );
    if (!validTexture.ok) return validTexture;

    const protein = normalizeOptionalFeature(
      entry.primary_protein,
      "primary_protein",
      entry.meal_id,
    );
    if (!protein.ok) return protein;

    normalized.push({
      day_index: dayRes.value,
      slot: entry.slot,
      meal_id: entry.meal_id,
      flavor_norm: validFlavor.value.toLowerCase(),
      texture_norm: validTexture.value.toLowerCase(),
      temp_class: entry.temp_class,
      primary_protein: protein.value,
    });
  }
  return ok(normalized);
}

/**
 * Converts an `AssemblyMeal` scheduled for `dayIndex` into a self-contained `MealHistoryEntry`.
 */
export function toMealHistoryEntry(
  meal: AssemblyMeal,
  dayIndex: number,
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<MealHistoryEntry> {
  const dayRes = normalizeDayIndex(dayIndex);
  if (!dayRes.ok) return dayRes;

  const normalizedMeal = validateAndNormalizeMeal(meal, componentsById);
  if (!normalizedMeal.ok) return normalizedMeal;

  const base: MealHistoryEntry = {
    day_index: dayRes.value,
    slot: meal.slot,
    meal_id: meal.id,
    flavor_profile: meal.flavor_profile,
    texture_class: meal.texture_class,
    temp_class: meal.temp_class,
  };
  return ok(
    normalizedMeal.value.primary_protein === null
      ? base
      : { ...base, primary_protein: normalizedMeal.value.primary_protein },
  );
}

function evaluateNormalizedMeal(
  candidate: NormalizedMealFeatures,
  dayIndex: number,
  history: readonly NormalizedHistoryEntry[],
): BoredomEvaluation {
  const alphaM = CIRCADIAN_SLOT_MULTIPLIERS[candidate.slot];
  let recipePenalty = 0;
  let flavorPenalty = 0;
  let texturePenalty = 0;
  let proteinPenalty = 0;
  let tempPenalty = 0;
  const violations: CooldownViolation[] = [];

  for (const h of history) {
    const daysSince = dayIndex - h.day_index;
    // Future days relative to dayIndex never count toward trailing decay or cooldown blocks.
    if (daysSince < 0) continue;

    if (h.slot === candidate.slot && daysSince >= 1 && daysSince <= BOREDOM_WINDOW_DAYS) {
      if (candidate.id === h.meal_id) {
        const p = BOREDOM_FEATURE_PARAMS.recipe_id;
        recipePenalty += alphaM * p.weight * Math.exp(-daysSince / p.tau_days);
      }
      if (candidate.flavor_norm === h.flavor_norm) {
        const p = BOREDOM_FEATURE_PARAMS.flavor_profile;
        flavorPenalty += alphaM * p.weight * Math.exp(-daysSince / p.tau_days);
      }
      if (candidate.texture_norm === h.texture_norm) {
        const p = BOREDOM_FEATURE_PARAMS.texture_class;
        texturePenalty += alphaM * p.weight * Math.exp(-daysSince / p.tau_days);
      }
      if (
        candidate.primary_protein !== null &&
        h.primary_protein !== null &&
        candidate.primary_protein === h.primary_protein
      ) {
        const p = BOREDOM_FEATURE_PARAMS.primary_protein;
        proteinPenalty += alphaM * p.weight * Math.exp(-daysSince / p.tau_days);
      }
      if (candidate.temp_class === h.temp_class) {
        const p = BOREDOM_FEATURE_PARAMS.temp_class;
        tempPenalty += alphaM * p.weight * Math.exp(-daysSince / p.tau_days);
      }
    }

    if (
      candidate.slot === "DINNER" &&
      h.slot === "DINNER" &&
      h.meal_id === candidate.id &&
      daysSince >= 1 &&
      daysSince < DINNER_EXACT_COOLDOWN_DAYS
    ) {
      violations.push({
        type: "DINNER_EXACT_REPEAT",
        meal_id: candidate.id,
        conflicting_day_index: h.day_index,
        conflicting_slot: h.slot,
        days_since: daysSince,
        min_required_gap_days: DINNER_EXACT_COOLDOWN_DAYS,
      });
    }

    if (
      isSavoryMainSlot(candidate.slot) &&
      isSavoryMainSlot(h.slot) &&
      h.flavor_norm === candidate.flavor_norm &&
      (daysSince === 1 || (daysSince === 0 && h.slot !== candidate.slot))
    ) {
      violations.push({
        type: "FLAVOR_CONSECUTIVE_REPEAT",
        meal_id: candidate.id,
        flavor_profile: candidate.flavor_raw,
        conflicting_day_index: h.day_index,
        conflicting_slot: h.slot,
        days_since: daysSince,
        min_required_gap_days: SAVORY_CONSECUTIVE_FLAVOR_GAP_DAYS,
      });
    }
  }

  violations.sort(
    (a, b) =>
      b.conflicting_day_index - a.conflicting_day_index ||
      SLOT_ORDER[a.conflicting_slot] - SLOT_ORDER[b.conflicting_slot] ||
      compareAscii(a.type, b.type),
  );

  const featureContributions: BoredomFeatureBreakdown = {
    recipe_id: recipePenalty,
    flavor_profile: flavorPenalty,
    texture_class: texturePenalty,
    primary_protein: proteinPenalty,
    temp_class: tempPenalty,
  };
  const rawPenalty = recipePenalty + flavorPenalty + texturePenalty + proteinPenalty + tempPenalty;
  const meetsSensoryTarget = candidate.sensory_contrasts_count >= SENSORY_CONTRAST_THRESHOLD;
  const sensoryBonus = meetsSensoryTarget ? -SENSORY_COMPLEXITY_BONUS : 0;

  return {
    meal_id: candidate.id,
    day_index: dayIndex,
    slot: candidate.slot,
    alpha_m: alphaM,
    raw_penalty: rawPenalty,
    sensory_bonus: sensoryBonus,
    total_penalty: rawPenalty + sensoryBonus,
    feature_contributions: featureContributions,
    cooldown_violations: violations,
    blocked: violations.length > 0,
    meets_sensory_complexity_target: meetsSensoryTarget,
  };
}

/**
 * Evaluates cumulative 14-day boredom decay $B(c, t, m)$, signed sensory contrast bonus,
 * and hard repeat cooldown blocks for `candidate` on `dayIndex`.
 */
export function evaluateMealBoredom(
  candidate: AssemblyMeal,
  dayIndex: number,
  history: readonly MealHistoryEntry[],
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<BoredomEvaluation> {
  const dayRes = normalizeDayIndex(dayIndex);
  if (!dayRes.ok) return dayRes;

  const normalizedMeal = validateAndNormalizeMeal(candidate, componentsById);
  if (!normalizedMeal.ok) return normalizedMeal;

  const normalizedHistory = normalizeHistoryEntries(history);
  if (!normalizedHistory.ok) return normalizedHistory;

  return ok(evaluateNormalizedMeal(normalizedMeal.value, dayRes.value, normalizedHistory.value));
}

/**
 * Evaluates and deterministically ranks candidate meals by: unblocked first,
 * `total_penalty` ascending, then `meal_id` ascending.
 */
export function rankBoredomCandidates(
  candidates: readonly AssemblyMeal[],
  dayIndex: number,
  history: readonly MealHistoryEntry[],
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<readonly BoredomEvaluation[]> {
  const dayRes = normalizeDayIndex(dayIndex);
  if (!dayRes.ok) return dayRes;

  const normalizedHistory = normalizeHistoryEntries(history);
  if (!normalizedHistory.ok) return normalizedHistory;

  const evaluations: BoredomEvaluation[] = [];
  for (const candidate of candidates) {
    const normalizedMeal = validateAndNormalizeMeal(candidate, componentsById);
    if (!normalizedMeal.ok) return normalizedMeal;
    evaluations.push(
      evaluateNormalizedMeal(normalizedMeal.value, dayRes.value, normalizedHistory.value),
    );
  }

  evaluations.sort((a, b) => {
    if (a.blocked !== b.blocked) return a.blocked ? 1 : -1;
    if (a.total_penalty !== b.total_penalty) return a.total_penalty - b.total_penalty;
    return compareAscii(a.meal_id, b.meal_id);
  });

  return ok(evaluations);
}

/**
 * Simulates a multi-day meal schedule chronologically (`day_index` asc, then slot order),
 * returning per-meal evaluations and peak dinner monotony metrics.
 */
export function simulateScheduleBoredom(
  entries: readonly ScheduledMealEntry[],
  initialHistory: readonly MealHistoryEntry[] = [],
  componentsById?: ReadonlyMap<string, BatchComponent>,
): Result<ScheduleBoredomSummary> {
  const normalizedHistoryRes = normalizeHistoryEntries(initialHistory);
  if (!normalizedHistoryRes.ok) return normalizedHistoryRes;

  const prepared: {
    readonly day_index: number;
    readonly slot: MealSlot;
    readonly normalized: NormalizedMealFeatures;
  }[] = [];
  const seenSlots = new Set<string>();

  for (const entry of entries) {
    const dayRes = normalizeDayIndex(entry.day_index, { mealId: entry.meal.id });
    if (!dayRes.ok) return dayRes;

    const normalizedMeal = validateAndNormalizeMeal(entry.meal, componentsById);
    if (!normalizedMeal.ok) return normalizedMeal;

    const slotKey = `${dayRes.value}:${entry.meal.slot}`;
    if (seenSlots.has(slotKey)) {
      return err(
        "DUPLICATE_SLOT_ASSIGNMENT",
        `Duplicate assignment for day ${dayRes.value} slot ${entry.meal.slot}`,
        { dayIndex: dayRes.value, slot: entry.meal.slot },
      );
    }
    seenSlots.add(slotKey);
    prepared.push({
      day_index: dayRes.value,
      slot: entry.meal.slot,
      normalized: normalizedMeal.value,
    });
  }

  prepared.sort((a, b) => a.day_index - b.day_index || SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]);

  const runningHistory: NormalizedHistoryEntry[] = [...normalizedHistoryRes.value];
  const evaluations: BoredomEvaluation[] = [];
  let maxDinnerRaw = 0;
  let maxDinnerTotal = 0;
  let maxTotal = 0;
  let hasDinner = false;
  let hasAny = false;
  let blockedCount = 0;
  let allDinnersUnderHalf = true;

  for (const item of prepared) {
    const evaluation = evaluateNormalizedMeal(item.normalized, item.day_index, runningHistory);
    evaluations.push(evaluation);
    runningHistory.push({
      day_index: item.day_index,
      slot: item.slot,
      meal_id: item.normalized.id,
      flavor_norm: item.normalized.flavor_norm,
      texture_norm: item.normalized.texture_norm,
      temp_class: item.normalized.temp_class,
      primary_protein: item.normalized.primary_protein,
    });

    if (evaluation.blocked) blockedCount += 1;
    if (!hasAny || evaluation.total_penalty > maxTotal) {
      maxTotal = evaluation.total_penalty;
      hasAny = true;
    }
    if (item.slot === "DINNER") {
      if (!hasDinner || evaluation.raw_penalty > maxDinnerRaw) {
        maxDinnerRaw = evaluation.raw_penalty;
      }
      if (!hasDinner || evaluation.total_penalty > maxDinnerTotal) {
        maxDinnerTotal = evaluation.total_penalty;
      }
      hasDinner = true;
      if (evaluation.total_penalty >= 0.5) {
        allDinnersUnderHalf = false;
      }
    }
  }

  return ok({
    evaluations,
    max_dinner_raw_penalty: maxDinnerRaw,
    max_dinner_total_penalty: maxDinnerTotal,
    max_total_penalty: maxTotal,
    blocked_count: blockedCount,
    all_dinners_under_half: allDinnersUnderHalf,
  });
}
