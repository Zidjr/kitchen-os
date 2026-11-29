import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type EquipmentItem,
  type Ingredient,
  type MealHistoryEntry,
  type RecipeMedia,
  type Result,
  type SavedWeeklyPlanRecord,
  type UserProfile,
} from "food-core";
import {
  DexieStorageAdapter,
  linkWeeklyPlanToCatalogMeals,
  syncBuiltInCookbookCatalog,
  type StoragePort,
} from "storage-local";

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
let browserCatalogSyncPromise: Promise<void> | null = null;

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
  if (singletonBrowserPort !== null && port === singletonBrowserPort) {
    if (browserCatalogSyncPromise === null) {
      browserCatalogSyncPromise = syncBuiltInCookbookCatalog(port).catch((error: unknown) => {
        browserCatalogSyncPromise = null;
        throw error;
      });
    }
    await browserCatalogSyncPromise;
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

  const mealsById = new Map(mealRes.value.map((meal) => [meal.id, meal]));
  const activePlan =
    planRes.value !== null ? linkWeeklyPlanToCatalogMeals(planRes.value, mealsById).record : null;

  return ok({
    profile: profileRes.value,
    equipment: eqRes.value,
    ingredients: ingRes.value,
    components: compRes.value,
    meals: mealRes.value,
    activePlan,
    mealHistory: historyRes.value,
  });
}

/**
 * Persists a newly captured/updated dish photo onto the canonical meal or component record
 * and relinks any active weekly schedule entries so all screens display identical media.
 */
export async function persistRecipeMediaUpdate(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly recipeId: string;
  readonly nextMedia: RecipeMedia;
}): Promise<Result<WorkspaceSnapshotData>> {
  const { port, snapshot, recipeId, nextMedia } = input;
  const targetMeal = snapshot.meals.find((meal) => meal.id === recipeId);
  if (targetMeal) {
    const updatedMeal: AssemblyMeal = { ...targetMeal, media: nextMedia };
    const upsertRes = await port.upsertMeals([updatedMeal]);
    if (!upsertRes.ok) {
      return upsertRes;
    }

    const nextMeals = snapshot.meals.map((meal) => (meal.id === recipeId ? updatedMeal : meal));
    let nextActivePlan = snapshot.activePlan;
    if (nextActivePlan !== null) {
      const mealsById = new Map(nextMeals.map((meal) => [meal.id, meal]));
      const linked = linkWeeklyPlanToCatalogMeals(nextActivePlan, mealsById);
      if (linked.changed) {
        const saveRes = await port.saveWeeklyPlan(linked.record);
        if (!saveRes.ok) {
          return saveRes;
        }
        nextActivePlan = saveRes.value;
      } else {
        nextActivePlan = linked.record;
      }
    }

    return ok({
      ...snapshot,
      meals: nextMeals,
      activePlan: nextActivePlan,
    });
  }

  const targetComp = snapshot.components.find((comp) => comp.id === recipeId);
  if (targetComp) {
    const updatedComp: BatchComponent = { ...targetComp, media: nextMedia };
    const upsertRes = await port.upsertComponents([updatedComp]);
    if (!upsertRes.ok) {
      return upsertRes;
    }
    return ok({
      ...snapshot,
      components: snapshot.components.map((comp) => (comp.id === recipeId ? updatedComp : comp)),
    });
  }

  return ok(snapshot);
}
