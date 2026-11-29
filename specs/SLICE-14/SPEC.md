# SLICE-14 Specification — Gear Locker Daylight Pegboard & What-If Unlock Drawer

## 1. Objective
Upgrade Kitchen OS's Gear Locker into a tactile daylight pegboard where owned hardware sockets sit raised on glazed stoneware with Herb Sage borders, stored hardware sits recessed in clay cavities, and unowned "+1 Upgrade" blueprints appear with dashed drafting outlines, Wishlist pins, and a Cozy Drawer Settle What-If Unlock Inspector.

## 2. Visual & Interaction Contract
1. **3-State Physical Socket Elevation (`GearTile`)**:
   - **Equipped Owned (`data-socket-state="equipped"`)**: Raised `--color-surface-card` tile, `--dtcg-border-equipped-slot` (`2px solid` Herb Sage), `--dtcg-shadow-equipped-bevel` (`3px` dark sage bevel), `--dtcg-color-accent-sage-tint` icon surface, active burner indicator, and canonical `<Icon rtl="never" filled />`.
   - **Stored / Recessed Owned (`data-socket-state="stored"`)**: Recessed `--color-surface-inset` cavity with `--dtcg-shadow-recessed-socket` and reduced icon opacity (`0.65`).
   - **Unowned "+1 Upgrade" Blueprint (`data-socket-state="blueprint"`)**: `--dtcg-border-blueprint-slot` (`1.5px dashed`), `--color-surface-blueprint` surface, monochrome silhouette icon, `+N recipes` connector pill, and Wishlist pin button (`data-testid="wishlist-toggle-<id>"`).
2. **Daylight Pegboard & Filter Controls**:
   - Recessed pegboard tray (`--color-surface-inset`, `padding: var(--space-3)`) with `64px` tabular summary bar (`N Equipped · M Playable Recipes`).
   - Filter pills (`>=44px` height): `All Gear`, `Equipped`, `+1 Upgrades`, and `Wishlist` (persisted in `localStorage`).
   - Preserves all SLICE-08 `data-testid` contracts (`equipped-rack`, `unowned-upgrade-grid`, `gear-tile-*`, `equipped-count`, `heat-lanes-count`, `playable-meals-count`, `workaround-count`, `schedule-guard-pill`).
3. **What-If Unlock Drawer & Desktop Split Inspector**:
   - Mobile (`390x844`): 2-column pegboard grid (`min-height: 124px`) and bottom sheet (`max-height: 72dvh`) animating with `400ms` Cozy Drawer Settle (`--dtcg-motion-transition-cozy-drawer-ease`, zero bounce, disabled under `prefers-reduced-motion`).
   - Desktop (`1280x800`): `minmax(0, 7fr) minmax(380px, 5fr)` split workspace showing the grouped pegboard alongside a permanent right-hand What-If Unlock Inspector with `4:3` `RecipePlateMedia` miniature thumbnails.
   - Modal `what-if-drawer` preserves strict 2-button Tab focus trap (`drawer-equip-button` <-> `drawer-close-button`), Escape dismissal, backdrop dismissal, and zero premature `saveProfile` writes.

## 3. Acceptance Criteria
- `npm run typecheck`, `npm run lint`, and `npm test --workspace=ui-app` pass with zero errors.
- All 15 existing `gear-locker.test.tsx` tests pass unmodified alongside new `gear-locker-pegboard.test.tsx`.
- Visual inspection on `390x844` and `1280x800` in EN LTR, AR RTL, and Evening Stovetop Dark confirms zero overflow and crisp physical socket elevation.
