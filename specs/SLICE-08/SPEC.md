# SPEC: SLICE-08 Kitchen Loadout Grid (`Gear Locker`) & What-If Unlock Drawer

- **Status:** Approved
- **Target Packages:** `packages/ui-app` (consuming `food-core` playability/scheduler functions and `storage-local` `StoragePort`, `DexieStorageAdapter`, and starter seed read-only)
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-08"`

## 1. Outcome & Rationale

Delivers the interactive **Gear Locker** hardware loadout manager and **What-If Unlock Drawer** at `/?view=gear` (while preserving `/` as the `SLICE-07` Primitive Specimen Workbench). Users toggle owned kitchen hardware in `<=60` seconds, preview live unlock/workaround/acceleration impacts before adding any unowned appliance, persist changes immediately to `UserProfile.owned_equipment_ids` via `StoragePort` (`DexieStorageAdapter` IndexedDB in browser), and maintain a verified `0%` uncookable weekly schedule invariant.

## 2. Data Contracts & DTOs

- Uses `EquipmentItem`, `DerivedLoadout`, `PlayabilityEvaluation`, `EquipmentUnlockSimulation`, `SavedWeeklyPlanRecord`, `UserProfile`, `BatchComponent`, and `AssemblyMeal` from `food-core` with zero changes to `packages/food-core/src/types.ts`.
- Uses `StoragePort`, `DexieStorageAdapter`, `InMemoryStorageAdapter`, `DEFAULT_EQUIPMENT_CATALOG`, and `DEFAULT_STARTER_PROFILE` from `storage-local`.
- Pure view model (`src/state/gearLockerModel.ts`) evaluates:
  - `deriveLoadout(profile.owned_equipment_ids, equipmentCatalog)`
  - `evaluateComponentPlayability` & `evaluateMealPlayability` across every catalog recipe
  - `filterPlayableMealIds` (confirming `0%` locked recipes can enter a schedule)
  - `previewEquipmentUnlock(item.id, components, meals, equipmentCatalog, ownedIds)` for each unowned equipment tile
  - `auditActivePlan(activePlan, mealEvaluations)` and automatic re-planning via `generateWeeklyPlan` whenever hardware removal renders any active slot `LOCKED`.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **60-Second Onboarding Gear Locker (`Equipped Rack` & `Unowned Upgrade Grid`):**
   - **Given** a workspace loaded from `StoragePort` (`DexieStorageAdapter` or injected `InMemoryStorageAdapter`)
   - **When** the user navigates to `/?view=gear&lang=en` or `/?view=gear&lang=ar`
   - **Then** the page separates owned equipment in an `--color-surface-rack` strip from unowned hardware in a responsive grid (`repeat(2, minmax(0, 1fr))` on `390px`, `repeat(3, minmax(0, 1fr))` on `1280px`), displaying heat lanes, live playable meal counts, and active covered-skillet workarounds using only the 5 canonical primitives (`Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Button`).
2. **What-If Unlock Drawer Preview Without Premature Mutation:**
   - **Given** any unowned equipment tile in the Upgrade Grid
   - **When** the user taps that unowned tile
   - **Then** an accessible `role="dialog"` drawer (bottom sheet on `390x844`, end-docked overlay drawer on `1280x800`) opens displaying `previewEquipmentUnlock` telemetry (`newly_unlocked_meal_ids`, `upgraded_meal_ids`, `accelerated_component_ids`, resolved bilingual recipe names, and estimated EGP), without calling `saveProfile`; closing via `Escape`, scrim click, or close button writes zero changes, whereas clicking `"Equip in Locker"` equips the appliance cleanly.
3. **Live `UserProfile` Persistence & `0%` Uncookable Schedule Invariant:**
   - **Given** any equip/unequip action (`Equipped Rack` toggle or Drawer `"Equip in Locker"` confirmation)
   - **When** `commitEquipmentSelection` executes
   - **Then** updated `UserProfile.owned_equipment_ids` is persisted via `StoragePort.saveProfile` and survives `page.reload()` in IndexedDB, all active/planner meal pools enforce `0% LOCKED` slots (re-running `generateWeeklyPlan` automatically if an active saved plan loses a required capability, or presenting an explicit `surface="warning"` recovery alert if no valid schedule exists for the remaining hardware), and storage write errors surface inline without silently diverging from stored state.
4. **Bilingual EN/AR RTL & Visual Baselines:**
   - **Given** `390x844` and `1280x800` viewports under `lang="en" dir="ltr"` and `lang="ar" dir="rtl"`
   - **When** running `pnpm --filter ui-app test:visual src/views/gear-locker.spec.ts`
   - **Then** `document.fonts.ready` resolves (`status === "loaded"`), `scrollWidth <= innerWidth`, interactive buttons/tiles measure `>=44px` height, Arabic copy preserves cursive joining without monospace contamination, and visual snapshots match cleanly with animations disabled.

## 4. Hard Invariants

- Strictly consumes `food-core` and `storage-local` only (`eslint.config.mjs` prevents `dexie`, `ingest-tools`, and `node:*` imports in `src/`).
- Reuses only the 5 canonical `src/components/` primitives (`Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Button`).
- Never schedules `OVEN_BAKE` or `MICROWAVE_REHEAT` meals without an active owned appliance or verified workaround.
- Passes `pnpm --filter ui-app lint` (`eslint` + `lint-tokens.mjs`) with zero raw hex colors, zero off-scale pixel/rem literals, zero prose adjectives, and zero anti-feature terms.

## 5. Explicit Non-Goals

- Full Wave A / Wave B Meal Planner grid & Pre-Shop Cross-Off Checklist (`SLICE-09`).
- Today Command View, Low-Battery emergency substitution UI, Wake-Locked Batch Prep Timer, and `vite-plugin-pwa` Service Worker (`SLICE-10`).
- Modifying `packages/storage-local/src/seed.ts` or `packages/food-core/src/types.ts`.

## 6. Verification Command

- Oracle check: `pnpm --filter ui-app test:visual src/views/gear-locker.spec.ts`
- Full gate: `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run && pnpm --filter ui-app build`
