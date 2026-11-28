import {
  EGYPT_NOV_2026_STAPLE_CATALOG,
  err,
  ok,
  type MealSlot,
  type RecipeBundle,
  type Result,
  type SavedWeeklyPlanRecord,
  type WorkspaceExportSnapshot,
} from "food-core";
import { getMasteryProgress, validateIsoWeekKey } from "./retention.js";

export const FORBIDDEN_ANTI_FEATURE_KEYS: readonly string[] = [
  "calorie_diary",
  "manual_calories",
  "barcode",
  "pantry_grams",
  "live_pantry",
  "health_score",
  "hp_loss",
  "punitive_hp",
  "leaderboard",
  "public_leaderboard",
  "retailer_checkout_token",
];

const FORBIDDEN_KEY_SET: ReadonlySet<string> = new Set(FORBIDDEN_ANTI_FEATURE_KEYS);

const SLOT_RANK: Readonly<Record<MealSlot, number>> = {
  BREAKFAST: 0,
  LUNCH: 1,
  DINNER: 2,
  DESSERT: 3,
};

const VALID_CURRENCIES: ReadonlySet<string> = new Set(["EGP", "USD", "EUR"]);
const VALID_SHELF_TYPES: ReadonlySet<string> = new Set(["PERISHABLE", "STABLE"]);
const VALID_AISLES: ReadonlySet<string> = new Set([
  "PRODUCE",
  "DAIRY_AND_EGGS",
  "MEAT_POULTRY_FISH",
  "PANTRY_DRY_GOODS",
  "SPICES_AND_OILS",
]);
const VALID_EQUIPMENT_CATS: ReadonlySet<string> = new Set(["HEAT", "VESSEL", "PREP", "COLD"]);
const VALID_COMP_ROLES: ReadonlySet<string> = new Set(["PROTEIN", "GRAIN", "SAUCE"]);
const VALID_SLOTS: ReadonlySet<string> = new Set(["BREAKFAST", "LUNCH", "DINNER", "DESSERT"]);
const VALID_TEMP_CLASSES: ReadonlySet<string> = new Set(["HOT", "WARM", "COLD", "MIXED"]);
const VALID_WAVES: ReadonlySet<string> = new Set(["WAVE_A", "WAVE_B"]);
const VALID_PLAYABILITY: ReadonlySet<string> = new Set([
  "UNLOCKED",
  "WORKAROUND_UNLOCKED",
  "LOCKED",
]);

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function normalizeZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((x) => typeof x === "string");
}

function findForbiddenAntiFeatureKey(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findForbiddenAntiFeatureKey(item);
      if (hit !== null) {
        return hit;
      }
    }
    return null;
  }
  if (!isPlainRecord(value)) {
    return null;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEY_SET.has(key) || FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      return key;
    }
    const hit = findForbiddenAntiFeatureKey(value[key]);
    if (hit !== null) {
      return hit;
    }
  }
  return null;
}

function assertAllNumbersFinite(value: unknown, path: string): Result<void> {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return err("NON_FINITE_NUMBER", `Non-finite numeric value at ${path}`, { path });
    }
    return ok(undefined);
  }
  if (Array.isArray(value)) {
    for (let idx = 0; idx < value.length; idx += 1) {
      const res = assertAllNumbersFinite(value[idx], `${path}[${idx}]`);
      if (!res.ok) {
        return res;
      }
    }
    return ok(undefined);
  }
  if (isPlainRecord(value)) {
    for (const key of Object.keys(value)) {
      const res = assertAllNumbersFinite(value[key], `${path}.${key}`);
      if (!res.ok) {
        return res;
      }
    }
  }
  return ok(undefined);
}

function normalizeZeroDeep<T>(value: T): T {
  if (typeof value === "number") {
    return normalizeZero(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeZeroDeep(item)) as T;
  }
  if (isPlainRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      out[key] = normalizeZeroDeep(value[key]);
    }
    return out as T;
  }
  return value;
}

function collectUniqueIds(items: readonly unknown[], label: string): Result<Set<string>> {
  const ids = new Set<string>();
  for (const item of items) {
    if (!isPlainRecord(item) || typeof item.id !== "string" || item.id.trim().length === 0) {
      return err("INVALID_IMPORT_BUNDLE", `Missing valid id in ${label}`);
    }
    if (ids.has(item.id)) {
      return err("INVALID_IMPORT_BUNDLE", `Duplicate id "${item.id}" in ${label}`, { id: item.id });
    }
    ids.add(item.id);
  }
  return ok(ids);
}

function validateUsages(
  usages: unknown,
  knownIngredientIds: ReadonlySet<string>,
  ownerId: string,
  allowCatalogFallback: boolean,
): Result<void> {
  if (usages === undefined) {
    return ok(undefined);
  }
  if (!Array.isArray(usages)) {
    return err("INVALID_IMPORT_BUNDLE", `Invalid usage array on "${ownerId}"`);
  }
  for (const u of usages) {
    if (!isPlainRecord(u) || typeof u.ingredient_id !== "string") {
      return err("INVALID_IMPORT_BUNDLE", `Malformed ingredient usage on "${ownerId}"`);
    }
    if (
      typeof u.grams_per_serving !== "number" ||
      !Number.isFinite(u.grams_per_serving) ||
      u.grams_per_serving <= 0
    ) {
      return err("INVALID_IMPORT_BUNDLE", `grams_per_serving must be > 0 on "${ownerId}"`);
    }
    const inCatalog =
      allowCatalogFallback && Object.hasOwn(EGYPT_NOV_2026_STAPLE_CATALOG, u.ingredient_id);
    if (!knownIngredientIds.has(u.ingredient_id) && !inCatalog) {
      return err(
        "INVALID_IMPORT_BUNDLE",
        `Unknown ingredient_id "${u.ingredient_id}" referenced by "${ownerId}"`,
        { ingredient_id: u.ingredient_id, owner_id: ownerId },
      );
    }
  }
  return ok(undefined);
}

function validateWorkaroundsArray(workarounds: unknown, ownerId: string): Result<void> {
  if (!Array.isArray(workarounds)) {
    return err("INVALID_IMPORT_BUNDLE", `Missing or invalid workarounds array on "${ownerId}"`);
  }
  for (const w of workarounds) {
    if (
      !isPlainRecord(w) ||
      typeof w.replaces_cap !== "string" ||
      !isStringArray(w.alt_caps) ||
      w.alt_caps.length === 0 ||
      typeof w.method_note !== "string" ||
      typeof w.time_delta_min !== "number" ||
      w.time_delta_min < 0
    ) {
      return err("INVALID_IMPORT_BUNDLE", `Malformed workaround entry on "${ownerId}"`);
    }
  }
  return ok(undefined);
}

function validateEquipmentCatalogArray(items: readonly unknown[]): Result<void> {
  const eqRes = collectUniqueIds(items, "equipment_catalog");
  if (!eqRes.ok) {
    return eqRes;
  }
  for (const item of items) {
    if (
      !isPlainRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      typeof item.category !== "string" ||
      !VALID_EQUIPMENT_CATS.has(item.category) ||
      !isStringArray(item.capabilities) ||
      typeof item.heat_lanes !== "number" ||
      item.heat_lanes < 0 ||
      (item.est_price_egp !== undefined &&
        (typeof item.est_price_egp !== "number" || item.est_price_egp < 0))
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid equipment_catalog item");
    }
  }
  return ok(undefined);
}

function validateCatalogArrays(
  ingredients: readonly unknown[],
  components: readonly unknown[],
  meals: readonly unknown[],
  allowCatalogFallback: boolean,
): Result<void> {
  const ingIdsRes = collectUniqueIds(ingredients, "ingredients");
  if (!ingIdsRes.ok) {
    return ingIdsRes;
  }
  const compIdsRes = collectUniqueIds(components, "components");
  if (!compIdsRes.ok) {
    return compIdsRes;
  }
  const mealIdsRes = collectUniqueIds(meals, "meals");
  if (!mealIdsRes.ok) {
    return mealIdsRes;
  }

  for (const ing of ingredients) {
    if (
      !isPlainRecord(ing) ||
      typeof ing.name !== "string" ||
      typeof ing.shelf_type !== "string" ||
      !VALID_SHELF_TYPES.has(ing.shelf_type) ||
      typeof ing.aisle !== "string" ||
      !VALID_AISLES.has(ing.aisle) ||
      typeof ing.std_pack_g !== "number" ||
      ing.std_pack_g <= 0 ||
      typeof ing.region_price_per_kg !== "number" ||
      ing.region_price_per_kg < 0 ||
      typeof ing.protein_100g !== "number" ||
      ing.protein_100g < 0 ||
      typeof ing.fat_100g !== "number" ||
      ing.fat_100g < 0 ||
      typeof ing.kcal_100g !== "number" ||
      ing.kcal_100g < 0 ||
      (ing.currency !== undefined &&
        (typeof ing.currency !== "string" || !VALID_CURRENCIES.has(ing.currency))) ||
      (ing.tolerance_g !== undefined &&
        (typeof ing.tolerance_g !== "number" || ing.tolerance_g < 0))
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid ingredient specification in import payload");
    }
  }

  for (const comp of components) {
    if (
      !isPlainRecord(comp) ||
      typeof comp.id !== "string" ||
      typeof comp.role !== "string" ||
      !VALID_COMP_ROLES.has(comp.role) ||
      !isStringArray(comp.required_caps) ||
      !isStringArray(comp.accelerator_caps) ||
      typeof comp.active_prep_min !== "number" ||
      comp.active_prep_min < 0 ||
      typeof comp.passive_cook_min !== "number" ||
      comp.passive_cook_min < 0 ||
      typeof comp.fridge_life_days !== "number" ||
      comp.fridge_life_days <= 0 ||
      typeof comp.freezer_safe !== "boolean" ||
      typeof comp.dish_count !== "number" ||
      comp.dish_count < 0
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid batch component in import payload");
    }
    const waCheck = validateWorkaroundsArray(comp.workarounds, comp.id);
    if (!waCheck.ok) {
      return waCheck;
    }
    const usageCheck = validateUsages(
      comp.ingredient_usages,
      ingIdsRes.value,
      comp.id,
      allowCatalogFallback,
    );
    if (!usageCheck.ok) {
      return usageCheck;
    }
  }

  for (const meal of meals) {
    if (
      !isPlainRecord(meal) ||
      typeof meal.id !== "string" ||
      typeof meal.slot !== "string" ||
      !VALID_SLOTS.has(meal.slot) ||
      !isStringArray(meal.component_ids) ||
      typeof meal.flavor_profile !== "string" ||
      typeof meal.texture_class !== "string" ||
      typeof meal.temp_class !== "string" ||
      !VALID_TEMP_CLASSES.has(meal.temp_class) ||
      typeof meal.sensory_contrasts_count !== "number" ||
      meal.sensory_contrasts_count < 0 ||
      typeof meal.assembly_min !== "number" ||
      meal.assembly_min < 0 ||
      typeof meal.dish_count !== "number" ||
      meal.dish_count < 0 ||
      typeof meal.no_chop_eligible !== "boolean"
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid meal specification in import payload");
    }
    for (const cid of meal.component_ids) {
      if (!compIdsRes.value.has(cid)) {
        return err(
          "INVALID_IMPORT_BUNDLE",
          `Meal "${meal.id}" references unknown component "${cid}"`,
          { meal_id: meal.id, component_id: cid },
        );
      }
    }
    if (meal.sauce_id !== undefined) {
      if (typeof meal.sauce_id !== "string" || !compIdsRes.value.has(meal.sauce_id)) {
        return err(
          "INVALID_IMPORT_BUNDLE",
          `Meal "${meal.id}" references unknown sauce "${String(meal.sauce_id)}"`,
          { meal_id: meal.id },
        );
      }
    }
    if (meal.required_caps !== undefined && !isStringArray(meal.required_caps)) {
      return err("INVALID_IMPORT_BUNDLE", `Invalid required_caps on meal "${meal.id}"`);
    }
    if (meal.accelerator_caps !== undefined && !isStringArray(meal.accelerator_caps)) {
      return err("INVALID_IMPORT_BUNDLE", `Invalid accelerator_caps on meal "${meal.id}"`);
    }
    if (meal.workarounds !== undefined) {
      const mealWaCheck = validateWorkaroundsArray(meal.workarounds, meal.id);
      if (!mealWaCheck.ok) {
        return mealWaCheck;
      }
    }
    const finisherCheck = validateUsages(
      meal.finisher_usages,
      ingIdsRes.value,
      meal.id,
      allowCatalogFallback,
    );
    if (!finisherCheck.ok) {
      return finisherCheck;
    }
  }

  return ok(undefined);
}

function validateProfileRecord(profile: unknown): Result<void> {
  if (
    !isPlainRecord(profile) ||
    !isStringArray(profile.owned_equipment_ids) ||
    typeof profile.daily_protein_floor_g !== "number" ||
    profile.daily_protein_floor_g < 0 ||
    typeof profile.daily_fat_cap_g !== "number" ||
    profile.daily_fat_cap_g < 0 ||
    typeof profile.weekly_budget_cap !== "number" ||
    profile.weekly_budget_cap < 0 ||
    typeof profile.currency !== "string" ||
    !VALID_CURRENCIES.has(profile.currency)
  ) {
    return err("INVALID_IMPORT_BUNDLE", "Invalid user profile fields");
  }
  if (
    profile.dessert_timing !== undefined &&
    profile.dessert_timing !== "MORNING" &&
    profile.dessert_timing !== "EVENING"
  ) {
    return err("INVALID_IMPORT_BUNDLE", "Invalid profile dessert_timing");
  }
  if (profile.zen_mode_bool !== undefined && typeof profile.zen_mode_bool !== "boolean") {
    return err("INVALID_IMPORT_BUNDLE", "Invalid profile zen_mode_bool");
  }
  if (profile.mastery_counts !== undefined) {
    if (!isPlainRecord(profile.mastery_counts)) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid profile mastery_counts");
    }
    for (const [k, v] of Object.entries(profile.mastery_counts)) {
      if (typeof v !== "number" || v < 0) {
        return err("INVALID_IMPORT_BUNDLE", `Invalid mastery count for "${k}"`);
      }
    }
  }
  if (
    profile.streak_freezes_remaining !== undefined &&
    (typeof profile.streak_freezes_remaining !== "number" || profile.streak_freezes_remaining < 0)
  ) {
    return err("INVALID_IMPORT_BUNDLE", "Invalid profile streak_freezes_remaining");
  }
  return ok(undefined);
}

function validateStreakRecord(streak: unknown): Result<void> {
  if (
    !isPlainRecord(streak) ||
    typeof streak.current_streak_weeks !== "number" ||
    streak.current_streak_weeks < 0 ||
    typeof streak.longest_streak_weeks !== "number" ||
    streak.longest_streak_weeks < 0 ||
    (streak.last_prep_week_key !== null && typeof streak.last_prep_week_key !== "string") ||
    (streak.active_freeze_month !== null && typeof streak.active_freeze_month !== "string") ||
    typeof streak.freezes_remaining_in_month !== "number" ||
    streak.freezes_remaining_in_month < 0 ||
    (streak.last_freeze_used_week_key !== null &&
      typeof streak.last_freeze_used_week_key !== "string") ||
    !isStringArray(streak.completed_prep_week_keys)
  ) {
    return err("INVALID_IMPORT_BUNDLE", "Invalid streak_state structure");
  }
  return ok(undefined);
}

function validateBatchSessionsAndHistory(
  sessions: readonly unknown[],
  history: readonly unknown[],
): Result<void> {
  const seenIds = new Set<string>();
  for (const s of sessions) {
    if (
      !isPlainRecord(s) ||
      typeof s.session_id !== "string" ||
      s.session_id.trim().length === 0 ||
      typeof s.completed_at_iso !== "string" ||
      typeof s.iso_week_key !== "string" ||
      !isStringArray(s.completed_component_ids)
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid batch_sessions record");
    }
    if (seenIds.has(s.session_id)) {
      return err("INVALID_IMPORT_BUNDLE", `Duplicate batch session_id "${s.session_id}"`);
    }
    seenIds.add(s.session_id);
    if (!validateIsoWeekKey(s.iso_week_key).ok) {
      return err("INVALID_IMPORT_BUNDLE", `Invalid iso_week_key "${s.iso_week_key}"`);
    }
  }

  for (const h of history) {
    if (
      !isPlainRecord(h) ||
      typeof h.day_index !== "number" ||
      !Number.isInteger(h.day_index) ||
      typeof h.slot !== "string" ||
      !VALID_SLOTS.has(h.slot) ||
      typeof h.meal_id !== "string" ||
      h.meal_id.trim().length === 0 ||
      typeof h.flavor_profile !== "string" ||
      typeof h.texture_class !== "string" ||
      typeof h.temp_class !== "string" ||
      !VALID_TEMP_CLASSES.has(h.temp_class) ||
      (h.primary_protein !== undefined && typeof h.primary_protein !== "string") ||
      (h.component_ids !== undefined && !isStringArray(h.component_ids)) ||
      (h.sauce_id !== undefined && typeof h.sauce_id !== "string") ||
      (h.sensory_contrasts_count !== undefined &&
        (typeof h.sensory_contrasts_count !== "number" || h.sensory_contrasts_count < 0))
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid meal_history entry");
    }
  }
  return ok(undefined);
}

function validateActivePlanRecord(planRec: unknown): Result<void> {
  if (planRec === null) {
    return ok(undefined);
  }
  if (
    !isPlainRecord(planRec) ||
    typeof planRec.id !== "string" ||
    planRec.id.trim().length === 0 ||
    typeof planRec.week_key !== "string" ||
    typeof planRec.saved_at_iso !== "string" ||
    !isPlainRecord(planRec.plan)
  ) {
    return err("INVALID_IMPORT_BUNDLE", "Invalid active_plan wrapper fields");
  }
  if (planRec.locked_slots !== undefined && !isStringArray(planRec.locked_slots)) {
    return err("INVALID_IMPORT_BUNDLE", "Invalid active_plan locked_slots");
  }
  if (
    planRec.checked_ingredient_ids !== undefined &&
    !isStringArray(planRec.checked_ingredient_ids)
  ) {
    return err("INVALID_IMPORT_BUNDLE", "Invalid active_plan checked_ingredient_ids");
  }
  if (planRec.price_overrides_egp !== undefined) {
    if (!isPlainRecord(planRec.price_overrides_egp)) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid active_plan price_overrides_egp");
    }
    for (const val of Object.values(planRec.price_overrides_egp)) {
      if (typeof val !== "number" || val < 0) {
        return err("INVALID_IMPORT_BUNDLE", "Invalid price override value in active_plan");
      }
    }
  }

  const plan = planRec.plan;
  if (
    typeof plan.seed !== "number" ||
    !Array.isArray(plan.entries) ||
    !isPlainRecord(plan.economics_summary) ||
    typeof plan.economics_summary.currency !== "string" ||
    !VALID_CURRENCIES.has(plan.economics_summary.currency) ||
    typeof plan.economics_summary.grocery_purchase_cost !== "number" ||
    !Array.isArray(plan.economics_summary.shopping_list)
  ) {
    return err("INVALID_IMPORT_BUNDLE", "Invalid active_plan WeeklyPlanResult payload");
  }

  for (const entry of plan.entries) {
    if (
      !isPlainRecord(entry) ||
      typeof entry.day_index !== "number" ||
      !isPlainRecord(entry.meal) ||
      typeof entry.meal.id !== "string" ||
      typeof entry.meal.slot !== "string" ||
      !VALID_SLOTS.has(entry.meal.slot) ||
      typeof entry.meal.dish_count !== "number" ||
      typeof entry.wave !== "string" ||
      !VALID_WAVES.has(entry.wave) ||
      typeof entry.timing_period !== "string" ||
      typeof entry.effective_assembly_min !== "number" ||
      typeof entry.playability_status !== "string" ||
      !VALID_PLAYABILITY.has(entry.playability_status)
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid active_plan schedule entry");
    }
  }

  for (const item of plan.economics_summary.shopping_list) {
    if (
      !isPlainRecord(item) ||
      typeof item.ingredient_id !== "string" ||
      typeof item.name !== "string" ||
      typeof item.aisle !== "string" ||
      typeof item.currency !== "string" ||
      typeof item.std_pack_g !== "number" ||
      typeof item.packs_to_buy !== "number" ||
      typeof item.estimated_spend !== "number" ||
      typeof item.already_have !== "boolean"
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid active_plan shopping_list item");
    }
  }

  return ok(undefined);
}

/**
 * Normalizes collection arrays deterministically by primary key across adapters and `-0 -> +0`.
 */
export function normalizeSnapshotOrder(snapshot: WorkspaceExportSnapshot): WorkspaceExportSnapshot {
  const cloned = normalizeZeroDeep(structuredClone(snapshot));
  const equipmentCatalog = [...cloned.equipment_catalog].sort((a, b) => compareAscii(a.id, b.id));
  const ingredients = [...cloned.ingredients].sort((a, b) => compareAscii(a.id, b.id));
  const components = [...cloned.components].sort((a, b) => compareAscii(a.id, b.id));
  const meals = [...cloned.meals].sort((a, b) => compareAscii(a.id, b.id));
  const batchSessions = [...cloned.batch_sessions].sort((a, b) => {
    const timeCmp = compareAscii(a.completed_at_iso, b.completed_at_iso);
    return timeCmp !== 0 ? timeCmp : compareAscii(a.session_id, b.session_id);
  });
  const mealHistory = [...cloned.meal_history].sort((a, b) => {
    if (a.day_index !== b.day_index) {
      return a.day_index - b.day_index;
    }
    const slotCmp = compareAscii(a.slot, b.slot);
    return slotCmp !== 0 ? slotCmp : compareAscii(a.meal_id, b.meal_id);
  });

  const activePlan: SavedWeeklyPlanRecord | null = cloned.active_plan
    ? {
        ...cloned.active_plan,
        ...(cloned.active_plan.locked_slots !== undefined
          ? { locked_slots: [...new Set(cloned.active_plan.locked_slots)].sort(compareAscii) }
          : {}),
        ...(cloned.active_plan.checked_ingredient_ids !== undefined
          ? {
              checked_ingredient_ids: [...new Set(cloned.active_plan.checked_ingredient_ids)].sort(
                compareAscii,
              ),
            }
          : {}),
      }
    : null;

  return {
    ...cloned,
    equipment_catalog: equipmentCatalog,
    ingredients,
    components,
    meals,
    active_plan: activePlan,
    batch_sessions: batchSessions,
    meal_history: mealHistory,
    streak_state: {
      ...cloned.streak_state,
      completed_prep_week_keys: [...new Set(cloned.streak_state.completed_prep_week_keys)].sort(
        compareAscii,
      ),
    },
  };
}

/**
 * Validates an untrusted `WorkspaceExportSnapshot` against schema, referential integrity, and anti-feature bans.
 */
export function validateWorkspaceSnapshot(raw: unknown): Result<WorkspaceExportSnapshot> {
  if (!isPlainRecord(raw)) {
    return err("INVALID_IMPORT_BUNDLE", "Workspace snapshot must be a JSON object");
  }
  const banned = findForbiddenAntiFeatureKey(raw);
  if (banned !== null) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Forbidden anti-feature field "${banned}" rejected by Kitchen OS schema guard`,
      { field: banned },
    );
  }
  if (typeof raw.schema_version !== "string") {
    return err("INVALID_IMPORT_BUNDLE", "Missing schema_version string");
  }
  if (raw.schema_version !== "1.0") {
    return err(
      "UNSUPPORTED_SCHEMA_VERSION",
      `Unsupported workspace schema_version "${raw.schema_version}"`,
      { schema_version: raw.schema_version },
    );
  }
  const finiteCheck = assertAllNumbersFinite(raw, "snapshot");
  if (!finiteCheck.ok) {
    return err("INVALID_IMPORT_BUNDLE", finiteCheck.error.message, finiteCheck.error.context);
  }

  if (
    !Array.isArray(raw.equipment_catalog) ||
    !Array.isArray(raw.ingredients) ||
    !Array.isArray(raw.components) ||
    !Array.isArray(raw.meals) ||
    !Array.isArray(raw.batch_sessions) ||
    !Array.isArray(raw.meal_history) ||
    typeof raw.exported_at_iso !== "string" ||
    raw.active_plan === undefined
  ) {
    return err("INVALID_IMPORT_BUNDLE", "Workspace snapshot is missing required top-level tables");
  }

  const profileCheck = validateProfileRecord(raw.profile);
  if (!profileCheck.ok) {
    return profileCheck;
  }
  const streakCheck = validateStreakRecord(raw.streak_state);
  if (!streakCheck.ok) {
    return streakCheck;
  }
  const eqCheck = validateEquipmentCatalogArray(raw.equipment_catalog);
  if (!eqCheck.ok) {
    return eqCheck;
  }
  const catalogCheck = validateCatalogArrays(raw.ingredients, raw.components, raw.meals, false);
  if (!catalogCheck.ok) {
    return catalogCheck;
  }
  const sessionsHistoryCheck = validateBatchSessionsAndHistory(
    raw.batch_sessions,
    raw.meal_history,
  );
  if (!sessionsHistoryCheck.ok) {
    return sessionsHistoryCheck;
  }
  const activePlanCheck = validateActivePlanRecord(raw.active_plan);
  if (!activePlanCheck.ok) {
    return activePlanCheck;
  }

  return ok(normalizeSnapshotOrder(raw as unknown as WorkspaceExportSnapshot));
}

/**
 * Validates an untrusted `RecipeBundle` against schema, referential integrity, and anti-feature bans.
 */
export function validateRecipeBundle(raw: unknown): Result<RecipeBundle> {
  if (!isPlainRecord(raw)) {
    return err("INVALID_IMPORT_BUNDLE", "RecipeBundle must be a JSON object");
  }
  const banned = findForbiddenAntiFeatureKey(raw);
  if (banned !== null) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Forbidden anti-feature field "${banned}" rejected inside RecipeBundle`,
      { field: banned },
    );
  }
  if (
    typeof raw.bundle_version !== "string" ||
    typeof raw.region !== "string" ||
    !Array.isArray(raw.ingredients) ||
    !Array.isArray(raw.components) ||
    !Array.isArray(raw.meals)
  ) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      "RecipeBundle missing bundle_version, region, or entity arrays",
    );
  }
  if (raw.bundle_version !== "1.0") {
    return err("UNSUPPORTED_SCHEMA_VERSION", `Unsupported bundle_version "${raw.bundle_version}"`, {
      bundle_version: raw.bundle_version,
    });
  }

  const finiteCheck = assertAllNumbersFinite(raw, "bundle");
  if (!finiteCheck.ok) {
    return err("INVALID_IMPORT_BUNDLE", finiteCheck.error.message, finiteCheck.error.context);
  }

  if (raw.equipment_catalog !== undefined) {
    if (!Array.isArray(raw.equipment_catalog)) {
      return err("INVALID_IMPORT_BUNDLE", "RecipeBundle equipment_catalog must be an array");
    }
    const eqCheck = validateEquipmentCatalogArray(raw.equipment_catalog);
    if (!eqCheck.ok) {
      return eqCheck;
    }
  }

  const catalogRes = validateCatalogArrays(raw.ingredients, raw.components, raw.meals, true);
  if (!catalogRes.ok) {
    return catalogRes;
  }

  return ok(normalizeZeroDeep(structuredClone(raw as unknown as RecipeBundle)));
}

function canonicalizeValue(value: unknown): unknown {
  if (typeof value === "number") {
    return normalizeZero(value);
  }
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (isPlainRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort(compareAscii)) {
      const entry = value[key];
      if (entry !== undefined) {
        out[key] = canonicalizeValue(entry);
      }
    }
    return out;
  }
  return value;
}

/**
 * Serializes a validated `WorkspaceExportSnapshot` as deterministic canonical JSON (`\n`-terminated).
 */
export function serializeWorkspaceJson(snapshot: WorkspaceExportSnapshot): Result<string> {
  const valid = validateWorkspaceSnapshot(snapshot);
  if (!valid.ok) {
    return valid;
  }
  return ok(`${JSON.stringify(canonicalizeValue(valid.value), null, 2)}\n`);
}

/**
 * Parses and validates canonical workspace JSON backup text.
 */
export function parseWorkspaceJson(jsonText: string): Result<WorkspaceExportSnapshot> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Malformed workspace JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return validateWorkspaceSnapshot(parsed);
}

/**
 * Parses and validates standalone `RecipeBundle` JSON text.
 */
export function parseRecipeBundleJson(jsonText: string): Result<RecipeBundle> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Malformed RecipeBundle JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return validateRecipeBundle(parsed);
}

function formatNum(value: number): string {
  const rounded = normalizeZero(Math.round(value * 100) / 100);
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
    return String(normalizeZero(Math.round(rounded)));
  }
  return rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

/**
 * Exports a deterministic human-readable EN/AR Markdown report (plan, mastery, workarounds, grocery list).
 */
export function exportWorkspaceMarkdown(rawSnapshot: WorkspaceExportSnapshot): Result<string> {
  const valid = validateWorkspaceSnapshot(rawSnapshot);
  if (!valid.ok) {
    return valid;
  }
  const snapshot = valid.value;
  const profile = snapshot.profile;
  const zenMode = Boolean(profile.zen_mode_bool);
  const streak = snapshot.streak_state;
  const eqMap = new Map(snapshot.equipment_catalog.map((item) => [item.id, item]));
  const masteryCounts = profile.mastery_counts ?? {};

  const lines: string[] = [];
  lines.push("# Kitchen OS — Workspace Export");
  lines.push("");
  lines.push(`- Exported At: \`${snapshot.exported_at_iso}\``);
  lines.push(
    `- Currency: \`${profile.currency}\` | Daily Protein Floor: \`${formatNum(profile.daily_protein_floor_g)}g\` | Daily Fat Cap: \`${formatNum(profile.daily_fat_cap_g)}g\` | Weekly Budget Cap: \`${formatNum(profile.weekly_budget_cap)} ${profile.currency}\``,
  );
  lines.push(`- Dessert Slot Timing: \`${profile.dessert_timing ?? "EVENING"}\``);

  const eqLabels = profile.owned_equipment_ids.map((eid) => {
    const eq = eqMap.get(eid);
    if (!eq) {
      return eid;
    }
    return eq.name_ar ? `${eq.name} (${eq.name_ar})` : eq.name;
  });
  lines.push(`- Active Hardware: ${eqLabels.join(", ")}`);
  if (zenMode) {
    lines.push("- Retention View: Zen Mode Active (streak counters hidden)");
  } else {
    lines.push(
      `- Weekly Prep Streak: \`${streak.current_streak_weeks}\` weeks (Best: \`${streak.longest_streak_weeks}\`) | Monthly Freezes Left: \`${streak.freezes_remaining_in_month}\``,
    );
  }
  lines.push("");

  lines.push("## Weekly Plan");
  lines.push("");
  if (snapshot.active_plan === null) {
    lines.push("_No active weekly plan saved._");
    lines.push("");
  } else {
    const planRec = snapshot.active_plan;
    const plan = planRec.plan;
    lines.push(
      `- Week Key: \`${planRec.week_key}\` | Grocery Total: \`${formatNum(plan.economics_summary.grocery_purchase_cost)} ${plan.economics_summary.currency}\``,
    );
    lines.push("");

    const sortedEntries = [...plan.entries].sort((a, b) => {
      if (a.day_index !== b.day_index) {
        return a.day_index - b.day_index;
      }
      const rankDiff = (SLOT_RANK[a.meal.slot] ?? 99) - (SLOT_RANK[b.meal.slot] ?? 99);
      return rankDiff !== 0 ? rankDiff : compareAscii(a.meal.id, b.meal.id);
    });

    for (const [waveId, heading] of [
      ["WAVE_A", "Wave A (Days 1-3)"],
      ["WAVE_B", "Wave B (Days 4-7)"],
    ] as const) {
      lines.push(`### ${heading}`);
      const waveEntries = sortedEntries.filter((e) => e.wave === waveId);
      if (waveEntries.length === 0) {
        lines.push("- _No meals assigned._");
      } else {
        for (const e of waveEntries) {
          const baseTitle = e.meal.name ?? e.meal.id;
          const mTitle = e.meal.name_ar ? `${baseTitle} / ${e.meal.name_ar}` : baseTitle;
          lines.push(
            `- Day ${e.day_index + 1} [${e.meal.slot}] (${e.timing_period}): **${mTitle}** — ${e.effective_assembly_min} min, ${e.meal.dish_count} dish(es) (\`${e.playability_status}\`)`,
          );
        }
      }
      lines.push("");
    }
  }

  lines.push("## Batch Components & Mastery Cards");
  lines.push("");
  for (const comp of snapshot.components) {
    const cCount = masteryCounts[comp.id] ?? 0;
    const prog = getMasteryProgress(comp.id, cCount);
    const badge = `[L${prog.level} ${prog.card_mode}]`;
    const baseTitle = comp.name ?? comp.id;
    const cTitle = comp.name_ar ? `${baseTitle} / ${comp.name_ar}` : baseTitle;
    const cookLabel = cCount === 1 ? "1 cook" : `${cCount} cooks`;
    lines.push(
      `- ${badge} **${cTitle}** (\`${comp.id}\`, ${cookLabel}) — ${comp.role} | Fridge: ${comp.fridge_life_days}d | Active ${comp.active_prep_min}m + Passive ${comp.passive_cook_min}m`,
    );
    for (const wa of comp.workarounds) {
      const noteAr = wa.method_note_ar ? ` / ${wa.method_note_ar}` : "";
      lines.push(
        `  - Workaround (${wa.replaces_cap} -> ${wa.alt_caps.join(" + ")}): ${wa.method_note}${noteAr}`,
      );
    }
  }
  lines.push("");

  lines.push("## Grocery Checklist");
  lines.push("");
  if (
    snapshot.active_plan === null ||
    snapshot.active_plan.plan.economics_summary.shopping_list.length === 0
  ) {
    const byAisle = [...snapshot.ingredients].sort((a, b) => {
      const aisleCmp = compareAscii(a.aisle, b.aisle);
      return aisleCmp !== 0 ? aisleCmp : compareAscii(a.id, b.id);
    });
    for (const ing of byAisle) {
      const ar = ing.name_ar ? ` / ${ing.name_ar}` : "";
      lines.push(
        `- [ ] [${ing.aisle}] **${ing.name}${ar}** — ${ing.std_pack_g}g pack @ ${formatNum(ing.region_price_per_kg)} ${ing.currency ?? "EGP"}/kg`,
      );
    }
  } else {
    const planRec = snapshot.active_plan;
    const checked = new Set(planRec.checked_ingredient_ids ?? []);
    const overrides = planRec.price_overrides_egp ?? {};
    for (const item of planRec.plan.economics_summary.shopping_list) {
      const isChecked = item.already_have || checked.has(item.ingredient_id);
      const box = isChecked ? "x" : " ";
      const ar = item.name_ar ? ` / ${item.name_ar}` : "";
      const overrideVal = overrides[item.ingredient_id];
      const overrideNote =
        overrideVal !== undefined ? ` (override: ${formatNum(overrideVal)} EGP/kg)` : "";
      lines.push(
        `- [${box}] [${item.aisle}] **${item.name}${ar}** — ${item.packs_to_buy} pack(s) x ${item.std_pack_g}g | Est. ${formatNum(item.estimated_spend)} ${item.currency}${overrideNote}`,
      );
    }
  }
  lines.push("");

  return ok(lines.join("\n"));
}

/**
 * Pure helper shared across adapters to toggle an ingredient check on a saved weekly plan.
 */
export function applyShoppingCheckUpdate(
  plan: SavedWeeklyPlanRecord,
  ingredientId: string,
  checked: boolean,
): SavedWeeklyPlanRecord {
  const nextSet = new Set(plan.checked_ingredient_ids ?? []);
  if (checked) {
    nextSet.add(ingredientId);
  } else {
    nextSet.delete(ingredientId);
  }
  return {
    ...structuredClone(plan),
    checked_ingredient_ids: [...nextSet].sort(compareAscii),
  };
}

/**
 * Pure helper shared across adapters to set or clear a local EGP `/kg` price override on a plan.
 */
export function applyPriceOverrideUpdate(
  plan: SavedWeeklyPlanRecord,
  ingredientId: string,
  pricePerKgEgp: number | null,
): Result<SavedWeeklyPlanRecord> {
  const nextPlan = structuredClone(plan);
  const overrides: Record<string, number> = { ...(nextPlan.price_overrides_egp ?? {}) };
  if (pricePerKgEgp === null) {
    delete overrides[ingredientId];
  } else {
    if (!Number.isFinite(pricePerKgEgp) || pricePerKgEgp < 0) {
      return err("INVALID_PRICE", `Invalid EGP override price for "${ingredientId}"`, {
        ingredient_id: ingredientId,
      });
    }
    overrides[ingredientId] = normalizeZero(pricePerKgEgp);
  }
  return ok({
    ...nextPlan,
    price_overrides_egp: overrides,
  });
}

/**
 * Upserts entities by `id` deterministically across both InMemory and Dexie adapters.
 */
export function upsertById<T extends { readonly id: string }>(
  existing: readonly T[],
  incoming: readonly T[],
): readonly T[] {
  const map = new Map<string, T>();
  for (const item of existing) {
    map.set(item.id, structuredClone(item));
  }
  for (const item of incoming) {
    map.set(item.id, structuredClone(item));
  }
  return [...map.values()].sort((a, b) => compareAscii(a.id, b.id));
}
