# SPEC: SLICE-07 W3C 2025.10 Design Token System & Tactile Workbench Primitives

- **Status:** Approved
- **Target Packages:** `packages/ui-app` (`food-core` and `storage-local` read-only types/seed consumption; zero edits to domain or storage packages)
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-07"`

## 1. Outcome & Rationale

Delivers the Stage 1 W3C 2025.10 design token specification and responsive/RTL layout architecture alongside the 5 One-Component-per-Job tactile primitives (`Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Button`), static token linter integration in `pnpm -r lint`, bilingual English + Egyptian-Arabic specimen workbench, and cross-viewport Playwright visual baselines (`390x844` and `1280x800`).

## 2. Data Contracts & DTOs

- Reuses existing `EquipmentItem`, `EquipmentCategory`, and `Capability` types from `packages/food-core` and `DEFAULT_EQUIPMENT_CATALOG` from `packages/storage-local` for specimen rendering (`SLICE-07` makes zero changes to `packages/food-core/src/types.ts`).
- Design token schema (`design/tokens.json`): strict W3C DTCG 2025.10 two-tier structure (`primitive` and `semantic`) with `$type` and `$value` on every leaf token and `{primitive.*}` alias resolution.
- Compiled custom properties (`src/styles/tokens.css`): deterministic `:root` declarations covering `--color-surface-*`, `--color-text-*`, `--color-border-*`, `--color-accent-*`, `--space-*`, `--radius-*`, `--font-*`, `--duration-*`, `--shadow-*`, `--size-*`, and `--border-width-*`.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **Stage 1 W3C 2025.10 Token Compilation & Drift Guard:**
   - **Given** `packages/ui-app/design/tokens.json` and `packages/ui-app/design/LAYOUT_SPECS.md` authored prior to React components
   - **When** running `compile-tokens.mjs` and `compile-tokens.mjs --check`
   - **Then** every semantic alias resolves without missing/circular references, all required semantic CSS variable namespaces emit deterministically to `src/styles/tokens.css`, and manual drift triggers exit code `1`.
2. **Static Token Linter & Layer Boundaries (`pnpm -r lint`):**
   - **Given** CSS Modules and TSX files inside `packages/ui-app/src/`
   - **When** invoking `pnpm --filter ui-app lint` (ESLint + `scripts/lint-tokens.mjs`)
   - **Then** imports from `dexie`, `ingest-tools`, or `node:*` inside `src/`, raw hex colors (`#...`), `rgb()`/`rgba()`/`hsl()`/`oklch()` literals, off-scale spacing/font/radius numeric literals, undefined `var(--...)` custom properties, prose UI adjectives, and banned anti-feature terms fail non-zero cleanly.
3. **One-Component-per-Job Primitives & Bilingual RTL Specimen:**
   - **Given** the 5 canonical primitives (`Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Button`)
   - **When** mounted in Vitest DOM tests and the Playwright Primitive Specimen Workbench (`?lang=en` and `?lang=ar`)
   - **Then** every interactive control satisfies `>=44px` hit height, `GearTile` toggles `aria-pressed`, `ProgressBar` exposes `role="progressbar"` with neutral units (`g protein`, `EGP`, `min`), `dir="auto"` / `dir="rtl"` wraps Egyptian-Arabic labels with zero horizontal overflow (`scrollWidth <= innerWidth`), and zero dense macro charts or banned anti-features appear.
4. **Playwright Visual Baselines (`390x844` & `1280x800`):**
   - **Given** compiled self-hosted `@fontsource-variable/*` fonts and production Vite preview build
   - **When** running `pnpm --filter ui-app test:visual src/components/primitives.spec.ts`
   - **Then** `document.fonts.ready` resolves (`status === "loaded"`), no console/page errors occur, and `toHaveScreenshot({ animations: "disabled", fullPage: true })` passes across EN and AR baselines on both `390x844` and `1280x800`.

## 4. Hard Invariants

- Dependency boundary: `ui-app -> food-core, storage-local` only (`eslint.config.mjs`).
- Zero emojis, zero raw hex literals (`#xxxxxx`), zero magic spacing/font `px` literals outside `tokens.json` / `tokens.css`, zero prose UI adjectives.
- Strict WCAG AA legibility (`>=4.5:1` contrast) and zero anti-feature copy (`calorie_diary`, `health_score`, `hp_loss`, `leaderboard`, `retailer_checkout`).

## 5. Explicit Non-Goals

- Excludes `SLICE-08` Gear Locker profile persistence / What-If Unlock Drawer workflow, `SLICE-09` Weekly Planner & Grocery List views, `SLICE-10` Today Command View / Wake-Locked Batch Mode / `vite-plugin-pwa` Service Worker registration, and full application routing.

## 6. Verification Command

- Oracle check: `pnpm --filter ui-app test:visual src/components/primitives.spec.ts`
- Full gate: `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run && pnpm --filter ui-app build`
