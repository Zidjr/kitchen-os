# PLAN: SLICE-07 — W3C 2025.10 Design Token System & Tactile Workbench Primitives

## 1. Scope & Exact File Manifest

1. `.claude/rules/ui-app.md` — Exact mirror of `.agents/plugins/kitchen-os-food/rules/ui-app.md`.
2. `eslint.config.mjs` — Add `eslint-plugin-react-hooks` and `packages/ui-app/src/**/*.{ts,tsx}` import restrictions (`food-core` + `storage-local` only; blocks `dexie`, `ingest-tools`, `node:*`).
3. `specs/SLICE-07/{SPEC,PLAN}.md` — Frozen specification and file/verification plan.
4. `packages/ui-app/design/tokens.json` — Stage 1 W3C 2025.10 Primitive/Semantic token definition (`$type`, `$value`).
5. `packages/ui-app/design/LAYOUT_SPECS.md` — Stage 1 CSS Grid/Flex tracks, RTL logical spacing, `390x844` and `1280x800` responsive specifications across `SLICE-07`–`SLICE-10`.
6. `packages/ui-app/scripts/compile-tokens.mjs` — Zero-dependency W3C 2025.10 token validator & compiler emitting `src/styles/tokens.css` (`--check` drift guard).
7. `packages/ui-app/scripts/lint-tokens.mjs` — Static CSS & TSX token/anti-feature/prose-adjective linter invoked by `pnpm --filter ui-app lint`.
8. `packages/ui-app/src/styles/tokens.css` — Deterministically compiled semantic CSS custom properties.
9. `packages/ui-app/src/styles/global.css` — Tokenized base typography, RTL rules, and layout shell grid matching `LAYOUT_SPECS.md`.
10. `packages/ui-app/package.json`, `.gitignore`, `pnpm-lock.yaml`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `index.html`.
11. `packages/ui-app/src/components/{Card,MetricPill,ProgressBar,GearTile,Button}.{tsx,module.css}` & `src/components/index.ts` — The 5 One-Component-per-Job canonical primitives.
12. `packages/ui-app/src/App.tsx`, `src/App.module.css`, `src/main.tsx` — Bilingual EN/AR Primitive Specimen Workbench using `storage-local` seed hardware catalog and `food-core` types.
13. `packages/ui-app/src/styles/token-linter.test.ts`, `src/components/{primitives,boundary-edges}.test.tsx`, `src/components/primitives.spec.ts` (+ Playwright PNG baselines under `src/components/primitives.spec.ts-snapshots/`).
14. `.harness/feature_list.json`, `.harness/PROGRESS.md` — Flip `SLICE-07` pass flag and record handoff after `spec-auditor` sign-off.

## 2. Exported Primitive Contracts (`packages/ui-app/src/components/`)

```ts
export type CardSurface = "default" | "elevated" | "inset" | "reward" | "warning";
export type PillTone = "neutral" | "sage" | "amber" | "terracotta" | "dessert" | "cobalt";
export type ProgressTone = "primary" | "sage" | "dessert";
export type ButtonVariant = "primary" | "secondary" | "quiet" | "escape";

export interface CardProps {
  readonly as?: "section" | "article" | "div";
  readonly surface?: CardSurface;
  readonly padding?: "sm" | "md" | "lg";
  readonly title?: string;
  readonly subtitle?: string;
  readonly headerAction?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  readonly "data-testid"?: string;
}

export interface MetricPillProps {
  readonly label: string;
  readonly value: string;
  readonly unit?: string;
  readonly tone?: PillTone;
  readonly compact?: boolean;
  readonly className?: string;
}

export interface ProgressBarProps {
  readonly label: string;
  readonly value: number;
  readonly max: number;
  readonly valueText: string;
  readonly tone?: ProgressTone;
  readonly thresholdPct?: number;
  readonly helperText?: string;
}

export interface GearTileProps {
  readonly item: EquipmentItem;
  readonly equipped: boolean;
  readonly locale?: "en" | "ar";
  readonly unlockPreviewText?: string;
  readonly equippedBadgeText?: string;
  readonly lanesLabel?: string;
  readonly onToggle: (equipmentId: string) => void;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: "md" | "lg";
  readonly fullWidth?: boolean;
}
```

## 3. Verification Matrix

- `token-linter.test.ts`: validates W3C 2025.10 schema conformance, zero token-to-CSS drift (`compile-tokens.mjs --check`), required CSS prefix coverage, and negative assertions catching injected `#ff00aa` hex colors, off-scale `px` spacing/font literals, undefined `var(--...)`, banned prose adjectives, and anti-feature copy.
- `primitives.test.tsx`: validates `Card`, `MetricPill`, `ProgressBar` (`role="progressbar"`, neutral unit formatting), `GearTile` (`aria-pressed` toggle, bilingual `name_ar`), and `Button` variants in `jsdom`.
- `primitives.spec.ts` (`pnpm --filter ui-app test:visual src/components/primitives.spec.ts`): validates rendered Specimen Workbench at `390x844` and `1280x800` in both EN (`dir="ltr"`) and Egyptian Arabic (`?lang=ar`, `dir="rtl"`), `document.fonts.ready`, `scrollWidth <= innerWidth`, `>=44px` tactile button/tile dimensions, and `toHaveScreenshot({ animations: "disabled", fullPage: true })`.
