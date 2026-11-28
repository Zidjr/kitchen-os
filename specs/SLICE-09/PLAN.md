# PLAN: SLICE-09 — 3-Minute Lock & Shuffle Weekly Planner & Package-Overlap Grocery List

## 1. Scope & Exact File Manifest

1. `specs/SLICE-09/{SPEC,PLAN}.md` — Approved slice contract and file/test plan.
2. `packages/ui-app/design/tokens.json` & `packages/ui-app/src/styles/tokens.css` — Additive semantic dimension token `--size-price-input` (`104px`) for inline EGP `/kg` checklist inputs.
3. `packages/ui-app/src/state/weeklyPlannerModel.ts` — Pure planner view model builder (`applyIngredientPriceOverrides`, `rebuildWeeklyPlanResult`, `buildWeeklyPlannerViewModel`, `getRankedMealSwapsForSlot`), deterministic initialization (`ensureInitialWeeklyPlan`), and transactional storage mutators (`toggleSlotLock`, `shuffleUnlockedSchedule`, `commitMealSwap`, `commitShoppingCrossOff`, `commitIngredientPriceOverride`) with pre-read & failure rollback.
4. `packages/ui-app/src/views/MealSwapDrawer.tsx` — Accessible `role="dialog"` marginal-grocery-delta replacement drawer reusing `Card`, `MetricPill`, and `Button` with keyboard focus trap, `Escape`/scrim dismiss, focus restoration, and modal-safe inline errors.
5. `packages/ui-app/src/views/GroceryChecklistSection.tsx` — Aisle-grouped (`AISLE_ORDER`) Pre-Shop Cross-Off checklist and inline local EGP `/kg` override form reusing `Card`, `MetricPill`, `ProgressBar`, and `Button`.
6. `packages/ui-app/src/views/WeeklyPlannerView.tsx` & `packages/ui-app/src/views/WeeklyPlannerView.module.css` — Responsive EN/AR RTL Weekly Planner view following `LAYOUT_SPECS.md` Blueprint C (`4`-pill telemetry strip, `1fr`/`repeat(2, minmax(0, 1fr))` Wave A & Wave B cards, checklist section, recovery alert cards).
7. `packages/ui-app/src/App.tsx` — Add `planner` (`?view=planner`) route and workspace nav bar in planner view while preserving `/` (`specimen`) and `/?view=gear` (`gear`) pixels cleanly.
8. `packages/ui-app/src/views/weekly-planner.test.tsx` — Vitest DOM + `createSpyStoragePort(new InMemoryStorageAdapter())` suite covering initial plan generation, lock preservation across shuffle, Swap Drawer marginal deltas & escape isolation, Cross-Off math & persistence, EGP price override validation/reset/math, Arabic RTL rendering, and storage failure rollback.
9. `packages/ui-app/src/views/weekly-planner.spec.ts` (+ Playwright PNG baselines under `src/views/weekly-planner.spec.ts-snapshots/`) — Cross-viewport (`390x844` & `1280x800`) EN/AR visual snapshots, open Swap Drawer baseline, and live IndexedDB persistence across `page.reload()`.
10. `.harness/feature_list.json`, `.harness/PROGRESS.md` — Final ledger update after fresh-context `spec-auditor` sign-off.

## 2. Exported Contracts (`packages/ui-app/src/state/weeklyPlannerModel.ts`)

```ts
export interface WeeklyTelemetrySummary {
  readonly weeklyGroceryCost: number;
  readonly weeklyBudgetCap: number;
  readonly budgetDelta: number;
  readonly withinBudget: boolean;
  readonly avgDailyProteinG: number;
  readonly packageWasteAdjustedG: number;
  readonly wasteAvoidedG: number;
  readonly activePrepWallClockMin: number;
  readonly allPerishablesOverlapOk: boolean;
  readonly currency: CurrencyCode;
}

export interface AisleChecklistGroup {
  readonly aisle: ShoppingAisle;
  readonly items: readonly ShoppingListItem[];
}

export interface WeeklyPlannerViewModel {
  readonly planRecord: SavedWeeklyPlanRecord;
  readonly effectivePlan: WeeklyPlanResult;
  readonly lockedSlotKeys: ReadonlySet<string>;
  readonly checkedIngredientIds: ReadonlySet<string>;
  readonly priceOverridesEgp: Readonly<Record<string, number>>;
  readonly telemetry: WeeklyTelemetrySummary;
  readonly aisleGroups: readonly AisleChecklistGroup[];
  readonly totalShoppingItems: number;
  readonly checkedShoppingItemsCount: number;
  readonly audit: ActiveScheduleAudit;
}
```

## 3. Verification Matrix

- `weekly-planner.test.tsx`: Validates auto-generation (`activePlan === null`), 4-pill telemetry strip, locked-slot preservation on `Shuffle Unlocked`, ascending `marginal_grocery_delta` swap drawer & cancel isolation, Cross-Off subtraction & rollback on `STORAGE_WRITE_FAILED`, EGP price validation/override/reset, and EN/AR RTL strings.
- `weekly-planner.spec.ts`: Validates `390x844` & `1280x800` EN LTR + AR RTL screenshots (`document.fonts.ready`, `scrollWidth <= innerWidth`, `>=44px` tap targets), open Swap Drawer baseline, IndexedDB `page.reload()` persistence (Lock + Cross-Off + Price Override + Shuffle), and `SLICE-07`/`SLICE-08` non-regression (`pnpm --filter ui-app test:visual`).
