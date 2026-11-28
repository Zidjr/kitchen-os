# SPEC: SLICE-06 Cookbook, YouTube & Deep Research Offline Ingestion CLI

- **Status:** Approved
- **Target Packages:** `packages/ingest-tools` (Python CLIs + pure TS validator/auditor + thin Node CLI; zero edits to `food-core` or `storage-local`)
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-06"`

## 1. Outcome & Rationale

Delivers Milestone M2 offline ingestion tooling in `packages/ingest-tools`: selective PDF/EPUB cookbook inspection (`audit_cookbook.py`), offline/online YouTube/VTT transcript extraction (`fetch_yt_transcript.py`), a zero-dependency TypeScript `RecipeBundle` schema + domain-invariant validator and canonical CLI (`validateRecipeBundleSchema`, `auditRecipeBundleDomain`, `bin/validate-bundle.mjs`), and a curated **18-recipe verified Egypt Nov-2026 starter library** (`bundles/egypt-starter-bundle.json`, including No-Bake Quraish Espresso Protein Tiramisu) ready for `storage-local` import.

## 2. EARS / Given-When-Then Acceptance Criteria

1. **`audit_cookbook.py` Selective Cookbook Inspector (`--help`, `toc`, `search`, `extract`):**
   - **Given** a local `.pdf` (`pymupdf`) or `.epub` (`ebooklib` when installed, otherwise Python stdlib `zipfile`/`xml`/`html.parser`) cookbook path
   - **When** running `toc`, `search --query`, or `extract --pages|--sections --max-chars`
   - **Then** outline-free PDFs (`FIT FOODIE.pdf`) fall back cleanly to heuristic header scanning (`"toc_source": "heuristic_scan"`), extracted pages containing custom glyph control-character distortion (`\x00-\x1f`, `\ufffd`, private-use codepoints) emit `"has_glyph_distortion": true` + `"glyph_warning"`, EPUB archives parse deterministically offline via stdlib fallback, and invalid/missing files exit `1` with actionable `stderr`.
2. **`fetch_yt_transcript.py` YouTube & Offline Subtitle Extractor:**
   - **Given** a YouTube URL/11-char video ID, local `.vtt` file (`--vtt`), or pasted transcript/JSON file (`--transcript-file`)
   - **When** invoking `fetch_yt_transcript.py [--langs en,ar] [--format text|json] [--max-chars N]`
   - **Then** valid URLs (`watch?v=`, `youtu.be/`, `shorts/`, `embed/`, `live/`) resolve canonical 11-char IDs, `.vtt` / transcript inputs deduplicate cues and preserve cue timestamps without optional external packages, and remote URL requests with missing `youtube-transcript-api`/`yt-dlp` fail cleanly with exit `1` and actionable install/offline instructions.
3. **`RecipeBundle` Schema, Anti-Feature Ban & Domain-Invariant Validator (`src/` + `bin/validate-bundle.mjs`):**
   - **Given** an untrusted candidate `RecipeBundle` JSON payload
   - **When** validating via `validateRecipeBundleSchema`, `auditRecipeBundleDomain`, and `bin/validate-bundle.mjs`
   - **Then** payloads with `bundle_version !== "1.0"`, non-finite numbers, duplicate IDs, dangling references, anti-feature keys (`calorie_diary`, `manual_calories`, `barcode`, `pantry_grams`, `live_pantry`, `health_score`, `hp_loss`, `punitive_hp`, `leaderboard`, `public_leaderboard`, `retailer_checkout_token`), missing Arabic labels, `LOCKED` recipes under baseline constrained hardware (`single_hotplate`, `deep_nonstick_pan`, `electric_chopper`, `hand_mixer`, `fridge_freezer`), >2 dishes, >10 min weekday assembly, dessert violations (`150-300 kcal`, `>=20g protein`, `<=6g fat`, `<=5 min`, no heat), or failed `4*P + 4*C + 9*F` macro checksums fail cleanly with `DomainError`; valid bundles emit canonical sorted `\n`-terminated JSON.
4. **Curated 18-Recipe Verified Egypt Nov-2026 Starter Library (`bundles/egypt-starter-bundle.json`):**
   - **Given** `bundles/egypt-starter-bundle.json` validated against `DEFAULT_CONSTRAINED_EQUIPMENT` and `food-core` solvers
   - **When** auditing schema, macros, equipment workarounds (`WORKAROUND_UNLOCKED` covered-skillet adaptations), bilingual EN/AR strings, and `generateWeeklyPlan` across 7 days
   - **Then** the bundle contains `18` meals (`3` `BREAKFAST`, `5` `LUNCH`, `7` `DINNER`, `3` `DESSERT`), `0` `LOCKED` meals, `100%` compliant no-bake high-protein low-fat desserts (including Tiramisu), exact arithmetic match against `fixtures/SLICE-06/oracle.json` (`absTol = 1e-6`), and feasible 7-day weekly planning with `0` cooldown violations.

## 3. Explicit Non-Goals & Layer Boundaries

- No runtime imports from `packages/storage-local` or `packages/ui-app` inside `packages/ingest-tools`.
- No edits to `packages/food-core` or `packages/storage-local/src/seed.ts`.
- Zero new npm or Python pip package installations; plugin scripts under `.agents/plugins/.../scripts/` wrap `packages/ingest-tools/scripts/` cleanly.

## 4. Verification Command

- Slice test suite: `pnpm --filter ingest-tools test`
- Starter CLI validation: `pnpm --filter ingest-tools validate:starter`
- Full workspace gate: `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run`
