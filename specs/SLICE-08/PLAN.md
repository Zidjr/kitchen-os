# PLAN: SLICE-08 — Kitchen Loadout Grid (`Gear Locker`) & What-If Unlock Drawer

## 1. Scope & Exact File Manifest

1. `specs/SLICE-08/{SPEC,PLAN}.md` — Approved slice contract and file/test plan.
2. `packages/ui-app/design/tokens.json` & `packages/ui-app/src/styles/tokens.css` — Additive semantic tokens `--size-drawer-width-desktop` (`420px`), `--size-drawer-max-height` (`82vh`), `--z-index-overlay` (`30`), and `--z-index-drawer` (`40`).
3. `packages/ui-app/scripts/lint-tokens.mjs` — Scan all `specs/SLICE-*/SPEC.md` documents dynamically alongside `src/**/*` and `design/LAYOUT_SPECS.md`.
4. `packages/ui-app/src/storage/workspaceStorage.ts` — `DexieStorageAdapter` browser workspace singleton and idempotent `loadWorkspaceSnapshotData(port)` loader.
5. `packages/ui-app/src/state/gearLockerModel.ts` — Pure playability/preview evaluator wrapping `food-core` (`deriveLoadout`, `evaluateComponentPlayability`, `evaluateMealPlayability`, `filterPlayableMealIds`, `previewEquipmentUnlock`) plus transactional `commitEquipmentSelection` (`saveProfile` + `generateWeeklyPlan` active-plan guard).
6. `packages/ui-app/src/views/WhatIfUnlockDrawer.tsx` — Accessible bottom/side dialog composing `Card`, `MetricPill`, and `Button` with preview counts, resolved meal/component names, and explicit equip confirmation.
7. `packages/ui-app/src/views/GearLockerView.tsx` & `packages/ui-app/src/views/GearLockerView.module.css` — Responsive bilingual EN/AR Gear Locker view conforming to `LAYOUT_SPECS.md` Blueprint B.
8. `packages/ui-app/src/App.tsx` & `packages/ui-app/src/App.module.css` — Query-param view switcher (`?view=gear` vs default specimen on `/` to keep `SLICE-07` `primitives.spec.ts` green) and injectable `StoragePort` prop.
9. `packages/ui-app/src/views/gear-locker.test.tsx` — Vitest DOM & `createSpyStoragePort(new InMemoryStorageAdapter())` tests covering equip/unequip, What-If preview isolation, active-plan `0%` uncookable re-solve, infeasible warning recovery, and storage write fault handling.
10. `packages/ui-app/src/views/gear-locker.spec.ts` (+ Playwright PNG baselines under `src/views/gear-locker.spec.ts-snapshots/`) — Cross-viewport (`390x844` & `1280x800`), EN/AR RTL, open What-If Drawer visual assertions, and real IndexedDB `page.reload()` persistence test.
11. `.harness/feature_list.json`, `.harness/PROGRESS.md` — Final ledger update after fresh-context `spec-auditor` sign-off.

## 2. Exported Contracts (`packages/ui-app/src/state/gearLockerModel.ts` & `src/views/`)

```ts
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
```

## 3. Verification Matrix

- `gear-locker.test.tsx`: Validates storage initialization, toggle persistence via `saveProfile`, What-If Unlock Drawer isolation before confirm, auto re-plan (`generateWeeklyPlan`) ensuring `0% LOCKED` active slots when removing hardware, warning `Card` on infeasible loadouts, and inline notice on `STORAGE_WRITE_FAILED` fault.
- `gear-locker.spec.ts`: Validates `390x844` & `1280x800` EN LTR + AR RTL rendering, `document.fonts.ready`, `scrollWidth <= innerWidth`, `>=44px` controls, open What-If Drawer snapshot, IndexedDB persistence across `page.reload()`, and `SLICE-07` `primitives.spec.ts` non-regression (`pnpm --filter ui-app test:visual`).
