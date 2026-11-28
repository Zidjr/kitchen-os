# SPEC: SLICE-05 Local-First IndexedDB Storage Port, Mastery Tracker & JSON/MD Exporter

- **Status:** Approved
- **Target Packages:** `packages/storage-local`, `packages/food-core` (additive types only)
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-05"`

## 1. Outcome & Rationale

Delivers Milestone M2 offline-first persistence behind a typed `StoragePort` boundary seam backed by both a deterministic `InMemoryStorageAdapter` (for stub/spy contract tests) and a `DexieStorageAdapter` (IndexedDB), pre-loaded with canonical Egypt Nov-2026 staples, forgiving prep streaks with monthly freezes, Zen Mode, Level 1–3 Mastery tracking, and zero-lock-in lossless JSON + bilingual EN/AR Markdown export/import.

## 2. Data Contracts & DTOs (`packages/food-core/src/types.ts`)

Additive extensions backwards compatible with `SLICE-01`–`04`:

- `BatchComponent` & `AssemblyMeal`: optional `readonly name?: string`, `readonly name_ar?: string`.
- `UserProfile`: optional `readonly effort_budget_by_day?: Readonly<Record<number, number>>`, `readonly zen_mode_bool?: boolean`, `readonly mastery_counts?: Readonly<Record<string, number>>`, `readonly streak_freezes_remaining?: number`.
- `DomainErrorCode`: append `"STORAGE_READ_FAILED" | "STORAGE_WRITE_FAILED" | "INVALID_IMPORT_BUNDLE" | "UNSUPPORTED_SCHEMA_VERSION" | "INVALID_DATE_KEY"`.
- Shared DTOs: `RecipeBundle`, `MasteryLevel`, `MasteryCardMode`, `MasteryProgress`, `PrepStreakState`, `BatchSessionRecord`, `SavedWeeklyPlanRecord`, `WorkspaceExportSnapshot`.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **`StoragePort` Boundary Seam & Seed Initialization:**
   - **Given** an empty `InMemoryStorageAdapter` or `DexieStorageAdapter` (IndexedDB)
   - **When** `initialize()` runs once (and optionally a second time after user edits)
   - **Then** the workspace seeds canonical Egypt Nov-2026 staples (all `8` entries from `EGYPT_NOV_2026_STAPLE_CATALOG` plus starter pantry items), `9`-item equipment catalog, default no-oven/no-microwave `UserProfile`, and bilingual starter components/meals (including no-bake Quraish + Greek Yogurt Espresso Protein Tiramisu) idempotently without overwriting existing edits, and never leaks raw Dexie table handles outside `storage-local`.
2. **Weekly Prep Streak, Monthly Freeze & Zen Mode:**
   - **Given** batch session completions keyed by UTC ISO-8601 week (`YYYY-Www`)
   - **When** at least `1` session completes in a week
   - **Then** `current_streak_weeks` increments once per consecutive week (`>=1` batch/wk), missing `1` week in a calendar month auto-consumes the single free monthly Streak Freeze to preserve continuity, a fresh monthly freeze restores on calendar month rollover, missing `2+` consecutive weeks or skipping again with `0` freezes resets `current_streak_weeks` gently (zero HP loss, preserving `longest_streak_weeks`), and `zen_mode_bool === true` hides UI streak counters while persisting underlying completions.
3. **Monotonic Level 1–3 Mastery Counter:**
   - **Given** a `BatchSessionRecord` with `completed_component_ids` and unique `session_id`
   - **When** `recordBatchCompletion` executes (including duplicate replay of the same `session_id`)
   - **Then** unique components advance monotonically once per unique session from **Level 1** (`0–1` cooks -> `GUIDED_FULL`) -> **Level 2** (`2` cooks -> `ASSISTED_QUICK`) -> **Level 3** (`>=3` cooks -> `PRO_CARD`, `is_mastered: true`), syncing `profile.mastery_counts`.
4. **Lossless JSON & Bilingual Markdown Portability + Anti-Feature Bans:**
   - **Given** any populated `WorkspaceExportSnapshot`
   - **When** exporting via `serializeWorkspaceJson` and `exportWorkspaceMarkdown` and importing via `importSnapshot` / `parseRecipeBundleJson`
   - **Then** canonical JSON export is deterministic and `import -> export -> import` preserves exact structural equality across every store; Markdown renders bilingual EN/AR plans, mastery badges, workarounds, and Pre-Shop Cross-Off checklists in EGP; and payloads with `"schema_version !== '1.0'"`, dangling IDs, non-finite numbers, or anti-feature fields (`calorie_diary`, `barcode`, `pantry_grams`, `health_score`, `hp_loss`, `leaderboard`, `retailer_checkout_token`) fail with typed `DomainError`.
5. **Dual-Adapter Parity & Error Recovery:**
   - **Given** identical contract tests parameterized over `createSpyStoragePort(new InMemoryStorageAdapter())` and `new DexieStorageAdapter(...)` (`fake-indexeddb`)
   - **When** running persistence, IndexedDB reopen, Pre-Shop Cross-Off, EGP price overrides, and simulated write/read failures
   - **Then** both adapters satisfy identical postconditions and surface failures as `Result.err("STORAGE_WRITE_FAILED" | "STORAGE_READ_FAILED")`.

## 4. Explicit Non-Goals

- Exclude CLI cookbook/YouTube scrapers (`SLICE-06`), UI components/tokens/Wake Lock (`SLICE-07`–`10`), manual calorie/barcode diaries, gram-level live pantry tracking, Health Scores, HP loss, or retailer checkout tokens.

## 5. Verification Command

- Slice tests: `pnpm --filter storage-local test`
- Full gate: `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run`
