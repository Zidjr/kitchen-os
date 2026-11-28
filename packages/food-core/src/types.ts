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
  | "DUPLICATE_SLOT_ASSIGNMENT";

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
