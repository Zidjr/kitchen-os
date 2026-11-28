import {
  EGYPT_NOV_2026_STAPLE_CATALOG,
  calculateMealEconomics,
  deriveLoadout,
  err,
  evaluateComponentPlayability,
  evaluateMealPlayability,
  generateWeeklyPlan,
  isDessertSlotCompliant,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
  type EquipmentItem,
  type Ingredient,
  type MealSlot,
  type PlayabilityStatus,
  type RecipeBundle,
  type Result,
  type UserProfile,
} from "food-core";

export const DEFAULT_CONSTRAINED_LOADOUT_IDS: readonly string[] = [
  "single_hotplate",
  "deep_nonstick_pan",
  "electric_chopper",
  "hand_mixer",
  "fridge_freezer",
];

export const DEFAULT_CONSTRAINED_EQUIPMENT: readonly EquipmentItem[] = [
  {
    id: "single_hotplate",
    name: "Single Electric Hotplate",
    name_ar: "شعلة كهرباء واحدة",
    category: "HEAT",
    capabilities: ["SEAR_SAUTE", "BOIL_SIMMER"],
    heat_lanes: 1,
    est_price_egp: 900,
  },
  {
    id: "deep_nonstick_pan",
    name: "Deep Non-Stick Pan with Lid",
    name_ar: "طاسة غويطة تيفال بغطاء",
    category: "VESSEL",
    capabilities: ["DEEP_PAN", "COVERED_SKILLET"],
    heat_lanes: 0,
    est_price_egp: 650,
  },
  {
    id: "electric_chopper",
    name: "Electric Chopper",
    name_ar: "كبة كهرباء",
    category: "PREP",
    capabilities: ["CHOP_MINCE", "PUREE_SOFT"],
    heat_lanes: 0,
    est_price_egp: 1100,
  },
  {
    id: "hand_mixer",
    name: "Hand Mixer",
    name_ar: "مضرب بيض كهربائي",
    category: "PREP",
    capabilities: ["WHIP_EMULSIFY"],
    heat_lanes: 0,
    est_price_egp: 950,
  },
  {
    id: "fridge_freezer",
    name: "Fridge + Freezer",
    name_ar: "ثلاجة وفريزر",
    category: "COLD",
    capabilities: ["REFRIGERATION", "FREEZER"],
    heat_lanes: 0,
    est_price_egp: 0,
  },
  {
    id: "kettle",
    name: "Electric Kettle",
    name_ar: "كاتل مياه",
    category: "HEAT",
    capabilities: ["BOIL_WATER_FAST"],
    heat_lanes: 1,
    est_price_egp: 650,
  },
  {
    id: "air_fryer",
    name: "Air Fryer",
    name_ar: "إير فراير",
    category: "HEAT",
    capabilities: ["DRY_CONVECTION", "CRISP_AIR_FRY"],
    heat_lanes: 1,
    est_price_egp: 3200,
  },
  {
    id: "oven",
    name: "Standard Oven",
    name_ar: "فرن تقليدي",
    category: "HEAT",
    capabilities: ["OVEN_BAKE", "BROIL"],
    heat_lanes: 1,
    est_price_egp: 7500,
  },
  {
    id: "microwave",
    name: "Microwave",
    name_ar: "ميكروويف",
    category: "HEAT",
    capabilities: ["MICROWAVE_REHEAT"],
    heat_lanes: 1,
    est_price_egp: 4200,
  },
];

export interface BundleAuditOptions {
  readonly owned_equipment_ids?: readonly string[];
  readonly require_arabic_copy?: boolean;
  readonly check_weekly_plan?: boolean;
}

export interface MealAuditEntry {
  readonly meal_id: string;
  readonly slot: MealSlot;
  readonly status: PlayabilityStatus;
  readonly effective_assembly_min: number;
  readonly protein_g: number;
  readonly fat_g: number;
  readonly kcal: number;
  readonly cost_egp: number;
}

export interface BundleDomainAuditReport {
  readonly meal_count: number;
  readonly component_count: number;
  readonly ingredient_count: number;
  readonly slot_counts: Readonly<Record<MealSlot, number>>;
  readonly locked_meal_ids: readonly string[];
  readonly workaround_meal_ids: readonly string[];
  readonly compliant_dessert_ids: readonly string[];
  readonly non_compliant_dessert_ids: readonly string[];
  readonly missing_arabic_ids: readonly string[];
  readonly meal_reports: Readonly<Record<string, MealAuditEntry>>;
  readonly weekly_plan_ok: boolean;
}

function hasText(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function collectMissingArabicIds(bundle: RecipeBundle): string[] {
  const missing: string[] = [];
  for (const ing of bundle.ingredients) {
    if (!hasText(ing.name_ar)) missing.push(ing.id);
  }
  for (const comp of bundle.components) {
    if (!hasText(comp.name_ar)) {
      missing.push(comp.id);
    } else if (comp.workarounds.some((w) => !hasText(w.method_note_ar))) {
      missing.push(`${comp.id}:workaround`);
    }
  }
  for (const meal of bundle.meals) {
    if (!hasText(meal.name_ar)) {
      missing.push(meal.id);
    } else if ((meal.workarounds ?? []).some((w) => !hasText(w.method_note_ar))) {
      missing.push(`${meal.id}:workaround`);
    }
  }
  return missing;
}

const POULTRY_FISH_PROTEINS: ReadonlySet<string> = new Set([
  "CHICKEN",
  "POULTRY",
  "TURKEY",
  "DUCK",
  "FISH",
  "SALMON",
  "SEAFOOD",
  "SHRIMP",
  "TUNA",
]);

function getMaxFridgeLifeDays(
  comp: BatchComponent,
  ingredientsById: ReadonlyMap<string, Ingredient>,
): number {
  if (comp.role === "SAUCE") {
    return 5;
  }
  const hasPoultryFishPrimary =
    comp.primary_protein !== undefined &&
    POULTRY_FISH_PROTEINS.has(comp.primary_protein.trim().toUpperCase());
  const hasPerishableMeatFishIngredient = (comp.ingredient_usages ?? []).some((usage) => {
    const ing = ingredientsById.get(usage.ingredient_id);
    return (
      ing !== undefined && ing.shelf_type === "PERISHABLE" && ing.aisle === "MEAT_POULTRY_FISH"
    );
  });
  return hasPoultryFishPrimary || hasPerishableMeatFishIngredient ? 3 : 4;
}

function getMealOwnDeltaMin(meal: AssemblyMeal, userCaps: ReadonlySet<Capability>): Result<number> {
  const evalRes = evaluateComponentPlayability(
    {
      id: meal.id,
      role: "PROTEIN",
      required_caps: meal.required_caps ?? [],
      accelerator_caps: meal.accelerator_caps ?? [],
      workarounds: meal.workarounds ?? [],
      active_prep_min: meal.assembly_min,
      passive_cook_min: 0,
      fridge_life_days: 1,
      freezer_safe: false,
      dish_count: meal.dish_count,
    },
    userCaps,
  );
  if (!evalRes.ok) return evalRes;
  return ok(evalRes.value.workaround_time_delta_min);
}

/**
 * Audits a validated `RecipeBundle` against Kitchen OS equipment, shelf-life, sensory,
 * dessert macro/time invariants, bilingual EN/AR completeness, and optional 7-day plan feasibility.
 */
export function auditRecipeBundleDomain(
  bundle: RecipeBundle,
  options: BundleAuditOptions = {},
): Result<BundleDomainAuditReport> {
  const requireArabic = options.require_arabic_copy ?? true;
  const checkWeeklyPlan = options.check_weekly_plan ?? false;
  const ownedEquipmentIds = options.owned_equipment_ids ?? DEFAULT_CONSTRAINED_LOADOUT_IDS;
  const equipmentCatalog = bundle.equipment_catalog ?? DEFAULT_CONSTRAINED_EQUIPMENT;

  const loadoutRes = deriveLoadout(ownedEquipmentIds, equipmentCatalog);
  if (!loadoutRes.ok) return loadoutRes;
  const userCaps = new Set<Capability>(loadoutRes.value.capabilities);

  const ingredientsById = new Map<string, Ingredient>(
    Object.entries(EGYPT_NOV_2026_STAPLE_CATALOG),
  );
  for (const ing of bundle.ingredients) {
    ingredientsById.set(ing.id, ing);
  }
  const componentsById = new Map<string, BatchComponent>(bundle.components.map((c) => [c.id, c]));

  for (const comp of bundle.components) {
    const maxLife = getMaxFridgeLifeDays(comp, ingredientsById);
    if (comp.fridge_life_days <= 0 || comp.fridge_life_days > maxLife) {
      return err(
        "INVALID_IMPORT_BUNDLE",
        `Component "${comp.id}" fridge_life_days (${comp.fridge_life_days}) exceeds ${maxLife}d safety limit`,
        { component_id: comp.id },
      );
    }
  }

  const slotCounts: Record<MealSlot, number> = {
    BREAKFAST: 0,
    LUNCH: 0,
    DINNER: 0,
    DESSERT: 0,
  };
  const lockedMealIds: string[] = [];
  const workaroundMealIds: string[] = [];
  const compliantDessertIds: string[] = [];
  const nonCompliantDessertIds: string[] = [];
  const mealReports: Record<string, MealAuditEntry> = {};
  const structuralFailures: string[] = [];

  for (const meal of bundle.meals) {
    slotCounts[meal.slot] += 1;

    const playRes = evaluateMealPlayability(meal, componentsById, userCaps);
    if (!playRes.ok) return playRes;

    const deltaRes = getMealOwnDeltaMin(meal, userCaps);
    if (!deltaRes.ok) return deltaRes;
    const effMin = meal.assembly_min + deltaRes.value;
    const econRes = calculateMealEconomics(meal, componentsById, ingredientsById, "EGP");
    if (!econRes.ok) return econRes;

    mealReports[meal.id] = {
      meal_id: meal.id,
      slot: meal.slot,
      status: playRes.value.status,
      effective_assembly_min: effMin,
      protein_g: econRes.value.protein_g,
      fat_g: econRes.value.fat_g,
      kcal: econRes.value.kcal,
      cost_egp: econRes.value.consumed_cost,
    };

    if (playRes.value.status === "LOCKED") {
      lockedMealIds.push(meal.id);
    } else if (playRes.value.status === "WORKAROUND_UNLOCKED") {
      workaroundMealIds.push(meal.id);
    }

    if (meal.sensory_contrasts_count < 3) {
      structuralFailures.push(`${meal.id}: sensory_contrasts_count < 3`);
    }
    if (meal.dish_count > 2) {
      structuralFailures.push(`${meal.id}: dish_count (${meal.dish_count}) > 2`);
    }
    if (effMin > 10) {
      structuralFailures.push(`${meal.id}: effective_assembly_min (${effMin}) > 10`);
    }

    if (meal.slot === "DESSERT") {
      const dessertRes = isDessertSlotCompliant(meal, componentsById, ingredientsById, userCaps);
      if (!dessertRes.ok) return dessertRes;
      if (dessertRes.value) {
        compliantDessertIds.push(meal.id);
      } else {
        nonCompliantDessertIds.push(meal.id);
      }
    }
  }

  const missingArabicIds = collectMissingArabicIds(bundle);

  if (lockedMealIds.length > 0) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Unplayable LOCKED meals under constrained kitchen loadout: ${lockedMealIds.join(", ")}`,
    );
  }
  if (nonCompliantDessertIds.length > 0) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Non-compliant DESSERT meals (must be no-bake <=5m, 150-300 kcal, >=20g P, <=6g F): ${nonCompliantDessertIds.join(", ")}`,
    );
  }
  if (structuralFailures.length > 0) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Domain invariant violation(s): ${structuralFailures.join("; ")}`,
    );
  }
  if (requireArabic && missingArabicIds.length > 0) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Missing Arabic EN/AR bilingual labels for: ${missingArabicIds.join(", ")}`,
    );
  }

  let weeklyPlanOk = false;
  if (checkWeeklyPlan) {
    const profile: UserProfile = {
      owned_equipment_ids: ownedEquipmentIds,
      daily_protein_floor_g: 120,
      daily_fat_cap_g: 55,
      weekly_budget_cap: 1200,
      currency: "EGP",
      dessert_timing: "EVENING",
      weekday_day_indices: [0, 1, 2, 3, 4],
      prep_days: [0, 3],
      tolerance_g: 10,
    };
    const planRes = generateWeeklyPlan({
      profile,
      equipment_catalog: equipmentCatalog,
      ingredients: [...ingredientsById.values()],
      components: bundle.components,
      meals: bundle.meals,
      seed: 20261128,
    });
    if (!planRes.ok) {
      return err(
        "INFEASIBLE_SCHEDULE",
        `Bundle failed 7-day weekly plan feasibility check: ${planRes.error.message}`,
        planRes.error.context,
      );
    }
    if (planRes.value.boredom_summary.blocked_count > 0) {
      return err(
        "INFEASIBLE_SCHEDULE",
        `Bundle weekly plan hit ${planRes.value.boredom_summary.blocked_count} boredom cooldown violation(s)`,
      );
    }
    weeklyPlanOk = true;
  }

  return ok({
    meal_count: bundle.meals.length,
    component_count: bundle.components.length,
    ingredient_count: bundle.ingredients.length,
    slot_counts: slotCounts,
    locked_meal_ids: lockedMealIds,
    workaround_meal_ids: workaroundMealIds,
    compliant_dessert_ids: compliantDessertIds,
    non_compliant_dessert_ids: nonCompliantDessertIds,
    missing_arabic_ids: missingArabicIds,
    meal_reports: mealReports,
    weekly_plan_ok: weeklyPlanOk,
  });
}
