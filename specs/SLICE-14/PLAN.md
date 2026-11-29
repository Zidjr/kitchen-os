# SLICE-14 Implementation Plan

## 1. Files to Modify / Create
1. `packages/ui-app/src/components/GearTile.tsx` & `GearTile.module.css`:
   - Map equipment catalog IDs to canonical `KitchenGlyphName` via `<Icon rtl="never" />`.
   - Implement 3 physical socket states (`equipped`, `stored`, `blueprint`) with Herb Sage bevel, recessed clay cavity, and dashed blueprint slot tokens.
   - Support sibling Wishlist pin toggle on unowned upgrade shells without nesting interactive buttons.
2. `packages/ui-app/src/views/WhatIfUnlockDrawer.tsx`:
   - Add `4:3` `RecipePlateMedia` miniature previews for unlocked/upgraded recipes.
   - Apply `400ms` Cozy Drawer Settle motion curve (`--dtcg-motion-transition-cozy-drawer-ease`).
   - Export `WhatIfInspectorPanel` for the `1280px` desktop permanent right-hand split inspector while keeping `what-if-drawer` modal focus trap untouched.
3. `packages/ui-app/src/views/GearLockerView.tsx` & `GearLockerView.module.css`:
   - Add recessed pegboard tray, `64px` live tabular header, `All Gear | Equipped | +1 Upgrades | Wishlist` filter chips, `localStorage` wishlist persistence, session-stored socket state, `gearToggle` tactile audio, and `7fr / 5fr` desktop split layout.
4. `packages/ui-app/src/views/gear-locker-pegboard.test.tsx` & `gear-locker-pegboard.spec.ts`:
   - Verify 3-state socket attributes, Wishlist pin persistence & filter, desktop split inspector, RTL layout, and Cozy Drawer previews.

## 2. Verification Plan
- `npm run typecheck`
- `npm run lint`
- `npm test --workspace=ui-app`
