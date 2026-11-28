# PLAN: SLICE-01 — Capability-Based Equipment Loadout, Workarounds & Single-Upgrade Graph

## 1. Scope & Exact File Manifest

Files to create or modify (no edits outside these paths):

1. `packages/food-core/src/types.ts` — Core DTOs (`Capability`, `EquipmentItem`, `Workaround`, `BatchComponent`, `AssemblyMeal`, `Result`, `DomainError`, `PlayabilityEvaluation`, `SingleUpgradePreview`, `EquipmentUnlockSimulation`).
2. `packages/food-core/src/equipment.ts` — Pure evaluators: `deriveLoadout`, `evaluateComponentPlayability`, `evaluateMealPlayability`, `filterPlayableMealIds`, `computeSingleUpgradePreviews`, `previewEquipmentUnlock`.
3. `packages/food-core/src/index.ts` — Re-export public DTOs and equipment functions.
4. `packages/food-core/src/equipment.test.ts` — Oracle-driven Red-Green TDD unit tests reading `fixtures/SLICE-01/oracle.json` + edge-case & fault-injection assertions.

## 2. Exported Signatures

```ts
export function deriveLoadout(
  ownedEquipmentIds: readonly string[],
  catalog: readonly EquipmentItem[],
): Result<DerivedLoadout>;

export function evaluateComponentPlayability(
  component: BatchComponent,
  userCaps: ReadonlySet<Capability>,
): Result<PlayabilityEvaluation>;

export function evaluateMealPlayability(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  userCaps: ReadonlySet<Capability>,
): Result<PlayabilityEvaluation>;

export function filterPlayableMealIds(
  evaluations: readonly PlayabilityEvaluation[],
): readonly string[];

export function computeSingleUpgradePreviews(
  evaluations: readonly PlayabilityEvaluation[],
  catalog: readonly EquipmentItem[],
  ownedEquipmentIds: readonly string[],
): Result<readonly SingleUpgradePreview[]>;

export function previewEquipmentUnlock(
  targetEquipmentId: string,
  components: readonly BatchComponent[],
  meals: readonly AssemblyMeal[],
  catalog: readonly EquipmentItem[],
  ownedEquipmentIds: readonly string[],
): Result<EquipmentUnlockSimulation>;
```

## 3. Layer & Purity Check

- `packages/food-core` imports ZERO external packages, ZERO `node:*`, ZERO DOM/IndexedDB APIs (`eslint` `no-restricted-imports` + `no-restricted-globals` enforced).
- Tests import `fixtures/SLICE-01/oracle.json` strictly in `*.test.ts` (never in `src/equipment.ts`).

## 4. Ordered TDD Test Cases (1:1 with `SPEC.md`)

1. `deriveLoadout`: Egypt baseline loadout (`total_heat_lanes === 1`, exact sorted capabilities), duplicate owned IDs idempotency, empty loadout, unknown ID -> `Err('UNKNOWN_EQUIPMENT_ID')`, duplicate catalog ID -> `Err('DUPLICATE_CATALOG_ID')`, negative/NaN `heat_lanes` / `est_price_egp` -> typed `Err`.
2. `evaluateComponentPlayability`: `UNLOCKED`, `WORKAROUND_UNLOCKED` (with `time_delta_min` & matched accelerators), `LOCKED` when workaround covers only 1 of 2 missing caps, `LOCKED` when workaround `alt_caps` unmet, empty `alt_caps` -> `Err('EMPTY_ALT_CAPS')`, non-finite `time_delta_min` -> `Err('NON_FINITE_NUMBER')`.
3. `evaluateMealPlayability` & `filterPlayableMealIds`: `UNLOCKED`, `WORKAROUND_UNLOCKED`, `LOCKED` (mixed component states), unknown `component_id`/`sauce_id` -> `Err('UNKNOWN_COMPONENT_ID')`, 0% locked meals pass `filterPlayableMealIds`.
4. `computeSingleUpgradePreviews` & `previewEquipmentUnlock`: exact capability grouping (`DRY_CONVECTION -> air_fryer`, `MICROWAVE_REHEAT -> microwave`, `OVEN_BAKE -> builtin_oven` with `workaround_upgrade_ids`), and full `what_if_unlocks` for `air_fryer` (including `comp_unmet_workaround_alt` via `CRISP_AIR_FRY`!) and `builtin_oven` (excluding `comp_airfry_chicken_tenders`).

## 5. Verification Commands

- `pnpm --filter food-core test src/equipment.test.ts`
- `pnpm -r typecheck && pnpm -r lint`
