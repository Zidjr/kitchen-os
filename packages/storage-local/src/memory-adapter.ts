import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type BatchSessionRecord,
  type EquipmentItem,
  type Ingredient,
  type MasteryProgress,
  type MealHistoryEntry,
  type PrepStreakState,
  type RecipeBundle,
  type Result,
  type SavedWeeklyPlanRecord,
  type UserProfile,
  type WorkspaceExportSnapshot,
} from "food-core";
import type { BatchCompletionInput, BatchCompletionResult, StoragePort } from "./port.js";
import {
  applyPriceOverrideUpdate,
  applyShoppingCheckUpdate,
  normalizeSnapshotOrder,
  upsertById,
  validateRecipeBundle,
  validateWorkspaceSnapshot,
} from "./portability.js";
import {
  applyBatchSessionRetention,
  computeMasteryMap,
  createInitialStreakState,
  resolveBatchSessionRecord,
} from "./retention.js";
import { createDefaultWorkspaceSeed, DEFAULT_STARTER_PROFILE } from "./seed.js";
import { blobToUint8Array, bytesToBlob, encodeImageTo4x3Webp } from "./media-store.js";

function sortSessions(sessions: readonly BatchSessionRecord[]): BatchSessionRecord[] {
  return [...sessions].sort((a, b) =>
    a.completed_at_iso < b.completed_at_iso
      ? -1
      : a.completed_at_iso > b.completed_at_iso
        ? 1
        : a.session_id < b.session_id
          ? -1
          : a.session_id > b.session_id
            ? 1
            : 0,
  );
}

/**
 * Deterministic in-memory `StoragePort` implementation isolated via structured cloning.
 */
export class InMemoryStorageAdapter implements StoragePort {
  private initialized = false;
  private profile: UserProfile = structuredClone(DEFAULT_STARTER_PROFILE);
  private equipment: EquipmentItem[] = [];
  private ingredients: Ingredient[] = [];
  private components: BatchComponent[] = [];
  private meals: AssemblyMeal[] = [];
  private weeklyPlans = new Map<string, SavedWeeklyPlanRecord>();
  private activePlanKey: string | null = null;
  private batchSessions: BatchSessionRecord[] = [];
  private mealHistory: MealHistoryEntry[] = [];
  private streakState: PrepStreakState = createInitialStreakState();
  private recipeMediaBlobs = new Map<string, { readonly mime_type: string; readonly bytes: Uint8Array }>();

  async initialize(seed?: WorkspaceExportSnapshot): Promise<Result<boolean>> {
    if (this.initialized) {
      return ok(false);
    }
    const baseSeed = seed ?? createDefaultWorkspaceSeed();
    const imp = await this.importSnapshot(baseSeed);
    if (!imp.ok) {
      return imp;
    }
    this.initialized = true;
    return ok(true);
  }

  async clearAll(): Promise<Result<void>> {
    this.initialized = false;
    this.profile = structuredClone(DEFAULT_STARTER_PROFILE);
    this.equipment = [];
    this.ingredients = [];
    this.components = [];
    this.meals = [];
    this.weeklyPlans.clear();
    this.activePlanKey = null;
    this.batchSessions = [];
    this.mealHistory = [];
    this.streakState = createInitialStreakState();
    this.recipeMediaBlobs.clear();
    return ok(undefined);
  }

  async getProfile(): Promise<Result<UserProfile>> {
    return ok(structuredClone(this.profile));
  }

  async saveProfile(profile: UserProfile): Promise<Result<UserProfile>> {
    this.profile = structuredClone(profile);
    this.initialized = true;
    return ok(structuredClone(this.profile));
  }

  async listEquipment(): Promise<Result<readonly EquipmentItem[]>> {
    return ok(structuredClone(this.equipment));
  }

  async upsertEquipment(items: readonly EquipmentItem[]): Promise<Result<void>> {
    this.equipment = [...upsertById(this.equipment, items)];
    return ok(undefined);
  }

  async listIngredients(): Promise<Result<readonly Ingredient[]>> {
    return ok(structuredClone(this.ingredients));
  }

  async upsertIngredients(items: readonly Ingredient[]): Promise<Result<void>> {
    this.ingredients = [...upsertById(this.ingredients, items)];
    return ok(undefined);
  }

  async listComponents(): Promise<Result<readonly BatchComponent[]>> {
    return ok(structuredClone(this.components));
  }

  async upsertComponents(items: readonly BatchComponent[]): Promise<Result<void>> {
    this.components = [...upsertById(this.components, items)];
    return ok(undefined);
  }

  async listMeals(): Promise<Result<readonly AssemblyMeal[]>> {
    return ok(structuredClone(this.meals));
  }

  async upsertMeals(items: readonly AssemblyMeal[]): Promise<Result<void>> {
    this.meals = [...upsertById(this.meals, items)];
    return ok(undefined);
  }

  async getActivePlan(planId: string = "active"): Promise<Result<SavedWeeklyPlanRecord | null>> {
    const rec = this.weeklyPlans.get(planId);
    return ok(rec ? structuredClone(rec) : null);
  }

  async saveWeeklyPlan(record: SavedWeeklyPlanRecord): Promise<Result<SavedWeeklyPlanRecord>> {
    const copy = structuredClone(record);
    this.weeklyPlans.set(copy.id, copy);
    this.activePlanKey = copy.id;
    return ok(structuredClone(copy));
  }

  async setShoppingItemChecked(
    ingredientId: string,
    checked: boolean,
    planId: string = "active",
  ): Promise<Result<SavedWeeklyPlanRecord>> {
    const current = this.weeklyPlans.get(planId);
    if (!current) {
      return err("SLOT_NOT_FOUND", `No active plan "${planId}" to update shopping checklist`);
    }
    const updated = applyShoppingCheckUpdate(current, ingredientId, checked);
    this.weeklyPlans.set(planId, updated);
    return ok(structuredClone(updated));
  }

  async setIngredientPriceOverride(
    ingredientId: string,
    pricePerKgEgp: number | null,
    planId: string = "active",
  ): Promise<Result<SavedWeeklyPlanRecord>> {
    const current = this.weeklyPlans.get(planId);
    if (!current) {
      return err("SLOT_NOT_FOUND", `No active plan "${planId}" to set price override`);
    }
    const updated = applyPriceOverrideUpdate(current, ingredientId, pricePerKgEgp);
    if (!updated.ok) {
      return updated;
    }
    this.weeklyPlans.set(planId, updated.value);
    return ok(structuredClone(updated.value));
  }

  async listBatchSessions(): Promise<Result<readonly BatchSessionRecord[]>> {
    return ok(structuredClone(sortSessions(this.batchSessions)));
  }

  async recordBatchCompletion(
    session: BatchCompletionInput,
  ): Promise<Result<BatchCompletionResult>> {
    const seenIds = new Set(this.batchSessions.map((s) => s.session_id));
    if (seenIds.has(session.session_id)) {
      return ok({
        streak_state: structuredClone(this.streakState),
        profile: structuredClone(this.profile),
        duplicate_ignored: true,
      });
    }

    const resolvedRes = resolveBatchSessionRecord(session);
    if (!resolvedRes.ok) {
      return resolvedRes;
    }
    const resolved = resolvedRes.value;

    const applied = applyBatchSessionRetention(
      this.streakState,
      this.profile.mastery_counts ?? {},
      seenIds,
      resolved,
    );
    if (!applied.ok) {
      return applied;
    }

    if (!applied.value.duplicate_ignored) {
      this.batchSessions = sortSessions([...this.batchSessions, resolved]);
    }

    this.initialized = true;
    this.streakState = structuredClone(applied.value.streak_state);
    this.profile = {
      ...structuredClone(this.profile),
      mastery_counts: structuredClone(applied.value.mastery_counts),
      streak_freezes_remaining: applied.value.streak_state.freezes_remaining_in_month,
    };

    return ok({
      streak_state: structuredClone(this.streakState),
      profile: structuredClone(this.profile),
      duplicate_ignored: applied.value.duplicate_ignored,
    });
  }

  async listMealHistory(): Promise<Result<readonly MealHistoryEntry[]>> {
    return ok(structuredClone(this.mealHistory));
  }

  async appendMealHistory(entries: readonly MealHistoryEntry[]): Promise<Result<void>> {
    this.mealHistory = [...this.mealHistory, ...structuredClone(entries)];
    return ok(undefined);
  }

  async getStreakState(): Promise<Result<PrepStreakState>> {
    return ok(structuredClone(this.streakState));
  }

  async saveStreakState(state: PrepStreakState): Promise<Result<PrepStreakState>> {
    this.streakState = structuredClone(state);
    this.profile = {
      ...this.profile,
      streak_freezes_remaining: state.freezes_remaining_in_month,
    };
    return ok(structuredClone(this.streakState));
  }

  async setZenMode(enabled: boolean): Promise<Result<UserProfile>> {
    this.profile = {
      ...structuredClone(this.profile),
      zen_mode_bool: enabled,
    };
    return ok(structuredClone(this.profile));
  }

  async getMasteryMap(): Promise<Result<Readonly<Record<string, MasteryProgress>>>> {
    return ok(computeMasteryMap(this.profile.mastery_counts ?? {}));
  }

  async exportSnapshot(
    exportedAtIso: string = new Date().toISOString(),
  ): Promise<Result<WorkspaceExportSnapshot>> {
    const resolvedActivePlan =
      this.weeklyPlans.get("active") ??
      (this.activePlanKey !== null ? (this.weeklyPlans.get(this.activePlanKey) ?? null) : null) ??
      [...this.weeklyPlans.values()][0] ??
      null;

    const raw: WorkspaceExportSnapshot = {
      schema_version: "1.0",
      exported_at_iso: exportedAtIso,
      profile: this.profile,
      equipment_catalog: this.equipment,
      ingredients: this.ingredients,
      components: this.components,
      meals: this.meals,
      active_plan: resolvedActivePlan,
      batch_sessions: this.batchSessions,
      meal_history: this.mealHistory,
      streak_state: this.streakState,
    };
    return ok(normalizeSnapshotOrder(raw));
  }

  async importSnapshot(snapshot: WorkspaceExportSnapshot): Promise<Result<void>> {
    const valid = validateWorkspaceSnapshot(snapshot);
    if (!valid.ok) {
      return valid;
    }
    const clean = structuredClone(valid.value);
    this.initialized = true;
    this.profile = structuredClone(clean.profile);
    this.equipment = [...clean.equipment_catalog];
    this.ingredients = [...clean.ingredients];
    this.components = [...clean.components];
    this.meals = [...clean.meals];
    this.weeklyPlans.clear();
    if (clean.active_plan !== null) {
      this.weeklyPlans.set(clean.active_plan.id, structuredClone(clean.active_plan));
      this.activePlanKey = clean.active_plan.id;
    } else {
      this.activePlanKey = null;
    }
    this.batchSessions = [...clean.batch_sessions];
    this.mealHistory = [...clean.meal_history];
    this.streakState = structuredClone(clean.streak_state);
    return ok(undefined);
  }

  async importRecipeBundle(bundle: RecipeBundle): Promise<Result<void>> {
    const valid = validateRecipeBundle(bundle);
    if (!valid.ok) {
      return valid;
    }
    const clean = valid.value;
    if (clean.equipment_catalog) {
      this.equipment = [...upsertById(this.equipment, clean.equipment_catalog)];
    }
    this.ingredients = [...upsertById(this.ingredients, clean.ingredients)];
    this.components = [...upsertById(this.components, clean.components)];
    this.meals = [...upsertById(this.meals, clean.meals)];
    return ok(undefined);
  }

  async saveRecipeMediaBlob(blobKey: string, webpBlob: Blob): Promise<void> {
    const normalized =
      webpBlob.type === "image/webp" ? webpBlob : (await encodeImageTo4x3Webp(webpBlob)).blob;
    const bytes = await blobToUint8Array(normalized);
    this.recipeMediaBlobs.set(blobKey, {
      mime_type: "image/webp",
      bytes: new Uint8Array(bytes),
    });
  }

  async getRecipeMediaBlob(blobKey: string): Promise<Blob | null> {
    const rec = this.recipeMediaBlobs.get(blobKey);
    if (!rec) {
      return null;
    }
    return bytesToBlob(rec.bytes, rec.mime_type);
  }

  async deleteRecipeMediaBlob(blobKey: string): Promise<void> {
    this.recipeMediaBlobs.delete(blobKey);
  }
}
