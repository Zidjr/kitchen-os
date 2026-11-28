---
name: tactile-ui-deconstructor
description: >-
  Two-Stage Visual-to-Code workflow for packages/ui-app establishing W3C 2025.10
  design/tokens.json and design/LAYOUT_SPECS.md before writing React code, then
  verifying with token linters and Playwright visual snapshots. Use for
  SLICE-07 through SLICE-10 UI tasks. Do NOT use when implementing pure domain
  math in packages/food-core, IndexedDB adapters, or recipe ingestion scripts.
---

# Tactile UI Deconstructor (Two-Stage Visual-to-Code)

Build **Kitchen OS (`packages/ui-app`)** around a warm **Tactile Culinary Workbench** aesthetic with zero ad-hoc hex colors, pixel guessing, or generic dashboard bloat.

## Stage 1 — Tokens & Layout Geometry (Zero React Code Permitted)

Do NOT create `.tsx` component files until Stage 1 artifacts are written and reviewed:

1. **Author `packages/ui-app/design/tokens.json` (W3C 2025.10 Format):**
   - Split cleanly into **Primitive** and **Semantic** token collections using strict `$value` and `$type` properties (`color`, `dimension`, `fontFamily`, `duration`).
   - Emit semantic CSS custom properties (`--color-surface-*`, `--color-text-*`, `--color-accent-*`, `--space-*`, `--radius-*`, `--font-*`) consumed by CSS/components.
2. **Author `packages/ui-app/design/LAYOUT_SPECS.md`:**
   - Specify explicit CSS Grid / Flexbox tracks, gap tokens, max-width containers, Arabic RTL (`dir="auto"`) flow rules, and responsive breakpoints for BOTH **`390px` (mobile portrait)** and **`1280px` (desktop workbench)** viewports.
   - Lock the **Today Command View** to 3 focus cards (`Next Assembly <=10m`, `Protein Floor Bar`, `Highlighted Dessert Reward Slot`) keeping dense charts out of default view (`docs/PRD.md` §5).
   - Define tactile **Wake-Locked Batch Mode** banner/step cards and **Pre-Shop Cross-Off** aisle checklist slots.

## Stage 2 — Canonical Component Implementation & Visual Verification

1. **One Component per Job:** Implement and reuse canonical primitives (`Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Button`). Ask first before introducing any new UI primitive (`AGENTS.md`).
2. **Zero Literal / Anti-Feature Violations:**
   - Use ONLY semantic CSS custom properties from `design/tokens.json`.
   - Zero raw hex literals (`#xxxxxx`), magic pixel values, or prose UI adjectives (`"sleek"`, `"modern"`, `"vibrant"`).
   - Display neutral bilingual metrics (`g protein`, `g fat`, `EGP`, `min`); zero Health Scores, calorie diary forms, gram pantry counters, HP damage, or leaderboards.
3. **Screen Wake Lock Integration (`Batch Mode`):**
   - Request `navigator.wakeLock?.request("screen")` while an active batch timer runs, reacquire on `document.visibilitychange` (`visibilityState === "visible"`), and render a calm manual-keep-awake notice if unsupported.
4. **Static Token Linting:**
   - Run `pnpm -r lint` plus `npx impeccable detect src/` (when `impeccable` CLI is installed) and eliminate every raw literal or off-scale warning.
5. **Visual Snapshot Gate (390px + 1280px):**
   - In Playwright visual specs (`pnpm --filter ui-app test:visual <spec>`), wait for `await page.evaluate(() => document.fonts.ready)` and assert `expect(page).toHaveScreenshot({ animations: "disabled" })` across both `390x844` and `1280x800` viewports.
6. **Fresh-Context Audit:** Submit tokens, `LAYOUT_SPECS.md`, component diff, and snapshot outputs to `spec-auditor` and obtain `AUDIT PASSED`.

## Validation / Gotchas Checklist

- [ ] Stage 1 (`design/tokens.json` + `design/LAYOUT_SPECS.md`) completed BEFORE any `.tsx` UI edit.
- [ ] Grep check finds zero `#([0-9a-fA-F]{3,8})` literals outside `design/tokens.json` / generated CSS token files.
- [ ] Arabic RTL (`name_ar`, `method_note_ar`) wraps cleanly at `390px` without horizontal overflow.
- [ ] Playwright snapshots disable animations and await `document.fonts.ready` to prevent flake.
