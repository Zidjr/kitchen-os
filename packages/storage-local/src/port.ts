import {
  err,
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

export type BatchCompletionInput = Omit<BatchSessionRecord, "iso_week_key"> & {
  readonly iso_week_key?: string;
};

export interface BatchCompletionResult {
  readonly streak_state: PrepStreakState;
  readonly profile: UserProfile;
  readonly duplicate_ignored: boolean;
}

/**
 * Persistence boundary seam decoupling UI/domain flows from IndexedDB or memory backends.
 */
export interface StoragePort {
  initialize(seed?: WorkspaceExportSnapshot): Promise<Result<boolean>>;
  clearAll(): Promise<Result<void>>;
  getProfile(): Promise<Result<UserProfile>>;
  saveProfile(profile: UserProfile): Promise<Result<UserProfile>>;
  listEquipment(): Promise<Result<readonly EquipmentItem[]>>;
  upsertEquipment(items: readonly EquipmentItem[]): Promise<Result<void>>;
  listIngredients(): Promise<Result<readonly Ingredient[]>>;
  upsertIngredients(items: readonly Ingredient[]): Promise<Result<void>>;
  listComponents(): Promise<Result<readonly BatchComponent[]>>;
  upsertComponents(items: readonly BatchComponent[]): Promise<Result<void>>;
  listMeals(): Promise<Result<readonly AssemblyMeal[]>>;
  upsertMeals(items: readonly AssemblyMeal[]): Promise<Result<void>>;
  getActivePlan(planId?: string): Promise<Result<SavedWeeklyPlanRecord | null>>;
  saveWeeklyPlan(record: SavedWeeklyPlanRecord): Promise<Result<SavedWeeklyPlanRecord>>;
  setShoppingItemChecked(
    ingredientId: string,
    checked: boolean,
    planId?: string,
  ): Promise<Result<SavedWeeklyPlanRecord>>;
  setIngredientPriceOverride(
    ingredientId: string,
    pricePerKgEgp: number | null,
    planId?: string,
  ): Promise<Result<SavedWeeklyPlanRecord>>;
  listBatchSessions(): Promise<Result<readonly BatchSessionRecord[]>>;
  recordBatchCompletion(session: BatchCompletionInput): Promise<Result<BatchCompletionResult>>;
  listMealHistory(): Promise<Result<readonly MealHistoryEntry[]>>;
  appendMealHistory(entries: readonly MealHistoryEntry[]): Promise<Result<void>>;
  getStreakState(): Promise<Result<PrepStreakState>>;
  saveStreakState(state: PrepStreakState): Promise<Result<PrepStreakState>>;
  setZenMode(enabled: boolean): Promise<Result<UserProfile>>;
  getMasteryMap(): Promise<Result<Readonly<Record<string, MasteryProgress>>>>;
  exportSnapshot(exportedAtIso?: string): Promise<Result<WorkspaceExportSnapshot>>;
  importSnapshot(snapshot: WorkspaceExportSnapshot): Promise<Result<void>>;
  importRecipeBundle(bundle: RecipeBundle): Promise<Result<void>>;
  saveRecipeMediaBlob(blobKey: string, webpBlob: Blob): Promise<void>;
  getRecipeMediaBlob(blobKey: string): Promise<Blob | null>;
  deleteRecipeMediaBlob(blobKey: string): Promise<void>;
}

export interface SpyCallRecord {
  readonly method: keyof StoragePort;
  readonly args: readonly unknown[];
  readonly ok: boolean;
  readonly error_code?: DomainErrorCode;
}

export interface SpyStoragePort extends StoragePort {
  readonly calls: readonly SpyCallRecord[];
  setFaultOn(method: keyof StoragePort | null, code?: DomainErrorCode): void;
  clearCalls(): void;
}

/**
 * Wraps any `StoragePort` implementation with call telemetry and deterministic fault injection.
 */
export function createSpyStoragePort(inner: StoragePort): SpyStoragePort {
  const calls: SpyCallRecord[] = [];
  let faultMethod: keyof StoragePort | null = null;
  let faultCode: DomainErrorCode = "STORAGE_WRITE_FAILED";

  async function runIntercepted<K extends keyof StoragePort>(
    method: K,
    args: readonly unknown[],
    fn: () => Promise<Result<unknown>>,
  ): Promise<Result<never>> {
    if (faultMethod === method) {
      const failure = err(faultCode, `Injected storage fault on ${String(method)}`, {
        method: String(method),
      });
      calls.push({ method, args, ok: false, error_code: faultCode });
      return failure;
    }

    const res = await fn();
    calls.push({
      method,
      args,
      ok: res.ok,
      ...(res.ok ? {} : { error_code: res.error.code }),
    });
    return res as Result<never>;
  }

  async function runDirectIntercepted<K extends keyof StoragePort, T>(
    method: K,
    args: readonly unknown[],
    fn: () => Promise<T>,
  ): Promise<T> {
    if (faultMethod === method) {
      calls.push({ method, args, ok: false, error_code: faultCode });
      throw new Error(`Injected storage fault on ${String(method)} (${faultCode})`);
    }
    try {
      const value = await fn();
      calls.push({ method, args, ok: true });
      return value;
    } catch (error) {
      calls.push({ method, args, ok: false, error_code: "STORAGE_WRITE_FAILED" });
      throw error;
    }
  }

  return {
    get calls() {
      return calls;
    },
    setFaultOn(method, code = "STORAGE_WRITE_FAILED") {
      faultMethod = method;
      faultCode = code;
    },
    clearCalls() {
      calls.length = 0;
    },
    initialize: (seed) => runIntercepted("initialize", [seed], () => inner.initialize(seed)),
    clearAll: () => runIntercepted("clearAll", [], () => inner.clearAll()),
    getProfile: () => runIntercepted("getProfile", [], () => inner.getProfile()),
    saveProfile: (profile) =>
      runIntercepted("saveProfile", [profile], () => inner.saveProfile(profile)),
    listEquipment: () => runIntercepted("listEquipment", [], () => inner.listEquipment()),
    upsertEquipment: (items) =>
      runIntercepted("upsertEquipment", [items], () => inner.upsertEquipment(items)),
    listIngredients: () => runIntercepted("listIngredients", [], () => inner.listIngredients()),
    upsertIngredients: (items) =>
      runIntercepted("upsertIngredients", [items], () => inner.upsertIngredients(items)),
    listComponents: () => runIntercepted("listComponents", [], () => inner.listComponents()),
    upsertComponents: (items) =>
      runIntercepted("upsertComponents", [items], () => inner.upsertComponents(items)),
    listMeals: () => runIntercepted("listMeals", [], () => inner.listMeals()),
    upsertMeals: (items) => runIntercepted("upsertMeals", [items], () => inner.upsertMeals(items)),
    getActivePlan: (planId) =>
      runIntercepted("getActivePlan", [planId], () => inner.getActivePlan(planId)),
    saveWeeklyPlan: (record) =>
      runIntercepted("saveWeeklyPlan", [record], () => inner.saveWeeklyPlan(record)),
    setShoppingItemChecked: (ingredientId, checked, planId) =>
      runIntercepted("setShoppingItemChecked", [ingredientId, checked, planId], () =>
        inner.setShoppingItemChecked(ingredientId, checked, planId),
      ),
    setIngredientPriceOverride: (ingredientId, pricePerKgEgp, planId) =>
      runIntercepted("setIngredientPriceOverride", [ingredientId, pricePerKgEgp, planId], () =>
        inner.setIngredientPriceOverride(ingredientId, pricePerKgEgp, planId),
      ),
    listBatchSessions: () =>
      runIntercepted("listBatchSessions", [], () => inner.listBatchSessions()),
    recordBatchCompletion: (session) =>
      runIntercepted("recordBatchCompletion", [session], () =>
        inner.recordBatchCompletion(session),
      ),
    listMealHistory: () => runIntercepted("listMealHistory", [], () => inner.listMealHistory()),
    appendMealHistory: (entries) =>
      runIntercepted("appendMealHistory", [entries], () => inner.appendMealHistory(entries)),
    getStreakState: () => runIntercepted("getStreakState", [], () => inner.getStreakState()),
    saveStreakState: (state) =>
      runIntercepted("saveStreakState", [state], () => inner.saveStreakState(state)),
    setZenMode: (enabled) =>
      runIntercepted("setZenMode", [enabled], () => inner.setZenMode(enabled)),
    getMasteryMap: () => runIntercepted("getMasteryMap", [], () => inner.getMasteryMap()),
    exportSnapshot: (exportedAtIso) =>
      runIntercepted("exportSnapshot", [exportedAtIso], () => inner.exportSnapshot(exportedAtIso)),
    importSnapshot: (snapshot) =>
      runIntercepted("importSnapshot", [snapshot], () => inner.importSnapshot(snapshot)),
    importRecipeBundle: (bundle) =>
      runIntercepted("importRecipeBundle", [bundle], () => inner.importRecipeBundle(bundle)),
    saveRecipeMediaBlob: (blobKey, webpBlob) =>
      runDirectIntercepted("saveRecipeMediaBlob", [blobKey, webpBlob], () =>
        inner.saveRecipeMediaBlob(blobKey, webpBlob),
      ),
    getRecipeMediaBlob: (blobKey) =>
      runDirectIntercepted("getRecipeMediaBlob", [blobKey], () =>
        inner.getRecipeMediaBlob(blobKey),
      ),
    deleteRecipeMediaBlob: (blobKey) =>
      runDirectIntercepted("deleteRecipeMediaBlob", [blobKey], () =>
        inner.deleteRecipeMediaBlob(blobKey),
      ),
  };
}
