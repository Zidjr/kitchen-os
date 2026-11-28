# PLAN: SLICE-05 — Local-First IndexedDB Storage Port, Mastery Tracker & JSON/MD Exporter

## 1. Scope & Exact File Manifest

Files created or modified inside `SLICE-05` (no unapproved refactors outside these paths):

1. `.agents/plugins/kitchen-os-food/agents/spec-auditor.md` — Update `model: pro` -> `model: inherit`.
2. `.claude/rules/storage-local.md` — Exact mirror of `.agents/plugins/kitchen-os-food/rules/storage-local.md`.
3. `eslint.config.mjs` — Add flat-config import boundary restriction for `packages/storage-local/src/**/*.ts`.
4. `packages/food-core/src/types.ts` — Additive optional `name`/`name_ar` on `BatchComponent` & `AssemblyMeal`, retention fields on `UserProfile`, `RecipeBundle`, retention/mastery/export DTOs, and storage `DomainErrorCode` values.
5. `packages/storage-local/package.json` — Package manifest (`dexie`, `food-core: workspace:*`, `devDependencies: fake-indexeddb`).
6. `packages/storage-local/tsconfig.json` — Extends `../../tsconfig.base.json` with `lib: ["ES2023", "DOM"]`.
7. `packages/storage-local/vitest.config.ts` — Vitest configuration (`environment: "node"`).
8. `packages/storage-local/src/port.ts` — Typed `StoragePort` seam (`Promise<Result<T>>`), `SpyCallRecord`, `createSpyStoragePort`, error/option interfaces.
9. `packages/storage-local/src/retention.ts` — Pure UTC ISO-week helpers, monthly Streak Freeze logic, Zen Mode projection, and Level 1–3 Mastery calculations.
10. `packages/storage-local/src/seed.ts` — Egypt Nov-2026 starter bundle reusing `EGYPT_NOV_2026_STAPLE_CATALOG`, 9-item equipment catalog, default loadout profile, and `createDefaultWorkspaceSeed`.
11. `packages/storage-local/src/portability.ts` — Canonical recursive-sorted JSON serializer/parser, `WorkspaceExportSnapshot` & `RecipeBundle` validator, recursive anti-feature key guard, and bilingual EN/AR Markdown exporter.
12. `packages/storage-local/src/memory-adapter.ts` — `InMemoryStorageAdapter` implementing `StoragePort` with clone isolation & fault-injection support.
13. `packages/storage-local/src/dexie-adapter.ts` — `KitchenOsDatabase` (`Dexie`) + `DexieStorageAdapter` implementing `StoragePort` with atomic RW transactions and injectable `indexedDB`/`IDBKeyRange`.
14. `packages/storage-local/src/index.ts` — Public exports without exposing raw Dexie tables.
15. `packages/storage-local/src/{retention,portability,storage-contract}.test.ts` — Oracle-driven Red-Green TDD + dual-adapter contract test suite reading `fixtures/SLICE-05/oracle.json`.
16. `.harness/feature_list.json`, `.harness/PROGRESS.md` — Slice completion ledger & session handoff.

## 2. Exported Seam Signatures (`packages/storage-local/src/`)

```ts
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
  recordBatchCompletion(
    session: Omit<BatchSessionRecord, "iso_week_key"> & { readonly iso_week_key?: string },
  ): Promise<
    Result<{
      readonly streak_state: PrepStreakState;
      readonly profile: UserProfile;
      readonly duplicate_ignored: boolean;
    }>
  >;
  listMealHistory(): Promise<Result<readonly MealHistoryEntry[]>>;
  appendMealHistory(entries: readonly MealHistoryEntry[]): Promise<Result<void>>;
  getStreakState(): Promise<Result<PrepStreakState>>;
  saveStreakState(state: PrepStreakState): Promise<Result<PrepStreakState>>;
  setZenMode(enabled: boolean): Promise<Result<UserProfile>>;
  getMasteryMap(): Promise<Result<Readonly<Record<string, MasteryProgress>>>>;
  exportSnapshot(exportedAtIso?: string): Promise<Result<WorkspaceExportSnapshot>>;
  importSnapshot(snapshot: WorkspaceExportSnapshot): Promise<Result<void>>;
  importRecipeBundle(bundle: RecipeBundle): Promise<Result<void>>;
}
```

## 3. Verification Matrix

- `retention.test.ts`: ISO week math across year boundaries (`2026-W53` -> `2027-W01`/`W02`), same-week no-double-count, `session_id` idempotency, Nov-2026 freeze consumption + cross-month unused freeze preservation, gentle multi-miss reset, Zen Mode counter hiding, and Level 1–3 transitions matching `oracle.json`.
- `portability.test.ts`: canonical JSON byte parity with `oracle.json`, `import -> export -> import` deep structural equality, bilingual Markdown parity (standard + Zen Mode), `RecipeBundle` validation, and invalid/anti-feature payload rejection.
- `storage-contract.test.ts`: identical behavioral contract suite across `createSpyStoragePort(InMemoryStorageAdapter)` and `DexieStorageAdapter` (`fake-indexeddb`), including IndexedDB reopen persistence, Pre-Shop Cross-Off, price overrides, and simulated I/O error translation.
