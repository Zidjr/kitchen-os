# PLAN: SLICE-10 Today Command View, Daily Dessert Reward, Low-Battery Hatch, Wake-Locked Batch Mode & Offline PWA

## File Touch Map

1. **Specification & Design Tokens:**
   - `specs/SLICE-10/SPEC.md` (new)
   - `specs/SLICE-10/PLAN.md` (new)
   - `packages/ui-app/design/tokens.json` (`zIndex.sticky` token)
   - `packages/ui-app/src/styles/tokens.css` (compiled via `pnpm --filter ui-app tokens:build`)
2. **Offline PWA Manifest & Build-Time Service Worker:**
   - `packages/ui-app/public/manifest.webmanifest` (new)
   - `packages/ui-app/public/icon.svg` (new)
   - `packages/ui-app/index.html` (manifest link, SVG icon link, theme meta)
   - `packages/ui-app/vite.config.ts` (zero-dependency `closeBundle` precache `dist/sw.js` emitter)
   - `packages/ui-app/src/pwa/registerSw.ts` (new, production Service Worker registration & offline status subscription)
   - `packages/ui-app/src/pwa/useWakeLock.ts` (new, Screen Wake Lock acquire, `visibilitychange` reacquisition, release cleanup, manual fallback state)
   - `packages/ui-app/src/main.tsx` (invoke `registerServiceWorker()` on browser boot)
3. **Pure Model & Storage Adapters:**
   - `packages/ui-app/src/state/todayBatchModel.ts` (new: day meal selection, consumed protein bar math, `"Ate This"` history persistence, `"Low Battery Today"` shift & plan rebuild/save, batch timeline projection, `PRO_CARD` mastery tiers, `Zen Mode` projection via `projectRetentionDisplay`, JSON/Markdown export builders)
4. **Views & App Shell Routing:**
   - `packages/ui-app/src/App.tsx` (extend `AppView` with `"today"` and `"batch"` routes cleanly without touching `"specimen"`, `"gear"`, or `"planner"`)
   - `packages/ui-app/src/views/TodayCommandView.tsx` & `TodayCommandView.module.css` (new)
   - `packages/ui-app/src/views/BatchModeView.tsx` & `BatchModeView.module.css` (new)
5. **TDD & Playwright Test Suites:**
   - `packages/ui-app/src/views/today-and-batch.test.tsx` (new: Red-Green React/Unit/Contract/Fault suite)
   - `packages/ui-app/src/views/today-and-batch.spec.ts` + baseline PNG snapshots (new: EN/AR mobile/desktop visual + IndexedDB + Wake Lock + Offline PWA E2E)

## Execution Phases

1. **Stage 1:** Create specs, update `tokens.json`, rebuild CSS tokens, and verify `pnpm --filter ui-app lint`.
2. **Stage 2 (Red Tests):** Write failing tests in `packages/ui-app/src/views/today-and-batch.test.tsx` and `today-and-batch.spec.ts` covering all EARS criteria and run them to confirm expected initial Red failures.
3. **Stage 3 (Green Implementation):** Implement PWA shell (`manifest.webmanifest`, `icon.svg`, `vite.config.ts`, `registerSw.ts`), `useWakeLock.ts`, `todayBatchModel.ts`, `TodayCommandView`, `BatchModeView`, and `App.tsx` routes cleanly until all tests & visual checks pass.
4. **Stage 4 (Inspect, Fault-Inject, Audit & Merge):** Inspect every generated PNG screenshot via `read_file`, run `ui-app` + full workspace test/lint/typecheck/build gates, run manual logic perturbation fault injection, run independent `spec-auditor`, flip `SLICE-10` `"passes": true` in `.harness/feature_list.json`, prepend handoff to `.harness/PROGRESS.md`, and merge `feat/SLICE-10` into `main` cleanly.
