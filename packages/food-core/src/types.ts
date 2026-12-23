/**
 * Kitchen OS V2 — Pure Domain Types (`packages/food-core`).
 * Clean, human-centered model with real buying units & honest range pricing.
 */

export type Language = "ar" | "en";
export type CurrencyCode = "EGP" | "USD" | "EUR";
export type GoalType = "cut" | "lean_bulk" | "maintain" | "custom";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "athlete";
export type PriceMode = "local_market" | "supermarket" | "hidden";

export type GearTag = "stovetop" | "air_fryer" | "oven" | "microwave" | "blender" | "no_cook";

export type RecipeCategory = "breakfast" | "main" | "snack" | "sweet";
export type MealSlotType = "breakfast" | "lunch" | "dinner" | "snack" | "sweet";

export type Aisle = "meat" | "dairy" | "produce" | "pantry" | "spices";
export type ShelfType = "fresh" | "pantry";

/**
 * How a real human actually buys this item at the market / supermarket.
 * - weight_kg: bought by kg / ½ kg / ¼ kg (chicken, beef, rice, produce, Quraish)
 * - count_pack: bought individually or in a standard count pack (e.g. eggs: 1 egg = 55g, carton = 30 eggs)
 * - unit_item: bought by can, cup, liter, pack, bottle, jar, loaf, tub
 */
export type BuyUnitKind = "weight_kg" | "count_pack" | "unit_item";

export interface PurchaseSpec {
  readonly kind: BuyUnitKind;
  /** Grams per single piece/unit (e.g. 55g per egg, 140g per tuna can, 1000g per 1L milk, 1000g per kg) */
  readonly unit_g: number;
  /** Standard retail pack in pieces/units (e.g. 30 for egg carton, 1 for 1 tuna can or 1L milk) */
  readonly pack_units: number;
  /** Human singular unit label (e.g. "بيضة" / "egg", "علبة" / "can", "لتر" / "L", "كيلو" / "kg") */
  readonly unit_label_ar: string;
  readonly unit_label_en: string;
  /** Human retail pack label for pricing (e.g. "طبق ٣٠ بيضة" / "30-egg carton", "علبة" / "can", "كيلو" / "kg") */
  readonly price_unit_ar: string;
  readonly price_unit_en: string;
  /** If true, this is a multi-week pantry staple (oil, honey, whey tub, cocoa) excluded from weekly fresh checkout by default */
  readonly is_pantry_staple?: boolean;
}

export interface Ingredient {
  readonly id: string;
  readonly name_ar: string;
  readonly name_en: string;
  readonly aisle: Aisle;
  readonly shelf: ShelfType;
  readonly purchase: PurchaseSpec;
  /** Honest Egypt market price range per `price_unit` (local market low vs supermarket/Talabat Mart high) */
  readonly price_low_egp: number;
  readonly price_high_egp: number;
  readonly kcal_100g: number;
  readonly protein_100g: number;
  readonly carbs_100g: number;
  readonly fat_100g: number;
}

export interface RecipeIngredient {
  readonly ingredient_id: string;
  readonly grams: number;
  readonly note_ar?: string;
  readonly note_en?: string;
}

export interface RecipeStep {
  readonly text_ar: string;
  readonly text_en: string;
  readonly timer_sec?: number;
}

export interface Recipe {
  readonly id: string;
  readonly name_ar: string;
  readonly name_en: string;
  readonly subtitle_ar?: string;
  readonly subtitle_en?: string;
  readonly category: RecipeCategory;
  readonly gear: readonly GearTag[];
  readonly prep_min: number;
  readonly cook_min: number;
  readonly batch_yield_servings: number;
  readonly fridge_days: number;
  readonly image_path?: string;
  readonly photo_blob_key?: string;
  readonly is_custom?: boolean;
  readonly tags: readonly string[];
  readonly ingredients: readonly RecipeIngredient[];
  readonly steps: readonly RecipeStep[];
}

export interface MealPack {
  readonly id: string;
  readonly name_ar: string;
  readonly name_en: string;
  readonly tagline_ar: string;
  readonly tagline_en: string;
  readonly badge_ar: string;
  readonly badge_en: string;
  readonly target_goal: GoalType;
  readonly required_gear: readonly GearTag[];
  readonly hero_image: string;
  readonly recipe_ids: readonly string[];
  readonly highlights_ar: readonly string[];
  readonly highlights_en: readonly string[];
}

export interface BiometricsInput {
  readonly sex: "male" | "female";
  readonly age: number;
  readonly weight_kg: number;
  readonly height_cm: number;
  readonly activity: ActivityLevel;
  readonly goal: Exclude<GoalType, "custom">;
}

export interface MacroTargets {
  readonly calories: number;
  readonly protein_g: number;
  readonly carbs_g: number;
  readonly fat_g: number;
}

export interface UserProfile {
  readonly name?: string;
  readonly goal: GoalType;
  readonly calories_target: number;
  readonly protein_target_g: number;
  readonly carbs_target_g: number;
  readonly fat_target_g: number;
  readonly weekly_budget_egp: number;
  readonly currency: CurrencyCode;
  readonly price_mode: PriceMode;
  readonly meals_per_day: 2 | 3 | 4 | 5;
  readonly include_sweet_slot: boolean;
  readonly owned_gear: readonly GearTag[];
  readonly dislikes: readonly string[];
  readonly language: Language;
  readonly onboarded: boolean;
  readonly tutorial_seen?: boolean;
}

export interface PlannedMealSlot {
  readonly id: string;
  readonly slot_type: MealSlotType;
  readonly recipe_id: string;
  readonly servings: number;
  readonly locked: boolean;
  readonly eaten: boolean;
  readonly batch_group_id?: string;
}

export interface DayPlan {
  readonly day_index: number; // 0 = Saturday .. 6 = Friday (MENA week)
  readonly slots: readonly PlannedMealSlot[];
}

export interface WeeklyPlan {
  readonly id: string;
  readonly created_at: string;
  readonly pack_id?: string;
  readonly days: readonly DayPlan[];
}

export interface PriceRange {
  readonly low_egp: number;
  readonly high_egp: number;
  readonly is_exact: boolean;
}

export interface MacroTotals {
  readonly kcal: number;
  readonly protein_g: number;
  readonly carbs_g: number;
  readonly fat_g: number;
  readonly cost_egp: number;
  readonly cost_low_egp: number;
  readonly cost_high_egp: number;
}

export interface DayMacroSummary {
  readonly planned: MacroTotals;
  readonly eaten: MacroTotals;
}

export interface SwapCandidate {
  readonly recipe: Recipe;
  readonly suggested_servings: number;
  readonly macros: MacroTotals;
  readonly marginal_cost_egp: number;
  readonly shares_ingredients: boolean;
  readonly is_quick: boolean;
}

export interface ShoppingItem {
  readonly ingredient_id: string;
  readonly name_ar: string;
  readonly name_en: string;
  readonly aisle: Aisle;
  readonly shelf: ShelfType;
  readonly is_pantry_staple: boolean;
  readonly total_grams: number;
  /** Human-readable shopping quantity (e.g. "24 بيضة (أقل من طبق)" / "3 علب" / "1 كيلو") */
  readonly buy_display_ar: string;
  readonly buy_display_en: string;
  /** Number of price units to purchase (e.g. 1 carton, 3 cans, 1.0 kg) */
  readonly price_units_qty: number;
  readonly price_unit_ar: string;
  readonly price_unit_en: string;
  /** Current unit price (user override if set, else market estimate midpoint) */
  readonly unit_price_egp: number;
  readonly unit_price_low_egp: number;
  readonly unit_price_high_egp: number;
  readonly has_user_price: boolean;
  readonly total_cost_low_egp: number;
  readonly total_cost_high_egp: number;
  readonly total_cost_egp: number;
  readonly checked: boolean;
  readonly used_in_meals: number;
}

export interface PrepBatchTask {
  readonly recipe_id: string;
  readonly name_ar: string;
  readonly name_en: string;
  readonly total_servings: number;
  readonly containers_count: number;
  readonly day_indices: readonly number[];
  readonly total_time_min: number;
  readonly image_path?: string;
  readonly ingredients_summary: readonly {
    readonly ingredient_id: string;
    readonly name_ar: string;
    readonly name_en: string;
    readonly total_grams: number;
    readonly human_qty_ar: string;
    readonly human_qty_en: string;
  }[];
}

export interface GrocerySummary {
  readonly items: readonly ShoppingItem[];
  readonly pantry_items: readonly ShoppingItem[];
  readonly prep_tasks: readonly PrepBatchTask[];
  /** Fresh weekly checkout estimate (excludes long-term pantry bottles/tubs already stocked) */
  readonly to_buy_low_egp: number;
  readonly to_buy_high_egp: number;
  readonly to_buy_egp: number;
  readonly total_low_egp: number;
  readonly total_high_egp: number;
  readonly already_have_savings_egp: number;
  readonly item_count: number;
  readonly checked_count: number;
  readonly user_priced_count: number;
}

export interface WorkspaceBackupV2 {
  readonly schema_version: "2.0";
  readonly exported_at: string;
  readonly profile: UserProfile;
  readonly custom_recipes: readonly Recipe[];
  /** User-entered prices keyed by ingredient_id, stored per natural `price_unit` (e.g. EGP per 30-egg carton, per can, per kg) */
  readonly price_overrides_egp: Readonly<Record<string, number>>;
  readonly checked_ingredient_ids: readonly string[];
  readonly active_plan: WeeklyPlan | null;
}
