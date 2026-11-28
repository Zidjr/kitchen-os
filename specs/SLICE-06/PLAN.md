# PLAN: SLICE-06 — Cookbook, YouTube & Deep Research Offline Ingestion CLI

## 1. Scope & Exact File Manifest

1. `eslint.config.mjs` — Enforce `packages/ingest-tools/src/**/*.ts` import boundary (may depend only on `food-core`, never `storage-local`, `ui-app`, `react`, or `dexie`).
2. `packages/ingest-tools/package.json` & `pnpm-lock.yaml` — Workspace package manifest (`"food-core": "workspace:*"`, scripts `typecheck`, `lint`, `test`, `validate:starter`; zero new npm dependencies) + pnpm lockfile workspace registration.
3. `packages/ingest-tools/tsconfig.json` — Extends `../../tsconfig.base.json`, includes `src/**/*.ts`, `src/**/*.d.ts`, `vitest.config.ts`.
4. `packages/ingest-tools/vitest.config.ts` — Vitest config (`environment: "node"`, `include: ["src/**/*.test.ts"]`).
5. `packages/ingest-tools/src/node-builtins.d.ts` — Minimal strict TypeScript declarations for built-in Node modules (`node:fs`, `node:path`, `node:os`, `node:url`, `node:child_process`, `node:module`, `process`).
6. `packages/ingest-tools/scripts/audit_cookbook.py` — Enhanced PDF/EPUB CLI (`--help`, `toc` with heuristic PDF scan fallback, `search`, `extract` with glyph-distortion detector, stdlib ZIP/OPF/HTML EPUB fallback + `--require-optional-deps`).
7. `packages/ingest-tools/scripts/fetch_yt_transcript.py` — Enhanced YouTube/subtitle CLI (`--help`, URL/ID parser, `--vtt`, `--transcript-file`, `--langs`, `--format`, `--max-chars`, clean missing-dependency guidance).
8. `.agents/plugins/kitchen-os-food/skills/food-source-ingest/scripts/{audit_cookbook.py,fetch_yt_transcript.py}` — Thin wrapper entrypoints delegating to `packages/ingest-tools/scripts/`.
9. `packages/ingest-tools/src/validator.ts` — `FORBIDDEN_ANTI_FEATURE_KEYS`, `validateRecipeBundleSchema`, `canonicalizeRecipeBundle`, `serializeCanonicalRecipeBundle`.
10. `packages/ingest-tools/src/domain-audit.ts` — `DEFAULT_CONSTRAINED_EQUIPMENT`, `DEFAULT_CONSTRAINED_LOADOUT_IDS`, `checkMacroChecksum`, `auditRecipeBundleDomain` (reusing `food-core` playability, economics, `isDessertSlotCompliant`, and `generateWeeklyPlan`).
11. `packages/ingest-tools/src/cli.ts` & `packages/ingest-tools/bin/validate-bundle.mjs` — CLI runner (`--help`, `--input`, `--out`, `--report`, `--check-weekly-plan`, `--allow-missing-arabic`) + Node `registerHooks` loader.
12. `packages/ingest-tools/src/index.ts` — Public TypeScript API exports.
13. `packages/ingest-tools/bundles/egypt-starter-bundle.json` — Curated 18-recipe verified Egypt Nov-2026 starter `RecipeBundle` JSON.
14. `packages/ingest-tools/src/{validator,domain-audit,cli,boundary-edges}.test.ts` — Red-Green TDD oracle, CLI, and boundary/error-path verification tests reading `fixtures/SLICE-06/oracle.json`.
15. `.harness/feature_list.json`, `.harness/PROGRESS.md` — Flip `SLICE-06` pass flag and record handoff after `spec-auditor` sign-off.

## 2. Exported Interfaces (`packages/ingest-tools/src/`)

```ts
export interface MacroChecksumInput {
  readonly protein_g: number;
  readonly carbs_g: number;
  readonly fat_g: number;
  readonly reported_kcal: number;
  readonly tolerance_ratio?: number;
}

export interface BundleAuditOptions {
  readonly owned_equipment_ids?: readonly string[];
  readonly require_arabic_copy?: boolean;
  readonly check_weekly_plan?: boolean;
}

export function validateRecipeBundleSchema(raw: unknown): Result<RecipeBundle>;
export function canonicalizeRecipeBundle(bundle: RecipeBundle): RecipeBundle;
export function serializeCanonicalRecipeBundle(bundle: RecipeBundle): Result<string>;
export function checkMacroChecksum(input: MacroChecksumInput): Result<MacroChecksumResult>;
export function auditRecipeBundleDomain(
  bundle: RecipeBundle,
  options?: BundleAuditOptions,
): Result<BundleDomainAuditReport>;
export function runValidateCli(argv: readonly string[]): Promise<number>;
```

## 3. Verification Matrix

- `validator.test.ts`: valid bundle parsing, canonical byte determinism, forbidden anti-feature rejection across nested keys, non-finite numbers, duplicate IDs, dangling component/ingredient/sauce IDs, impossible kcal < 4P+9F ingredient rejection, and macro checksum tolerance checks.
- `domain-audit.test.ts`: default constrained equipment gate (`0 LOCKED`, `WORKAROUND_UNLOCKED` detection for adapted oven/microwave recipes, explicit rejection of unadapted oven/microwave items), `150–300 kcal` / `>=20g P` / `<=6g F` / `<=5 min` dessert compliance, bilingual EN/AR checks, exact match to `fixtures/SLICE-06/oracle.json` (`absTol = 1e-6`), and full 7-day `generateWeeklyPlan` feasibility on `bundles/egypt-starter-bundle.json`.
- `cli.test.ts`: `--help` flags, live PDF inspection on `The Anabolic Cookbook 2.0.pdf` (`outline`) and `FIT FOODIE.pdf` (`heuristic_scan` + `has_glyph_distortion: true`), temporary offline EPUB archive (`toc`/`search`/`extract` via stdlib fallback + `--require-optional-deps` missing-lib error), temporary `.vtt` & `--transcript-file` cleaning, missing YouTube dep error message on remote URL, and `bin/validate-bundle.mjs` E2E run on `bundles/egypt-starter-bundle.json`.
