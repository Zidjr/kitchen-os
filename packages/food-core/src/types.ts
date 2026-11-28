/**
 * Core domain types for Kitchen OS (`packages/food-core`).
 * Pure TypeScript DTOs aligned with `docs/ARCHITECTURE.md` §2.
 */

export type Capability =
  | "SEAR_SAUTE"
  | "BOIL_SIMMER"
  | "DEEP_PAN"
  | "COVERED_SKILLET"
  | "CHOP_MINCE"
  | "PUREE_SOFT"
  | "WHIP_EMULSIFY"
  | "SMOOTH_EMULSIFY"
  | "REFRIGERATION"
  | "FREEZER"
  | "OVEN_BAKE"
  | "DRY_CONVECTION"
  | "CRISP_AIR_FRY"
  | "BROIL"
  | "MICROWAVE_REHEAT"
  | "BOIL_WATER_FAST"
  | "PRESSURE_COOK";

export type EquipmentCategory = "HEAT" | "VESSEL" | "PREP" | "COLD";

export interface EquipmentItem {
  readonly id: string;
  readonly name: string;
  readonly name_ar?: string;
  readonly category: EquipmentCategory;
  readonly capabilities: readonly Capability[];
  readonly heat_lanes: number;
  readonly est_price_egp?: number;
}

export interface Workaround {
  readonly replaces_cap: Capability;
  readonly alt_caps: readonly Capability[];
  readonly method_note: string;
  readonly method_note_ar?: string;
  readonly time_delta_min: number;
}

export type ComponentRole = "PROTEIN" | "GRAIN" | "SAUCE";

export interface IngredientUsage {
  readonly ingredient_id: string;
  readonly grams_per_serving: number;
}

export interface BatchComponent {
  readonly id: string;
  readonly role: ComponentRole;
  readonly primary_protein?: string;
  readonly required_caps: readonly Capability[];
  readonly accelerator_caps: readonly Capability[];
  readonly workarounds: readonly Workaround[];
  readonly active_prep_min: number;
  readonly passive_cook_min: number;
  readonly fridge_life_days: number;
  readonly freezer_safe: boolean;
  readonly dish_count: number;
  readonly ingredient_usages?: readonly IngredientUsage[];
}

export type MealSlot = "BREAKFAST" | "LUNCH" | "DINNER" | "DESSERT";
export type TempClass = "HOT" | "WARM" | "COLD" | "MIXED";

export interface AssemblyMeal {
  readonly id: string;
  readonly slot: MealSlot;
  readonly component_ids: readonly string[];
  readonly sauce_id?: string;
  readonly primary_protein?: string;
  readonly flavor_profile: string;
  readonly texture_class: string;
  readonly temp_class: TempClass;
  readonly sensory_contrasts_count: number;
  readonly assembly_min: number;
  readonly dish_count: number;
  readonly no_chop_eligible: boolean;
  readonly required_caps?: readonly Capability[];
  readonly accelerator_caps?: readonly Capability[];
  readonly workarounds?: readonly Workaround[];
  readonly finisher_usages?: readonly IngredientUsage[];
}

export type PlayabilityStatus = "UNLOCKED" | "WORKAROUND_UNLOCKED" | "LOCKED";

export interface PlayabilityEvaluation {
  readonly target_id: string;
  readonly status: PlayabilityStatus;
  readonly missing_caps: readonly Capability[];
  readonly applied_workarounds: readonly Workaround[];
  readonly matched_accelerators: readonly Capability[];
  readonly workaround_time_delta_min: number;
}

export interface DerivedLoadout {
  readonly owned_equipment_ids: readonly string[];
  readonly capabilities: readonly Capability[];
  readonly total_heat_lanes: number;
}

export interface SingleUpgradePreview {
  readonly missing_cap: Capability;
  readonly recommended_equipment: EquipmentItem | null;
  readonly candidate_equipment_ids: readonly string[];
  readonly unlocked_target_ids: readonly string[];
  readonly workaround_upgrade_ids: readonly string[];
}

export interface EquipmentUnlockSimulation {
  readonly equipment: EquipmentItem;
  readonly newly_unlocked_component_ids: readonly string[];
  readonly newly_unlocked_meal_ids: readonly string[];
  readonly upgraded_component_ids: readonly string[];
  readonly upgraded_meal_ids: readonly string[];
  readonly accelerated_component_ids: readonly string[];
}

export type BoredomFeatureKey =
  "recipe_id" | "flavor_profile" | "texture_class" | "primary_protein" | "temp_class";

export interface MealHistoryEntry {
  readonly day_index: number;
  readonly slot: MealSlot;
  readonly meal_id: string;
  readonly flavor_profile: string;
  readonly texture_class: string;
  readonly temp_class: TempClass;
  readonly primary_protein?: string;
}

export type CooldownViolationType = "DINNER_EXACT_REPEAT" | "FLAVOR_CONSECUTIVE_REPEAT";

export interface CooldownViolation {
  readonly type: CooldownViolationType;
  readonly meal_id: string;
  readonly flavor_profile?: string;
  readonly conflicting_day_index: number;
  readonly conflicting_slot: MealSlot;
  readonly days_since: number;
  readonly min_required_gap_days: number;
}

export type BoredomFeatureBreakdown = Readonly<Record<BoredomFeatureKey, number>>;

export interface BoredomEvaluation {
  readonly meal_id: string;
  readonly day_index: number;
  readonly slot: MealSlot;
  readonly alpha_m: number;
  readonly raw_penalty: number;
  readonly sensory_bonus: number;
  readonly total_penalty: number;
  readonly feature_contributions: BoredomFeatureBreakdown;
  readonly cooldown_violations: readonly CooldownViolation[];
  readonly blocked: boolean;
  readonly meets_sensory_complexity_target: boolean;
}

export interface ScheduledMealEntry {
  readonly day_index: number;
  readonly meal: AssemblyMeal;
}

export interface ScheduleBoredomSummary {
  readonly evaluations: readonly BoredomEvaluation[];
  readonly max_dinner_raw_penalty: number;
  readonly max_dinner_total_penalty: number;
  readonly max_total_penalty: number;
  readonly blocked_count: number;
  readonly all_dinners_under_half: boolean;
}

export type CurrencyCode = "EGP" | "USD" | "EUR";

export type ShelfType = "PERISHABLE" | "STABLE";

export type ShoppingAisle =
  "PRODUCE" | "DAIRY_AND_EGGS" | "MEAT_POULTRY_FISH" | "PANTRY_DRY_GOODS" | "SPICES_AND_OILS";

export interface Ingredient {
  readonly id: string;
  readonly name: string;
  readonly name_ar?: string;
  readonly shelf_type: ShelfType;
  readonly aisle: ShoppingAisle;
  readonly std_pack_g: number;
  readonly region_price_per_kg: number;
  readonly currency?: CurrencyCode;
  readonly protein_100g: number;
  readonly fat_100g: number;
  readonly kcal_100g: number;
  readonly tolerance_g?: number;
}

export interface UserProfile {
  readonly owned_equipment_ids: readonly string[];
  readonly daily_protein_floor_g: number;
  readonly daily_fat_cap_g: number;
  readonly weekly_budget_cap: number;
  readonly currency: CurrencyCode;
  readonly tolerance_g?: number;
}

export interface IngredientProteinEconomics {
  readonly ingredient_id: string;
  readonly name: string;
  readonly name_ar?: string;
  readonly currency: CurrencyCode;
  readonly price_per_kg: number;
  readonly pack_price: number;
  readonly protein_per_pack_g: number;
  readonly cost_per_30g_protein: number | null;
  readonly fat_per_30g_protein_g: number | null;
  readonly kcal_per_30g_protein: number | null;
}

export interface IngredientTotalUsage {
  readonly ingredient_id: string;
  readonly grams: number;
  readonly consumed_cost: number;
}

export interface MealEconomicsEvaluation {
  readonly meal_id: string;
  readonly slot: MealSlot;
  readonly currency: CurrencyCode;
  readonly protein_g: number;
  readonly fat_g: number;
  readonly kcal: number;
  readonly consumed_cost: number;
  readonly ingredients: readonly IngredientTotalUsage[];
}

export interface DailyEconomicsSummary {
  readonly day_index: number;
  readonly meal_count: number;
  readonly protein_g: number;
  readonly fat_g: number;
  readonly kcal: number;
  readonly consumed_cost: number;
  readonly meets_protein_floor: boolean;
  readonly within_fat_cap: boolean;
  readonly protein_deficit_g: number;
  readonly fat_excess_g: number;
  readonly meals: readonly MealEconomicsEvaluation[];
}

export interface ShoppingListItem {
  readonly ingredient_id: string;
  readonly name: string;
  readonly name_ar?: string;
  readonly aisle: ShoppingAisle;
  readonly shelf_type: ShelfType;
  readonly currency: CurrencyCode;
  readonly std_pack_g: number;
  readonly pack_price: number;
  readonly total_raw_grams: number;
  readonly adjusted_grams: number;
  readonly tolerance_delta_g: number;
  readonly meal_use_count: number;
  readonly raw_packs: number;
  readonly adjusted_packs: number;
  readonly already_have: boolean;
  readonly packs_to_buy: number;
  readonly raw_leftover_g: number;
  readonly adjusted_leftover_g: number;
  readonly raw_waste_g: number;
  readonly adjusted_waste_g: number;
  readonly tolerance_waste_saved_g: number;
  readonly unpooled_raw_waste_g: number;
  readonly consumed_cost: number;
  readonly estimated_spend: number;
  readonly perishable_overlap_ok: boolean;
}

export interface PlanEconomicsInput {
  readonly entries: readonly ScheduledMealEntry[];
  readonly profile: UserProfile;
  readonly componentsById: ReadonlyMap<string, BatchComponent>;
  readonly ingredientsById: ReadonlyMap<string, Ingredient>;
  readonly already_have_ingredient_ids?: readonly string[];
  readonly apply_tolerance?: boolean;
  readonly fx_rates?: Readonly<Record<CurrencyCode, number>>;
}

export interface PlanEconomicsSummary {
  readonly currency: CurrencyCode;
  readonly daily_summaries: readonly DailyEconomicsSummary[];
  readonly total_protein_g: number;
  readonly total_fat_g: number;
  readonly total_kcal: number;
  readonly days_meeting_protein_floor: number;
  readonly days_within_fat_cap: number;
  readonly total_consumed_cost: number;
  readonly grocery_purchase_cost: number;
  readonly weekly_budget_cap: number;
  readonly budget_delta: number;
  readonly within_budget: boolean;
  readonly package_waste_raw_g: number;
  readonly package_waste_adjusted_g: number;
  readonly tolerance_waste_saved_g: number;
  readonly unpooled_package_waste_raw_g: number;
  readonly waste_avoided_g: number;
  readonly all_perishables_overlap_ok: boolean;
  readonly flagged_single_use_perishable_ids: readonly string[];
  readonly shopping_list: readonly ShoppingListItem[];
}

export type DomainErrorCode =
  | "UNKNOWN_EQUIPMENT_ID"
  | "DUPLICATE_CATALOG_ID"
  | "INVALID_HEAT_LANES"
  | "INVALID_PRICE"
  | "UNKNOWN_COMPONENT_ID"
  | "EMPTY_ALT_CAPS"
  | "NON_FINITE_NUMBER"
  | "INVALID_DAY_INDEX"
  | "INVALID_FEATURE_VALUE"
  | "DUPLICATE_SLOT_ASSIGNMENT"
  | "UNKNOWN_INGREDIENT_ID"
  | "INVALID_INGREDIENT_SPEC"
  | "INVALID_QUANTITY"
  | "INVALID_FX_RATE"
  | "INVALID_PROFILE_TARGET";

export interface DomainError {
  readonly code: DomainErrorCode;
  readonly message: string;
  readonly context?: Record<string, string | number>;
}

export type Result<T, E = DomainError> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err(
  code: DomainErrorCode,
  message: string,
  context?: Record<string, string | number>,
): Result<never, DomainError> {
  return {
    ok: false,
    error: context === undefined ? { code, message } : { code, message, context },
  };
}
