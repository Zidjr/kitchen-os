import {
  EGYPT_NOV_2026_STAPLE_CATALOG,
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type EquipmentItem,
  type Ingredient,
  type RecipeBundle,
  type Result,
} from "food-core";

const EPS = 1e-6;

/**
 * Canonical Kitchen OS anti-feature keys banned across ingested bundles.
 */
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

const VALID_CAPABILITIES: ReadonlySet<string> = new Set([
  "SEAR_SAUTE",
  "BOIL_SIMMER",
  "DEEP_PAN",
  "COVERED_SKILLET",
  "CHOP_MINCE",
  "PUREE_SOFT",
  "WHIP_EMULSIFY",
  "SMOOTH_EMULSIFY",
  "REFRIGERATION",
  "FREEZER",
  "OVEN_BAKE",
  "DRY_CONVECTION",
  "CRISP_AIR_FRY",
  "BROIL",
  "MICROWAVE_REHEAT",
  "BOIL_WATER_FAST",
  "PRESSURE_COOK",
]);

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
const VALID_IMAGE_SOURCES: ReadonlySet<string> = new Set([
  "cookbook",
  "youtube",
  "web_og",
  "user_photo",
  "blueprint",
]);
const VALID_BLUEPRINT_VESSELS: ReadonlySet<string> = new Set([
  "skillet",
  "pot",
  "bowl",
  "jar",
  "dessert_cup",
  "chopper",
  "plate",
  "pan_lid",
  "mixer",
  "thermos",
]);

export interface MacroChecksumInput {
  readonly protein_g: number;
  readonly carbs_g: number;
  readonly fat_g: number;
  readonly reported_kcal: number;
  readonly tolerance_ratio?: number;
}

export interface MacroChecksumResult {
  readonly expected_kcal: number;
  readonly reported_kcal: number;
  readonly deviation_kcal: number;
  readonly deviation_ratio: number | null;
  readonly tolerance_ratio: number;
  readonly within_tolerance: boolean;
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function normalizeZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCapabilityArray(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => typeof entry === "string" && VALID_CAPABILITIES.has(entry))
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function findForbiddenAntiFeatureKey(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findForbiddenAntiFeatureKey(item);
      if (hit !== null) return hit;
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
    if (hit !== null) return hit;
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
      if (!res.ok) return res;
    }
    return ok(undefined);
  }
  if (isPlainRecord(value)) {
    for (const key of Object.keys(value)) {
      const res = assertAllNumbersFinite(value[key], `${path}.${key}`);
      if (!res.ok) return res;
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

function collectUniqueIds(items: readonly unknown[], label: string): Result<Set<string>> {
  const ids = new Set<string>();
  for (const item of items) {
    if (!isPlainRecord(item) || !isNonEmptyString(item.id)) {
      return err("INVALID_IMPORT_BUNDLE", `Missing valid id in ${label}`);
    }
    if (ids.has(item.id)) {
      return err("DUPLICATE_CATALOG_ID", `Duplicate id "${item.id}" in ${label}`, { id: item.id });
    }
    ids.add(item.id);
  }
  return ok(ids);
}

function validateUsages(
  usages: unknown,
  knownIngredientIds: ReadonlySet<string>,
  ownerId: string,
): Result<void> {
  if (usages === undefined) {
    return ok(undefined);
  }
  if (!Array.isArray(usages)) {
    return err("INVALID_IMPORT_BUNDLE", `Invalid ingredient usages on "${ownerId}"`);
  }
  for (const usage of usages) {
    if (
      !isPlainRecord(usage) ||
      !isNonEmptyString(usage.ingredient_id) ||
      typeof usage.grams_per_serving !== "number" ||
      usage.grams_per_serving <= 0
    ) {
      return err("INVALID_IMPORT_BUNDLE", `Invalid usage entry on "${ownerId}"`);
    }
    if (
      !knownIngredientIds.has(usage.ingredient_id) &&
      !EGYPT_NOV_2026_STAPLE_CATALOG[usage.ingredient_id]
    ) {
      return err(
        "INVALID_IMPORT_BUNDLE",
        `Unknown ingredient_id "${usage.ingredient_id}" referenced by "${ownerId}"`,
        { owner_id: ownerId, ingredient_id: usage.ingredient_id },
      );
    }
  }
  return ok(undefined);
}

function validateWorkarounds(workarounds: unknown, ownerId: string): Result<void> {
  if (!Array.isArray(workarounds)) {
    return err("INVALID_IMPORT_BUNDLE", `Workarounds must be an array on "${ownerId}"`);
  }
  for (const w of workarounds) {
    if (
      !isPlainRecord(w) ||
      typeof w.replaces_cap !== "string" ||
      !VALID_CAPABILITIES.has(w.replaces_cap) ||
      !isCapabilityArray(w.alt_caps) ||
      w.alt_caps.length === 0 ||
      !isNonEmptyString(w.method_note) ||
      typeof w.time_delta_min !== "number" ||
      w.time_delta_min < 0
    ) {
      return err("INVALID_IMPORT_BUNDLE", `Malformed workaround entry on "${ownerId}"`);
    }
    if (w.method_note_ar !== undefined && !isNonEmptyString(w.method_note_ar)) {
      return err("INVALID_IMPORT_BUNDLE", `Empty method_note_ar on workaround for "${ownerId}"`);
    }
  }
  return ok(undefined);
}

function validateRecipeMedia(media: unknown, ownerId: string): Result<void> {
  if (media === undefined) {
    return ok(undefined);
  }
  if (
    !isPlainRecord(media) ||
    typeof media.image_source !== "string" ||
    !VALID_IMAGE_SOURCES.has(media.image_source)
  ) {
    return err("INVALID_IMPORT_BUNDLE", `Invalid media block on "${ownerId}"`, {
      owner_id: ownerId,
    });
  }
  if (media.image_path !== undefined && !isNonEmptyString(media.image_path)) {
    return err("INVALID_IMPORT_BUNDLE", `Empty media.image_path on "${ownerId}"`);
  }
  if (media.blob_key !== undefined && !isNonEmptyString(media.blob_key)) {
    return err("INVALID_IMPORT_BUNDLE", `Empty media.blob_key on "${ownerId}"`);
  }
  if (media.source_ref !== undefined && !isNonEmptyString(media.source_ref)) {
    return err("INVALID_IMPORT_BUNDLE", `Empty media.source_ref on "${ownerId}"`);
  }
  if (
    media.blueprint_vessel !== undefined &&
    (typeof media.blueprint_vessel !== "string" ||
      !VALID_BLUEPRINT_VESSELS.has(media.blueprint_vessel))
  ) {
    return err("INVALID_IMPORT_BUNDLE", `Invalid media.blueprint_vessel on "${ownerId}"`);
  }
  return ok(undefined);
}

function validateEquipmentCatalog(items: readonly unknown[]): Result<void> {
  const eqRes = collectUniqueIds(items, "equipment_catalog");
  if (!eqRes.ok) return eqRes;
  for (const item of items) {
    if (
      !isPlainRecord(item) ||
      !isNonEmptyString(item.name) ||
      typeof item.category !== "string" ||
      !VALID_EQUIPMENT_CATS.has(item.category) ||
      !isCapabilityArray(item.capabilities) ||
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

function validateIngredient(ing: unknown): Result<void> {
  if (
    !isPlainRecord(ing) ||
    !isNonEmptyString(ing.id) ||
    !isNonEmptyString(ing.name) ||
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
    ing.protein_100g > 100 ||
    typeof ing.fat_100g !== "number" ||
    ing.fat_100g < 0 ||
    ing.fat_100g > 100 ||
    ing.protein_100g + ing.fat_100g > 100 + EPS ||
    typeof ing.kcal_100g !== "number" ||
    ing.kcal_100g < 0 ||
    (ing.currency !== undefined &&
      (typeof ing.currency !== "string" || !VALID_CURRENCIES.has(ing.currency))) ||
    (ing.tolerance_g !== undefined && (typeof ing.tolerance_g !== "number" || ing.tolerance_g < 0))
  ) {
    return err("INVALID_INGREDIENT_SPEC", "Invalid ingredient specification in RecipeBundle");
  }
  if (ing.name_ar !== undefined && !isNonEmptyString(ing.name_ar)) {
    return err("INVALID_INGREDIENT_SPEC", `Empty name_ar on ingredient "${String(ing.id)}"`);
  }
  const minTheoreticalKcal = 4 * ing.protein_100g + 9 * ing.fat_100g;
  if (ing.kcal_100g + EPS < minTheoreticalKcal) {
    return err(
      "INVALID_INGREDIENT_SPEC",
      `Ingredient "${ing.id}" kcal_100g (${ing.kcal_100g}) is below 4*P + 9*F (${minTheoreticalKcal.toFixed(2)})`,
      { ingredient_id: ing.id },
    );
  }
  return ok(undefined);
}

/**
 * Verifies reported kcal against theoretical 4*P + 4*C + 9*F energy density within `tolerance_ratio`.
 */
export function checkMacroChecksum(input: MacroChecksumInput): Result<MacroChecksumResult> {
  const tolerance = input.tolerance_ratio ?? 0.15;
  const nums: readonly [number, string][] = [
    [input.protein_g, "protein_g"],
    [input.carbs_g, "carbs_g"],
    [input.fat_g, "fat_g"],
    [input.reported_kcal, "reported_kcal"],
    [tolerance, "tolerance_ratio"],
  ];
  for (const [val, label] of nums) {
    if (!Number.isFinite(val)) {
      return err("NON_FINITE_NUMBER", `${label} must be finite`, { field: label });
    }
    if (val < 0) {
      return err("INVALID_FEATURE_VALUE", `${label} must be non-negative`, { field: label });
    }
  }
  const expected = normalizeZero(4 * input.protein_g + 4 * input.carbs_g + 9 * input.fat_g);
  const reported = normalizeZero(input.reported_kcal);
  const deviationKcal = normalizeZero(Math.abs(reported - expected));
  const deviationRatio = expected > 0 ? deviationKcal / expected : deviationKcal === 0 ? 0 : null;
  const within = deviationKcal <= Math.max(expected * tolerance, EPS);

  return ok({
    expected_kcal: expected,
    reported_kcal: reported,
    deviation_kcal: deviationKcal,
    deviation_ratio: deviationRatio,
    tolerance_ratio: tolerance,
    within_tolerance: within,
  });
}

/**
 * Validates an untrusted JSON value against Kitchen OS `RecipeBundle` (v1.0) schema,
 * macro physics, referential integrity, and anti-feature bans.
 */
export function validateRecipeBundleSchema(raw: unknown): Result<RecipeBundle> {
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
    !isNonEmptyString(raw.bundle_version) ||
    !isNonEmptyString(raw.region) ||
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
    return err("NON_FINITE_NUMBER", finiteCheck.error.message, finiteCheck.error.context);
  }

  if (raw.equipment_catalog !== undefined) {
    if (!Array.isArray(raw.equipment_catalog)) {
      return err("INVALID_IMPORT_BUNDLE", "RecipeBundle equipment_catalog must be an array");
    }
    const eqRes = validateEquipmentCatalog(raw.equipment_catalog);
    if (!eqRes.ok) return eqRes;
  }

  const ingIdsRes = collectUniqueIds(raw.ingredients, "ingredients");
  if (!ingIdsRes.ok) return ingIdsRes;
  const compIdsRes = collectUniqueIds(raw.components, "components");
  if (!compIdsRes.ok) return compIdsRes;
  const mealIdsRes = collectUniqueIds(raw.meals, "meals");
  if (!mealIdsRes.ok) return mealIdsRes;

  for (const ing of raw.ingredients) {
    const ingRes = validateIngredient(ing);
    if (!ingRes.ok) return ingRes;
  }

  for (const comp of raw.components) {
    if (
      !isPlainRecord(comp) ||
      !isNonEmptyString(comp.id) ||
      typeof comp.role !== "string" ||
      !VALID_COMP_ROLES.has(comp.role) ||
      !isCapabilityArray(comp.required_caps) ||
      !isCapabilityArray(comp.accelerator_caps) ||
      typeof comp.active_prep_min !== "number" ||
      comp.active_prep_min < 0 ||
      typeof comp.passive_cook_min !== "number" ||
      comp.passive_cook_min < 0 ||
      typeof comp.fridge_life_days !== "number" ||
      !Number.isInteger(comp.fridge_life_days) ||
      comp.fridge_life_days <= 0 ||
      typeof comp.freezer_safe !== "boolean" ||
      typeof comp.dish_count !== "number" ||
      comp.dish_count < 0
    ) {
      return err("INVALID_IMPORT_BUNDLE", "Invalid batch component in RecipeBundle");
    }
    const waRes = validateWorkarounds(comp.workarounds, comp.id);
    if (!waRes.ok) return waRes;
    const usageRes = validateUsages(comp.ingredient_usages, ingIdsRes.value, comp.id);
    if (!usageRes.ok) return usageRes;
    const mediaRes = validateRecipeMedia(comp.media, comp.id);
    if (!mediaRes.ok) return mediaRes;
  }

  for (const meal of raw.meals) {
    if (
      !isPlainRecord(meal) ||
      !isNonEmptyString(meal.id) ||
      typeof meal.slot !== "string" ||
      !VALID_SLOTS.has(meal.slot) ||
      !Array.isArray(meal.component_ids) ||
      !meal.component_ids.every((cid) => typeof cid === "string") ||
      !isNonEmptyString(meal.flavor_profile) ||
      !isNonEmptyString(meal.texture_class) ||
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
      return err("INVALID_IMPORT_BUNDLE", "Invalid assembly meal in RecipeBundle");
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
    if (meal.required_caps !== undefined && !isCapabilityArray(meal.required_caps)) {
      return err("INVALID_IMPORT_BUNDLE", `Invalid required_caps on meal "${meal.id}"`);
    }
    if (meal.accelerator_caps !== undefined && !isCapabilityArray(meal.accelerator_caps)) {
      return err("INVALID_IMPORT_BUNDLE", `Invalid accelerator_caps on meal "${meal.id}"`);
    }
    if (meal.workarounds !== undefined) {
      const waRes = validateWorkarounds(meal.workarounds, meal.id);
      if (!waRes.ok) return waRes;
    }
    const finisherRes = validateUsages(meal.finisher_usages, ingIdsRes.value, meal.id);
    if (!finisherRes.ok) return finisherRes;
    const mediaRes = validateRecipeMedia(meal.media, meal.id);
    if (!mediaRes.ok) return mediaRes;
  }

  return ok(normalizeZeroDeep(structuredClone(raw as unknown as RecipeBundle)));
}

/**
 * Sorts entity arrays deterministically by ASCII `id` and normalizes `-0 -> +0`.
 */
export function canonicalizeRecipeBundle(bundle: RecipeBundle): RecipeBundle {
  const cloned = normalizeZeroDeep(structuredClone(bundle));
  const equipmentCatalog: readonly EquipmentItem[] | undefined = cloned.equipment_catalog
    ? [...cloned.equipment_catalog].sort((a, b) => compareAscii(a.id, b.id))
    : undefined;
  const ingredients: readonly Ingredient[] = [...cloned.ingredients].sort((a, b) =>
    compareAscii(a.id, b.id),
  );
  const components: readonly BatchComponent[] = [...cloned.components].sort((a, b) =>
    compareAscii(a.id, b.id),
  );
  const meals: readonly AssemblyMeal[] = [...cloned.meals].sort((a, b) => compareAscii(a.id, b.id));

  return {
    bundle_version: cloned.bundle_version,
    region: cloned.region,
    ...(equipmentCatalog !== undefined ? { equipment_catalog: equipmentCatalog } : {}),
    ingredients,
    components,
    meals,
  };
}

/**
 * Validates and serializes a `RecipeBundle` into canonical deterministic `\n`-terminated JSON.
 */
export function serializeCanonicalRecipeBundle(bundle: RecipeBundle): Result<string> {
  const valid = validateRecipeBundleSchema(bundle);
  if (!valid.ok) {
    return valid;
  }
  const canonical = canonicalizeRecipeBundle(valid.value);
  return ok(`${JSON.stringify(canonicalizeValue(canonical), null, 2)}\n`);
}
