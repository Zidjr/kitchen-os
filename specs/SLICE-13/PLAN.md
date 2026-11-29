# PLAN: SLICE-13 Today Command View & Recipe Codex Redesign

## Scope & Files

1. `packages/ui-app/src/views/media/DishCard.tsx` + `DishCard.module.css`
   - Strict `4:3` `RecipePlateMedia` frame, top-start Roman `I`/`II`/`III` Mastery Seal, bottom `26%` Warm Espresso scrim holding ONLY Prep Time Pill + `<= 3` monochrome `18x18` gear icons.
   - Title below photo (`line-clamp: 2`), single-row 3-stat tabular strip (`Protein | Fat | Cost EGP`) via `NumericStat`.
   - Visual states: `unlocked`, `workaround` (amber border + badge), `locked` (desaturated `65%` + tap-to-Gear-Locker jump).
2. `packages/ui-app/src/views/TodayCommandView.tsx` + `TodayCommandView.module.css`
   - Keep `data-testid="today-cards-grid"` strictly 3 direct children and preserve every SLICE-10 `data-testid` and mutation contract.
   - Integrate `DishCard` + `1:1` inset clay dashed Batch Base cards + Cook & Snap photo unlock.
   - Upgrade Daily Protein Card with `14px` sunken clay trough, 4 dividers, `80%` brass Dessert Unlock notch, isolated `NumericStat`, and localized `+Ng` feedback pill on meal completion.
   - Upgrade Daily Dessert Reward card with `#FDF1D6` honey-cream, `2px` cocoa-berry rim, and `520ms` 3D card flip upon crossing the `80%` protein threshold (crossfade under `prefers-reduced-motion`).
3. `packages/ui-app/src/views/RecipeCodexView.tsx` + `RecipeCodexView.module.css`
   - `48px` Arabic-normalized instant search (`normalizeArabicSearch`), `>=44px` filter chips (`All`, `Playable`, `Workaround`, `Locked`, `Batch Bases`, `Desserts`), 1-col mobile / 3-col desktop grid, and `520px` slide-over Recipe Sheet previewing Guided vs. Pro steps.
4. `packages/ui-app/src/App.tsx` + `App.module.css`
   - Add `"codex"` view (`?view=codex`), 4-tab `64px` Bottom Nav (`Today`, `Codex`, `Locker`, `Batch`), `48x48` Evening Stovetop Dark toggle (`?theme=evening` / `data-theme`), and `48x48` Audio Mute toggle (`useTactileAudio`).
5. `packages/ui-app/src/views/today-codex-redesign.test.tsx` + `today-codex-redesign.spec.ts`
   - Verify DishCard anatomy, Protein Trough + Dessert Flip, Codex Arabic-normalized search/filters/sheet, and Evening Dark + Mute toggles.
