import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type EquipmentItem,
  type Ingredient,
  type MealHistoryEntry,
  type Result,
  type SavedWeeklyPlanRecord,
  type UserProfile,
} from "food-core";
import { DexieStorageAdapter, type StoragePort } from "storage-local";

export interface WorkspaceSnapshotData {
  readonly profile: UserProfile;
  readonly equipment: readonly EquipmentItem[];
  readonly ingredients: readonly Ingredient[];
  readonly components: readonly BatchComponent[];
  readonly meals: readonly AssemblyMeal[];
  readonly activePlan: SavedWeeklyPlanRecord | null;
  readonly mealHistory: readonly MealHistoryEntry[];
}

let singletonBrowserPort: StoragePort | null = null;

/**
 * Returns the lazy singleton IndexedDB-backed StoragePort for browser sessions.
 */
export function getDefaultBrowserStoragePort(): StoragePort {
  if (singletonBrowserPort === null) {
    singletonBrowserPort = new DexieStorageAdapter();
  }
  return singletonBrowserPort;
}

/**
 * Idempotently seeds workspace data if blank and loads active profile, catalogs, and schedule.
 */
export async function loadWorkspaceSnapshotData(
  port: StoragePort,
): Promise<Result<WorkspaceSnapshotData>> {
  const initRes = await port.initialize();
  if (!initRes.ok) {
    return initRes;
  }

  const [profileRes, eqRes, ingRes, compRes, mealRes, planRes, historyRes] = await Promise.all([
    port.getProfile(),
    port.listEquipment(),
    port.listIngredients(),
    port.listComponents(),
    port.listMeals(),
    port.getActivePlan(),
    port.listMealHistory(),
  ]);

  if (!profileRes.ok) return profileRes;
  if (!eqRes.ok) return eqRes;
  if (!ingRes.ok) return ingRes;
  if (!compRes.ok) return compRes;
  if (!mealRes.ok) return mealRes;
  if (!planRes.ok) return planRes;
  if (!historyRes.ok) return historyRes;

  if (eqRes.value.length === 0) {
    return err("UNKNOWN_EQUIPMENT_ID", "Workspace equipment catalog cannot be empty.");
  }

  return ok({
    profile: profileRes.value,
    equipment: eqRes.value,
    ingredients: ingRes.value,
    components: compRes.value,
    meals: mealRes.value,
    activePlan: planRes.value,
    mealHistory: historyRes.value,
  });
}
