import { Dexie, type DexieOptions, type Table } from "dexie";
import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type BatchSessionRecord,
  type DomainErrorCode,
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

interface MetaRecord {
  readonly key: string;
  readonly value: unknown;
}

interface MealHistoryRow {
  readonly seq?: number;
  readonly entry: MealHistoryEntry;
}

interface RecipeMediaRow {
  readonly blob_key: string;
  readonly mime_type: string;
  readonly bytes: Uint8Array;
  readonly updated_at_iso: string;
}

export interface DexieAdapterOptions {
  readonly dbName?: string;
  readonly indexedDB?: DexieOptions["indexedDB"];
  readonly IDBKeyRange?: DexieOptions["IDBKeyRange"];
}

class KitchenOsDatabase extends Dexie {
  meta!: Table<MetaRecord, string>;
  equipment!: Table<EquipmentItem, string>;
  ingredients!: Table<Ingredient, string>;
  components!: Table<BatchComponent, string>;
  meals!: Table<AssemblyMeal, string>;
  weekly_plans!: Table<SavedWeeklyPlanRecord, string>;
  batch_sessions!: Table<BatchSessionRecord, string>;
  meal_history!: Table<MealHistoryRow, number>;
  recipe_media!: Table<RecipeMediaRow, string>;

  constructor(options?: DexieAdapterOptions) {
    const dexieOpts: DexieOptions = {};
    if (options?.indexedDB !== undefined) {
      dexieOpts.indexedDB = options.indexedDB;
    }
    if (options?.IDBKeyRange !== undefined) {
      dexieOpts.IDBKeyRange = options.IDBKeyRange;
    }
    super(options?.dbName ?? "kitchen_os_food", dexieOpts);

    // Explicitly excludes any anti-feature tables (calorie diaries, gram pantry, scores, leaderboards).
    this.version(1).stores({
      meta: "&key",
      equipment: "&id",
      ingredients: "&id",
      components: "&id",
      meals: "&id",
      weekly_plans: "&id",
      batch_sessions: "&session_id, iso_week_key, completed_at_iso",
      meal_history: "++seq, entry.day_index, entry.slot",
    });

    this.version(2).stores({
      meta: "&key",
      equipment: "&id",
      ingredients: "&id",
      components: "&id",
      meals: "&id",
      weekly_plans: "&id",
      batch_sessions: "&session_id, iso_week_key, completed_at_iso",
      meal_history: "++seq, entry.day_index, entry.slot",
      recipe_media: "&blob_key",
    });
  }
}

function toStorageError(code: DomainErrorCode, error: unknown): Result<never> {
  const message = error instanceof Error ? error.message : String(error);
  return err(code, message);
}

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
 * Browser IndexedDB (`Dexie`) implementation hidden cleanly behind the `StoragePort` seam.
 */
export class DexieStorageAdapter implements StoragePort {
  private readonly db: KitchenOsDatabase;

  constructor(options?: DexieAdapterOptions) {
    this.db = new KitchenOsDatabase(options);
  }

  /**
   * Closes the underlying IndexedDB handle cleanly (lifecycle/test utility outside `StoragePort`).
   */
  close(): void {
    this.db.close();
  }

  /**
   * Returns schema object-store names for verification checks (not part of `StoragePort`).
   */
  listObjectStoreNames(): readonly string[] {
    return this.db.tables.map((t) => t.name).sort();
  }

  private async readProfileInternal(): Promise<UserProfile> {
    const rec = await this.db.meta.get("profile");
    if (!rec) {
      return structuredClone(DEFAULT_STARTER_PROFILE);
    }
    return structuredClone(rec.value as UserProfile);
  }

  private async readStreakInternal(): Promise<PrepStreakState> {
    const rec = await this.db.meta.get("streak_state");
    if (!rec) {
      return createInitialStreakState();
    }
    return structuredClone(rec.value as PrepStreakState);
  }

  private async populateSnapshotStores(clean: WorkspaceExportSnapshot): Promise<void> {
    await Promise.all([
      this.db.meta.clear(),
      this.db.equipment.clear(),
      this.db.ingredients.clear(),
      this.db.components.clear(),
      this.db.meals.clear(),
      this.db.weekly_plans.clear(),
      this.db.batch_sessions.clear(),
      this.db.meal_history.clear(),
    ]);

    await this.db.meta.bulkPut([
      { key: "initialized", value: true },
      { key: "profile", value: structuredClone(clean.profile) },
      { key: "streak_state", value: structuredClone(clean.streak_state) },
      { key: "active_plan_id", value: clean.active_plan ? clean.active_plan.id : null },
    ]);

    if (clean.equipment_catalog.length > 0) {
      await this.db.equipment.bulkPut(structuredClone([...clean.equipment_catalog]));
    }
    if (clean.ingredients.length > 0) {
      await this.db.ingredients.bulkPut(structuredClone([...clean.ingredients]));
    }
    if (clean.components.length > 0) {
      await this.db.components.bulkPut(structuredClone([...clean.components]));
    }
    if (clean.meals.length > 0) {
      await this.db.meals.bulkPut(structuredClone([...clean.meals]));
    }
    if (clean.active_plan !== null) {
      await this.db.weekly_plans.put(structuredClone(clean.active_plan));
    }
    if (clean.batch_sessions.length > 0) {
      await this.db.batch_sessions.bulkPut(structuredClone([...clean.batch_sessions]));
    }
    if (clean.meal_history.length > 0) {
      await this.db.meal_history.bulkAdd(
        clean.meal_history.map((entry) => ({ entry: structuredClone(entry) })),
      );
    }
  }

  private async allStoresTx(): Promise<readonly Table[]> {
    return [
      this.db.meta,
      this.db.equipment,
      this.db.ingredients,
      this.db.components,
      this.db.meals,
      this.db.weekly_plans,
      this.db.batch_sessions,
      this.db.meal_history,
    ];
  }

  async initialize(seed?: WorkspaceExportSnapshot): Promise<Result<boolean>> {
    const baseSeed = seed ?? createDefaultWorkspaceSeed();
    const valid = validateWorkspaceSnapshot(baseSeed);
    if (!valid.ok) {
      return valid;
    }
    try {
      const tables = await this.allStoresTx();
      const seeded = await this.db.transaction("rw", tables, async () => {
        const existing = await this.db.meta.get("initialized");
        if (existing?.value === true) {
          return false;
        }
        await this.populateSnapshotStores(valid.value);
        return true;
      });
      return ok(seeded);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async clearAll(): Promise<Result<void>> {
    try {
      await this.db.transaction("rw", this.db.tables, async () => {
        await Promise.all(this.db.tables.map((t) => t.clear()));
      });
      return ok(undefined);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async getProfile(): Promise<Result<UserProfile>> {
    try {
      return ok(await this.readProfileInternal());
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async saveProfile(profile: UserProfile): Promise<Result<UserProfile>> {
    try {
      const copy = structuredClone(profile);
      await this.db.meta.bulkPut([
        { key: "initialized", value: true },
        { key: "profile", value: copy },
      ]);
      return ok(structuredClone(copy));
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async listEquipment(): Promise<Result<readonly EquipmentItem[]>> {
    try {
      return ok(structuredClone(await this.db.equipment.toArray()));
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async upsertEquipment(items: readonly EquipmentItem[]): Promise<Result<void>> {
    try {
      await this.db.equipment.bulkPut(structuredClone([...items]));
      return ok(undefined);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async listIngredients(): Promise<Result<readonly Ingredient[]>> {
    try {
      return ok(structuredClone(await this.db.ingredients.toArray()));
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async upsertIngredients(items: readonly Ingredient[]): Promise<Result<void>> {
    try {
      await this.db.ingredients.bulkPut(structuredClone([...items]));
      return ok(undefined);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async listComponents(): Promise<Result<readonly BatchComponent[]>> {
    try {
      return ok(structuredClone(await this.db.components.toArray()));
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async upsertComponents(items: readonly BatchComponent[]): Promise<Result<void>> {
    try {
      await this.db.components.bulkPut(structuredClone([...items]));
      return ok(undefined);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async listMeals(): Promise<Result<readonly AssemblyMeal[]>> {
    try {
      return ok(structuredClone(await this.db.meals.toArray()));
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async upsertMeals(items: readonly AssemblyMeal[]): Promise<Result<void>> {
    try {
      await this.db.meals.bulkPut(structuredClone([...items]));
      return ok(undefined);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async getActivePlan(planId: string = "active"): Promise<Result<SavedWeeklyPlanRecord | null>> {
    try {
      const rec = await this.db.weekly_plans.get(planId);
      return ok(rec ? structuredClone(rec) : null);
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async saveWeeklyPlan(record: SavedWeeklyPlanRecord): Promise<Result<SavedWeeklyPlanRecord>> {
    try {
      const copy = structuredClone(record);
      await this.db.transaction("rw", [this.db.meta, this.db.weekly_plans], async () => {
        await this.db.weekly_plans.put(copy);
        await this.db.meta.put({ key: "active_plan_id", value: copy.id });
      });
      return ok(structuredClone(copy));
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async setShoppingItemChecked(
    ingredientId: string,
    checked: boolean,
    planId: string = "active",
  ): Promise<Result<SavedWeeklyPlanRecord>> {
    try {
      const updated = await this.db.transaction("rw", this.db.weekly_plans, async () => {
        const plan = await this.db.weekly_plans.get(planId);
        if (!plan) {
          return null;
        }
        const nextPlan = applyShoppingCheckUpdate(plan, ingredientId, checked);
        await this.db.weekly_plans.put(nextPlan);
        return nextPlan;
      });
      if (updated === null) {
        return err("SLOT_NOT_FOUND", `No active plan "${planId}" to update shopping checklist`);
      }
      return ok(structuredClone(updated));
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async setIngredientPriceOverride(
    ingredientId: string,
    pricePerKgEgp: number | null,
    planId: string = "active",
  ): Promise<Result<SavedWeeklyPlanRecord>> {
    try {
      const txResult = await this.db.transaction(
        "rw",
        this.db.weekly_plans,
        async (): Promise<Result<SavedWeeklyPlanRecord>> => {
          const current = await this.db.weekly_plans.get(planId);
          if (!current) {
            return err("SLOT_NOT_FOUND", `No active plan "${planId}" to set price override`);
          }
          const nextRes = applyPriceOverrideUpdate(current, ingredientId, pricePerKgEgp);
          if (!nextRes.ok) {
            return nextRes;
          }
          await this.db.weekly_plans.put(structuredClone(nextRes.value));
          return ok(structuredClone(nextRes.value));
        },
      );
      return txResult;
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async listBatchSessions(): Promise<Result<readonly BatchSessionRecord[]>> {
    try {
      const rows = await this.db.batch_sessions.toArray();
      return ok(structuredClone(sortSessions(rows)));
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async recordBatchCompletion(
    sessionInput: BatchCompletionInput,
  ): Promise<Result<BatchCompletionResult>> {
    try {
      const txResult = await this.db.transaction(
        "rw",
        [this.db.meta, this.db.batch_sessions],
        async (): Promise<Result<BatchCompletionResult>> => {
          const [profile, streakState, existingSessions] = await Promise.all([
            this.readProfileInternal(),
            this.readStreakInternal(),
            this.db.batch_sessions.toArray(),
          ]);

          const seenIds = new Set(existingSessions.map((s) => s.session_id));
          if (seenIds.has(sessionInput.session_id)) {
            return ok({
              streak_state: structuredClone(streakState),
              profile: structuredClone(profile),
              duplicate_ignored: true,
            });
          }

          const resolvedRes = resolveBatchSessionRecord(sessionInput);
          if (!resolvedRes.ok) {
            return resolvedRes;
          }
          const resolvedSession = resolvedRes.value;

          const applied = applyBatchSessionRetention(
            streakState,
            profile.mastery_counts ?? {},
            seenIds,
            resolvedSession,
          );
          if (!applied.ok) {
            return applied;
          }

          if (!applied.value.duplicate_ignored) {
            await this.db.batch_sessions.put(structuredClone(resolvedSession));
          }

          const nextProfile: UserProfile = {
            ...profile,
            mastery_counts: structuredClone(applied.value.mastery_counts),
            streak_freezes_remaining: applied.value.streak_state.freezes_remaining_in_month,
          };

          await this.db.meta.bulkPut([
            { key: "initialized", value: true },
            { key: "profile", value: nextProfile },
            { key: "streak_state", value: structuredClone(applied.value.streak_state) },
          ]);

          return ok({
            streak_state: structuredClone(applied.value.streak_state),
            profile: structuredClone(nextProfile),
            duplicate_ignored: applied.value.duplicate_ignored,
          });
        },
      );
      return txResult;
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async listMealHistory(): Promise<Result<readonly MealHistoryEntry[]>> {
    try {
      const rows = await this.db.meal_history.orderBy("seq").toArray();
      return ok(rows.map((r) => structuredClone(r.entry)));
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async appendMealHistory(entries: readonly MealHistoryEntry[]): Promise<Result<void>> {
    try {
      if (entries.length > 0) {
        await this.db.meal_history.bulkAdd(
          entries.map((entry) => ({ entry: structuredClone(entry) })),
        );
      }
      return ok(undefined);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async getStreakState(): Promise<Result<PrepStreakState>> {
    try {
      return ok(await this.readStreakInternal());
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async saveStreakState(state: PrepStreakState): Promise<Result<PrepStreakState>> {
    try {
      const copy = structuredClone(state);
      await this.db.transaction("rw", this.db.meta, async () => {
        const profile = await this.readProfileInternal();
        await this.db.meta.bulkPut([
          { key: "streak_state", value: copy },
          {
            key: "profile",
            value: { ...profile, streak_freezes_remaining: copy.freezes_remaining_in_month },
          },
        ]);
      });
      return ok(structuredClone(copy));
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async setZenMode(enabled: boolean): Promise<Result<UserProfile>> {
    try {
      const updated = await this.db.transaction("rw", this.db.meta, async () => {
        const profile = await this.readProfileInternal();
        const nextProfile: UserProfile = { ...profile, zen_mode_bool: enabled };
        await this.db.meta.put({ key: "profile", value: nextProfile });
        return nextProfile;
      });
      return ok(structuredClone(updated));
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async getMasteryMap(): Promise<Result<Readonly<Record<string, MasteryProgress>>>> {
    try {
      const profile = await this.readProfileInternal();
      return ok(computeMasteryMap(profile.mastery_counts ?? {}));
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async exportSnapshot(
    exportedAtIso: string = new Date().toISOString(),
  ): Promise<Result<WorkspaceExportSnapshot>> {
    try {
      const tables = await this.allStoresTx();
      const snapshot = await this.db.transaction("r", tables, async () => {
        const [
          profile,
          equipment,
          ingredients,
          components,
          meals,
          allPlans,
          activePlanMeta,
          batchSessions,
          mealHistoryRows,
          streakState,
        ] = await Promise.all([
          this.readProfileInternal(),
          this.db.equipment.toArray(),
          this.db.ingredients.toArray(),
          this.db.components.toArray(),
          this.db.meals.toArray(),
          this.db.weekly_plans.toArray(),
          this.db.meta.get("active_plan_id"),
          this.db.batch_sessions.toArray(),
          this.db.meal_history.orderBy("seq").toArray(),
          this.readStreakInternal(),
        ]);

        const planById = new Map(allPlans.map((p) => [p.id, p]));
        const metaKey = typeof activePlanMeta?.value === "string" ? activePlanMeta.value : null;
        const activePlan =
          planById.get("active") ??
          (metaKey !== null ? (planById.get(metaKey) ?? null) : null) ??
          allPlans[0] ??
          null;

        return normalizeSnapshotOrder({
          schema_version: "1.0",
          exported_at_iso: exportedAtIso,
          profile,
          equipment_catalog: equipment,
          ingredients,
          components,
          meals,
          active_plan: activePlan,
          batch_sessions: batchSessions,
          meal_history: mealHistoryRows.map((r) => r.entry),
          streak_state: streakState,
        });
      });

      return ok(snapshot);
    } catch (error) {
      return toStorageError("STORAGE_READ_FAILED", error);
    }
  }

  async importSnapshot(snapshot: WorkspaceExportSnapshot): Promise<Result<void>> {
    const valid = validateWorkspaceSnapshot(snapshot);
    if (!valid.ok) {
      return valid;
    }
    try {
      const tables = await this.allStoresTx();
      await this.db.transaction("rw", tables, async () => {
        await this.populateSnapshotStores(valid.value);
      });
      return ok(undefined);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async importRecipeBundle(bundle: RecipeBundle): Promise<Result<void>> {
    const valid = validateRecipeBundle(bundle);
    if (!valid.ok) {
      return valid;
    }
    const clean = valid.value;
    try {
      await this.db.transaction(
        "rw",
        [this.db.equipment, this.db.ingredients, this.db.components, this.db.meals],
        async () => {
          if (clean.equipment_catalog) {
            const nextEq = upsertById(await this.db.equipment.toArray(), clean.equipment_catalog);
            await this.db.equipment.bulkPut([...nextEq]);
          }
          const nextIngs = upsertById(await this.db.ingredients.toArray(), clean.ingredients);
          await this.db.ingredients.bulkPut([...nextIngs]);
          const nextComps = upsertById(await this.db.components.toArray(), clean.components);
          await this.db.components.bulkPut([...nextComps]);
          const nextMeals = upsertById(await this.db.meals.toArray(), clean.meals);
          await this.db.meals.bulkPut([...nextMeals]);
        },
      );
      return ok(undefined);
    } catch (error) {
      return toStorageError("STORAGE_WRITE_FAILED", error);
    }
  }

  async saveRecipeMediaBlob(blobKey: string, webpBlob: Blob): Promise<void> {
    const normalized =
      webpBlob.type === "image/webp" ? webpBlob : (await encodeImageTo4x3Webp(webpBlob)).blob;
    const bytes = await blobToUint8Array(normalized);
    await this.db.recipe_media.put({
      blob_key: blobKey,
      mime_type: "image/webp",
      bytes,
      updated_at_iso: new Date().toISOString(),
    });
  }

  async getRecipeMediaBlob(blobKey: string): Promise<Blob | null> {
    const row = await this.db.recipe_media.get(blobKey);
    if (!row) {
      return null;
    }
    return bytesToBlob(row.bytes, row.mime_type || "image/webp");
  }

  async deleteRecipeMediaBlob(blobKey: string): Promise<void> {
    await this.db.recipe_media.delete(blobKey);
  }
}
