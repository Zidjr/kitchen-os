import {
  deriveLoadout,
  err,
  evaluateComponentPlayability,
  evaluateMealPlayability,
  filterPlayableMealIds,
  generateWeeklyPlan,
  ok,
  previewEquipmentUnlock,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
  type DerivedLoadout,
  type EquipmentItem,
  type EquipmentUnlockSimulation,
  type Ingredient,
  type MealHistoryEntry,
  type PlayabilityEvaluation,
  type Result,
  type SavedWeeklyPlanRecord,
  type UserProfile,
} from "food-core";
import type { StoragePort } from "storage-local";

export interface ActiveScheduleAudit {
  readonly hasActivePlan: boolean;
  readonly totalScheduledSlots: number;
  readonly lockedScheduledSlots: number;
  readonly uncookablePct: number;
  readonly lockedMealIds: readonly string[];
}

export interface GearLockerViewModel {
  readonly loadout: DerivedLoadout;
  readonly equippedItems: readonly EquipmentItem[];
  readonly unownedItems: readonly EquipmentItem[];
  readonly componentEvaluations: ReadonlyMap<string, PlayabilityEvaluation>;
  readonly mealEvaluations: ReadonlyMap<string, PlayabilityEvaluation>;
  readonly playableMealIds: readonly string[];
  readonly unlockedMealCount: number;
  readonly workaroundMealCount: number;
  readonly lockedMealCount: number;
  readonly upgradePreviewsById: ReadonlyMap<string, EquipmentUnlockSimulation>;
  readonly activeScheduleAudit: ActiveScheduleAudit;
}

export type ScheduleSyncStatus = "NO_PLAN" | "UNCHANGED" | "REPLANNED" | "INFEASIBLE";

export interface EquipmentCommitOutcome {
  readonly profile: UserProfile;
  readonly activePlan: SavedWeeklyPlanRecord | null;
  readonly scheduleStatus: ScheduleSyncStatus;
  readonly scheduleWarning?: string;
}

export interface BuildGearLockerViewModelInput {
  readonly catalog: readonly EquipmentItem[];
  readonly components: readonly BatchComponent[];
  readonly meals: readonly AssemblyMeal[];
  readonly profile: UserProfile;
  readonly activePlan: SavedWeeklyPlanRecord | null;
}

/**
 * Computes pure capability loadout, recipe playability, and live +1 Gear upgrade previews.
 */
export function buildGearLockerViewModel(
  input: BuildGearLockerViewModelInput,
): GearLockerViewModel {
  const catalogIds = new Set(input.catalog.map((item) => item.id));
  const safeOwned = input.profile.owned_equipment_ids.filter((id) => catalogIds.has(id));
  const loadoutRes = deriveLoadout(safeOwned, input.catalog);
  const loadout: DerivedLoadout = loadoutRes.ok
    ? loadoutRes.value
    : { owned_equipment_ids: [], capabilities: [], total_heat_lanes: 0 };

  const ownedSet = new Set(loadout.owned_equipment_ids);
  const equippedItems = input.catalog.filter((item) => ownedSet.has(item.id));
  const unownedItems = input.catalog.filter((item) => !ownedSet.has(item.id));

  const userCaps = new Set<Capability>(loadout.capabilities);
  const componentsById = new Map(input.components.map((c) => [c.id, c]));

  const componentEvaluations = new Map<string, PlayabilityEvaluation>();
  for (const comp of input.components) {
    const res = evaluateComponentPlayability(comp, userCaps);
    if (res.ok) {
      componentEvaluations.set(comp.id, res.value);
    }
  }

  const mealEvaluations = new Map<string, PlayabilityEvaluation>();
  let unlockedMealCount = 0;
  let workaroundMealCount = 0;
  let lockedMealCount = 0;

  for (const meal of input.meals) {
    const res = evaluateMealPlayability(meal, componentsById, userCaps);
    if (!res.ok) continue;
    mealEvaluations.set(meal.id, res.value);
    if (res.value.status === "UNLOCKED") {
      unlockedMealCount += 1;
    } else if (res.value.status === "WORKAROUND_UNLOCKED") {
      workaroundMealCount += 1;
    } else {
      lockedMealCount += 1;
    }
  }

  const playableMealIds = filterPlayableMealIds([...mealEvaluations.values()]);

  const upgradePreviewsById = new Map<string, EquipmentUnlockSimulation>();
  for (const item of unownedItems) {
    const simRes = previewEquipmentUnlock(
      item.id,
      input.components,
      input.meals,
      input.catalog,
      loadout.owned_equipment_ids,
    );
    if (simRes.ok) {
      upgradePreviewsById.set(item.id, simRes.value);
    }
  }

  const activeScheduleAudit = auditActivePlan(input.activePlan, mealEvaluations);

  return {
    loadout,
    equippedItems,
    unownedItems,
    componentEvaluations,
    mealEvaluations,
    playableMealIds,
    unlockedMealCount,
    workaroundMealCount,
    lockedMealCount,
    upgradePreviewsById,
    activeScheduleAudit,
  };
}

/**
 * Checks whether any scheduled meal entry in the saved active plan is LOCKED by current gear.
 */
export function auditActivePlan(
  activePlan: SavedWeeklyPlanRecord | null,
  mealEvaluations: ReadonlyMap<string, PlayabilityEvaluation>,
): ActiveScheduleAudit {
  if (!activePlan) {
    return {
      hasActivePlan: false,
      totalScheduledSlots: 0,
      lockedScheduledSlots: 0,
      uncookablePct: 0,
      lockedMealIds: [],
    };
  }

  const lockedMealIds = new Set<string>();
  let lockedCount = 0;
  const entries = activePlan.plan.entries;

  for (const entry of entries) {
    const mealId = entry.meal.id;
    const evaluation = mealEvaluations.get(mealId);
    if (!evaluation || evaluation.status === "LOCKED") {
      lockedCount += 1;
      lockedMealIds.add(mealId);
    }
  }

  const total = entries.length;
  const uncookablePct = total > 0 ? Math.round((lockedCount / total) * 100) : 0;

  return {
    hasActivePlan: true,
    totalScheduledSlots: total,
    lockedScheduledSlots: lockedCount,
    uncookablePct,
    lockedMealIds: [...lockedMealIds].sort(),
  };
}

/**
 * Formats localized compact badge copy summarizing an unowned appliance's live impact.
 */
export function formatUpgradeBadgeText(
  simulation: EquipmentUnlockSimulation | undefined,
  locale: "en" | "ar",
): string {
  if (!simulation) {
    return locale === "ar" ? "متاح بالكامل" : "0 blocked";
  }
  const unlockedCount = simulation.newly_unlocked_meal_ids.length;
  if (unlockedCount > 0) {
    return locale === "ar" ? `+${unlockedCount} وصفات` : `+${unlockedCount} recipes`;
  }
  const upgradedCount = simulation.upgraded_meal_ids.length;
  if (upgradedCount > 0) {
    return locale === "ar" ? `${upgradedCount} مباشر` : `${upgradedCount} native`;
  }
  const acceleratedCount = simulation.accelerated_component_ids.length;
  if (acceleratedCount > 0) {
    return locale === "ar" ? `+${acceleratedCount} أسرع` : `+${acceleratedCount} faster`;
  }
  return locale === "ar" ? "متاح بالكامل" : "0 blocked";
}

export interface CommitEquipmentSelectionInput {
  readonly port: StoragePort;
  readonly catalog: readonly EquipmentItem[];
  readonly components: readonly BatchComponent[];
  readonly ingredients: readonly Ingredient[];
  readonly meals: readonly AssemblyMeal[];
  readonly profile: UserProfile;
  readonly mealHistory: readonly MealHistoryEntry[];
  readonly nextOwnedIds: readonly string[];
  readonly nowIso?: string;
}

/**
 * Persists updated equipment to UserProfile and auto-replans any impacted active weekly plan.
 */
export async function commitEquipmentSelection(
  input: CommitEquipmentSelectionInput,
): Promise<Result<EquipmentCommitOutcome>> {
  const loadoutRes = deriveLoadout(input.nextOwnedIds, input.catalog);
  if (!loadoutRes.ok) {
    return loadoutRes;
  }

  const candidateProfile: UserProfile = {
    ...input.profile,
    owned_equipment_ids: loadoutRes.value.owned_equipment_ids,
  };

  const savedProfileRes = await input.port.saveProfile(candidateProfile);
  if (!savedProfileRes.ok) {
    return savedProfileRes;
  }
  const persistedProfile = savedProfileRes.value;

  const activePlanRes = await input.port.getActivePlan();
  if (!activePlanRes.ok) {
    return activePlanRes;
  }
  const currentPlan = activePlanRes.value;

  if (!currentPlan) {
    return ok({
      profile: persistedProfile,
      activePlan: null,
      scheduleStatus: "NO_PLAN",
    });
  }

  const nextVm = buildGearLockerViewModel({
    catalog: input.catalog,
    components: input.components,
    meals: input.meals,
    profile: persistedProfile,
    activePlan: currentPlan,
  });

  if (nextVm.activeScheduleAudit.lockedScheduledSlots === 0) {
    return ok({
      profile: persistedProfile,
      activePlan: currentPlan,
      scheduleStatus: "UNCHANGED",
    });
  }

  return replanForLoadout({
    port: input.port,
    catalog: input.catalog,
    components: input.components,
    ingredients: input.ingredients,
    meals: input.meals,
    profile: persistedProfile,
    currentPlan,
    mealHistory: input.mealHistory,
    nowIso: input.nowIso,
  });
}

export interface VerifyScheduleInput {
  readonly port: StoragePort;
  readonly catalog: readonly EquipmentItem[];
  readonly components: readonly BatchComponent[];
  readonly ingredients: readonly Ingredient[];
  readonly meals: readonly AssemblyMeal[];
  readonly profile: UserProfile;
  readonly currentPlan: SavedWeeklyPlanRecord | null;
  readonly mealHistory: readonly MealHistoryEntry[];
  readonly nowIso?: string;
}

/**
 * Runs the deterministic SLICE-04 planner against the current hardware loadout to confirm 0% uncookable slots.
 */
export async function verifyPlayableSchedulePlan(
  input: VerifyScheduleInput,
): Promise<Result<EquipmentCommitOutcome>> {
  return replanForLoadout(input);
}

async function replanForLoadout(
  input: VerifyScheduleInput,
): Promise<Result<EquipmentCommitOutcome>> {
  const seed = input.currentPlan?.plan.seed ?? 42;
  const planRes = generateWeeklyPlan({
    components: input.components,
    meals: input.meals,
    ingredients: input.ingredients,
    equipment_catalog: input.catalog,
    profile: input.profile,
    seed,
    initial_history: input.mealHistory,
  });

  if (!planRes.ok) {
    return ok({
      profile: input.profile,
      activePlan: input.currentPlan,
      scheduleStatus: "INFEASIBLE",
      scheduleWarning: planRes.error.message,
    });
  }

  const nextRecord: SavedWeeklyPlanRecord = {
    id: input.currentPlan?.id ?? "active",
    week_key: input.currentPlan?.week_key ?? "2026-W48",
    saved_at_iso: input.nowIso ?? new Date().toISOString(),
    plan: planRes.value,
    ...(input.currentPlan?.locked_slots ? { locked_slots: input.currentPlan.locked_slots } : {}),
    ...(input.currentPlan?.checked_ingredient_ids
      ? { checked_ingredient_ids: input.currentPlan.checked_ingredient_ids }
      : {}),
    ...(input.currentPlan?.price_overrides_egp
      ? { price_overrides_egp: input.currentPlan.price_overrides_egp }
      : {}),
  };

  const savedPlanRes = await input.port.saveWeeklyPlan(nextRecord);
  if (!savedPlanRes.ok) {
    return savedPlanRes;
  }

  return ok({
    profile: input.profile,
    activePlan: savedPlanRes.value,
    scheduleStatus: "REPLANNED",
  });
}

/**
 * Validates error propagation consistently across caller actions.
 */
export function toLoadError(message: string) {
  return err("STORAGE_READ_FAILED", message);
}
