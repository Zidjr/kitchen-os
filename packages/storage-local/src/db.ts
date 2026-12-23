import Dexie, { type Table } from "dexie";
import type { Recipe, UserProfile, WeeklyPlan, WorkspaceBackupV2 } from "food-core";
import { DEFAULT_PROFILE_V2 } from "./catalog.js";
import {
  blobToUint8Array,
  bytesToBlob,
  encodeImageTo4x3Webp,
  resolveRecipeMediaBlobKey,
} from "./media-store.js";

export interface StoredAppState {
  readonly profile: UserProfile;
  readonly customRecipes: readonly Recipe[];
  readonly priceOverrides: Readonly<Record<string, number>>;
  readonly checkedIngredientIds: readonly string[];
  readonly activePlan: WeeklyPlan | null;
}

export interface KitchenStore {
  loadState(): Promise<StoredAppState>;
  saveProfile(profile: UserProfile): Promise<void>;
  saveActivePlan(plan: WeeklyPlan | null): Promise<void>;
  savePriceOverrides(overrides: Readonly<Record<string, number>>): Promise<void>;
  saveCheckedIngredients(ids: readonly string[]): Promise<void>;
  saveCustomRecipe(recipe: Recipe): Promise<void>;
  deleteCustomRecipe(recipeId: string): Promise<void>;
  saveRecipePhoto(recipeId: string, file: Blob): Promise<string>;
  getRecipePhoto(blobKey: string): Promise<Blob | null>;
  exportBackup(): Promise<WorkspaceBackupV2>;
  importBackup(backup: WorkspaceBackupV2): Promise<StoredAppState>;
}

interface KvRow {
  key: string;
  value: unknown;
}

interface PhotoRow {
  key: string;
  bytes: Uint8Array;
  mimeType: string;
}

class KitchenOsV2Dexie extends Dexie {
  kv!: Table<KvRow, string>;
  custom_recipes!: Table<Recipe, string>;
  photos!: Table<PhotoRow, string>;

  constructor(name: string = "kitchen_os_v2") {
    super(name);
    this.version(1).stores({
      kv: "key",
      custom_recipes: "id",
      photos: "key",
    });
  }
}

function validateBackup(raw: unknown): WorkspaceBackupV2 {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid backup JSON");
  }
  const obj = raw as Partial<WorkspaceBackupV2>;
  if (obj.schema_version !== "2.0" || !obj.profile || typeof obj.profile !== "object") {
    throw new Error("Unsupported backup schema version (expected 2.0)");
  }
  return {
    schema_version: "2.0",
    exported_at: typeof obj.exported_at === "string" ? obj.exported_at : new Date().toISOString(),
    profile: { ...DEFAULT_PROFILE_V2, ...obj.profile },
    custom_recipes: Array.isArray(obj.custom_recipes) ? obj.custom_recipes : [],
    price_overrides_egp:
      obj.price_overrides_egp && typeof obj.price_overrides_egp === "object"
        ? obj.price_overrides_egp
        : {},
    checked_ingredient_ids: Array.isArray(obj.checked_ingredient_ids)
      ? obj.checked_ingredient_ids
      : [],
    active_plan: obj.active_plan ?? null,
  };
}

export class DexieKitchenStore implements KitchenStore {
  private readonly db: KitchenOsV2Dexie;

  constructor(dbName: string = "kitchen_os_v2") {
    this.db = new KitchenOsV2Dexie(dbName);
  }

  async loadState(): Promise<StoredAppState> {
    const [profileRow, planRow, priceRow, checkedRow, customRecipes] = await Promise.all([
      this.db.kv.get("profile"),
      this.db.kv.get("active_plan"),
      this.db.kv.get("price_overrides"),
      this.db.kv.get("checked_ingredients"),
      this.db.custom_recipes.toArray(),
    ]);

    const profile: UserProfile =
      profileRow && typeof profileRow.value === "object" && profileRow.value !== null
        ? { ...DEFAULT_PROFILE_V2, ...(profileRow.value as Partial<UserProfile>) }
        : DEFAULT_PROFILE_V2;

    const activePlan = (planRow?.value as WeeklyPlan | null | undefined) ?? null;
    const priceOverrides = (priceRow?.value as Readonly<Record<string, number>> | undefined) ?? {};
    const checkedIngredientIds = Array.isArray(checkedRow?.value)
      ? (checkedRow.value as string[])
      : [];

    return {
      profile,
      customRecipes,
      priceOverrides,
      checkedIngredientIds,
      activePlan,
    };
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    await this.db.kv.put({ key: "profile", value: profile });
  }

  async saveActivePlan(plan: WeeklyPlan | null): Promise<void> {
    await this.db.kv.put({ key: "active_plan", value: plan });
  }

  async savePriceOverrides(overrides: Readonly<Record<string, number>>): Promise<void> {
    await this.db.kv.put({ key: "price_overrides", value: overrides });
  }

  async saveCheckedIngredients(ids: readonly string[]): Promise<void> {
    await this.db.kv.put({ key: "checked_ingredients", value: [...ids] });
  }

  async saveCustomRecipe(recipe: Recipe): Promise<void> {
    await this.db.custom_recipes.put({ ...recipe, is_custom: true });
  }

  async deleteCustomRecipe(recipeId: string): Promise<void> {
    await this.db.custom_recipes.delete(recipeId);
  }

  async saveRecipePhoto(recipeId: string, file: Blob): Promise<string> {
    const encoded = await encodeImageTo4x3Webp(file);
    const bytes = await blobToUint8Array(encoded.blob);
    const key = resolveRecipeMediaBlobKey(recipeId);
    await this.db.photos.put({ key, bytes, mimeType: encoded.mimeType });
    return key;
  }

  async getRecipePhoto(blobKey: string): Promise<Blob | null> {
    const row = await this.db.photos.get(blobKey);
    if (!row) return null;
    return bytesToBlob(row.bytes, row.mimeType);
  }

  async exportBackup(): Promise<WorkspaceBackupV2> {
    const state = await this.loadState();
    return {
      schema_version: "2.0",
      exported_at: new Date().toISOString(),
      profile: state.profile,
      custom_recipes: state.customRecipes,
      price_overrides_egp: state.priceOverrides,
      checked_ingredient_ids: state.checkedIngredientIds,
      active_plan: state.activePlan,
    };
  }

  async importBackup(backup: WorkspaceBackupV2): Promise<StoredAppState> {
    const valid = validateBackup(backup);
    await this.db.transaction("rw", this.db.kv, this.db.custom_recipes, async () => {
      await this.db.kv.put({ key: "profile", value: valid.profile });
      await this.db.kv.put({ key: "active_plan", value: valid.active_plan });
      await this.db.kv.put({ key: "price_overrides", value: valid.price_overrides_egp });
      await this.db.kv.put({
        key: "checked_ingredients",
        value: [...valid.checked_ingredient_ids],
      });
      await this.db.custom_recipes.clear();
      if (valid.custom_recipes.length > 0) {
        await this.db.custom_recipes.bulkPut(
          valid.custom_recipes.map((r) => ({ ...r, is_custom: true })),
        );
      }
    });
    return this.loadState();
  }
}

export class MemoryKitchenStore implements KitchenStore {
  private profile: UserProfile;
  private activePlan: WeeklyPlan | null;
  private priceOverrides: Readonly<Record<string, number>>;
  private checkedIngredientIds: readonly string[];
  private customRecipes = new Map<string, Recipe>();
  private photos = new Map<string, { bytes: Uint8Array; mimeType: string }>();

  constructor(initial?: Partial<StoredAppState>) {
    this.profile = initial?.profile ?? DEFAULT_PROFILE_V2;
    this.activePlan = initial?.activePlan ?? null;
    this.priceOverrides = initial?.priceOverrides ?? {};
    this.checkedIngredientIds = initial?.checkedIngredientIds ?? [];
    for (const r of initial?.customRecipes ?? []) {
      this.customRecipes.set(r.id, r);
    }
  }

  async loadState(): Promise<StoredAppState> {
    return {
      profile: { ...this.profile },
      customRecipes: Array.from(this.customRecipes.values()),
      priceOverrides: { ...this.priceOverrides },
      checkedIngredientIds: [...this.checkedIngredientIds],
      activePlan: this.activePlan,
    };
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    this.profile = { ...profile };
  }

  async saveActivePlan(plan: WeeklyPlan | null): Promise<void> {
    this.activePlan = plan;
  }

  async savePriceOverrides(overrides: Readonly<Record<string, number>>): Promise<void> {
    this.priceOverrides = { ...overrides };
  }

  async saveCheckedIngredients(ids: readonly string[]): Promise<void> {
    this.checkedIngredientIds = [...ids];
  }

  async saveCustomRecipe(recipe: Recipe): Promise<void> {
    this.customRecipes.set(recipe.id, { ...recipe, is_custom: true });
  }

  async deleteCustomRecipe(recipeId: string): Promise<void> {
    this.customRecipes.delete(recipeId);
  }

  async saveRecipePhoto(recipeId: string, file: Blob): Promise<string> {
    const encoded = await encodeImageTo4x3Webp(file);
    const bytes = await blobToUint8Array(encoded.blob);
    const key = resolveRecipeMediaBlobKey(recipeId);
    this.photos.set(key, { bytes, mimeType: encoded.mimeType });
    return key;
  }

  async getRecipePhoto(blobKey: string): Promise<Blob | null> {
    const row = this.photos.get(blobKey);
    if (!row) return null;
    return bytesToBlob(row.bytes, row.mimeType);
  }

  async exportBackup(): Promise<WorkspaceBackupV2> {
    const state = await this.loadState();
    return {
      schema_version: "2.0",
      exported_at: new Date().toISOString(),
      profile: state.profile,
      custom_recipes: state.customRecipes,
      price_overrides_egp: state.priceOverrides,
      checked_ingredient_ids: state.checkedIngredientIds,
      active_plan: state.activePlan,
    };
  }

  async importBackup(backup: WorkspaceBackupV2): Promise<StoredAppState> {
    const valid = validateBackup(backup);
    this.profile = valid.profile;
    this.activePlan = valid.active_plan;
    this.priceOverrides = valid.price_overrides_egp;
    this.checkedIngredientIds = valid.checked_ingredient_ids;
    this.customRecipes.clear();
    for (const r of valid.custom_recipes) {
      this.customRecipes.set(r.id, { ...r, is_custom: true });
    }
    return this.loadState();
  }
}
