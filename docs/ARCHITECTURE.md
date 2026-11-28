# ARCHITECTURE: Kitchen OS Monorepo (Module 01 — Food System)

## 1. Layered Monorepo Topology

Strictly unidirectional dependencies enforced via workspace references and lint rules:

- `packages/food-core` (Pure TypeScript — ZERO DOM, ZERO I/O, ZERO DB imports)
  - Capability-based equipment unlock evaluator (`UNLOCKED | WORKAROUND_UNLOCKED | LOCKED`)
  - Single-burner (`heat_lanes == 1`) sequential timeline serializer & zero-heat interleaver
  - Boredom & cooldown scorer (`B(c, t, m)`) + within-meal sensory contrast bonus
  - Two-wave component batch scheduler + discrete retail package waste minimizer (`W(P)`)
  - Macro/EGP budget calculator, Low-Battery 24h shifter, and Mastery tier evaluator
- `packages/storage-local` (Persistence & Portability Adapter)
  - IndexedDB wrapper (Dexie.js) behind a typed `StoragePort` interface for seam-based stub/spy testing
  - Deterministic JSON & Markdown full-workspace importer/exporter (zero vendor lock-in)
  - Seed loader for Egypt/MENA November 2026 staple price tables and verified starter recipes
- `packages/ingest-tools` (Offline Local CLI — Python/Node, never bundled into browser)
  - `audit_cookbook.py` (`pymupdf`/`ebooklib`) for TOC/section extraction from user's 2 cookbooks
  - `fetch_yt_transcript.py` (`youtube-transcript-api`/`yt-dlp`) for transcript extraction
  - Schema validator converting Deep Research / cookbook / YouTube outputs into validated `RecipeBundle` JSON
- `packages/ui-app` (React + TypeScript + Vite Offline-First PWA)
  - Imports ONLY `food-core` types/functions and `storage-local` port hooks
  - Styled strictly via W3C 2025.10 semantic tokens (`design/tokens.json` -> CSS custom properties)
  - Service Worker (Workbox / vite-plugin-pwa) caching active week, batch steps, and shopping list
  - Screen Wake Lock API adapter (`navigator.wakeLock` + `visibilitychange` reacquisition) for Batch Mode

Dependency Rule:
`ui-app` -> `food-core`, `storage-local`
`storage-local` -> `food-core` (types only)
`ingest-tools` -> `food-core` (JSON schema only)
`food-core` -> ZERO internal or external runtime dependencies

## 2. Core Domain Graph & Entity Schemas (`packages/food-core/src/types.ts`)

Food is modeled as a two-tier directed graph decoupling batch prep from daily assembly:

1. `EquipmentItem`: `{ id, name, category: 'HEAT'|'VESSEL'|'PREP'|'COLD', capabilities: Capability[], heat_lanes: number }`
2. `Ingredient`: `{ id, name, shelf_type: 'PERISHABLE'|'STABLE', std_pack_g: number, region_price_per_kg: number, protein_100g: number, fat_100g: number, kcal_100g: number, tolerance_g: number }` (default `tolerance_g = 10`)
3. `BatchComponent`: `{ id, role: 'PROTEIN'|'GRAIN'|'SAUCE', required_caps: Capability[], accelerator_caps: Capability[], workarounds: Workaround[], active_prep_min: number, passive_cook_min: number, fridge_life_days: number, freezer_safe: boolean, dish_count: number }`
4. `AssemblyMeal`: `{ id, slot: 'BREAKFAST'|'LUNCH'|'DINNER'|'DESSERT', component_ids: string[], sauce_id?: string, flavor_profile: string, texture_class: string, temp_class: 'HOT'|'WARM'|'COLD'|'MIXED', sensory_contrasts_count: number, assembly_min: number, dish_count: number, no_chop_eligible: boolean }`
5. `UserProfile`: `{ owned_equipment_ids: string[], daily_protein_floor_g: number, daily_fat_cap_g: number, weekly_budget_cap: number, currency: 'EGP'|'USD'|'EUR', prep_days: DayOfWeek[], effort_budget_by_day: Record<DayOfWeek, number>, zen_mode_bool: boolean, mastery_counts: Record<string, number>, streak_freezes_remaining: number }`

## 3. Core Mathematical Invariants (`food-core`)

- **Equipment Gate:** `UNLOCKED` iff `required_caps ⊆ user_caps`; `WORKAROUND_UNLOCKED` iff every missing cap has a defined workaround whose `alt_caps ⊆ user_caps`; `Single-Upgrade Preview` groups locked items where `|required_caps \ user_caps| == 1`.
- **Boredom Penalty `B(c, t, m)`:** Sum over trailing 14 days `d = 1..14` of `alpha_m * sum_k(w_k * I(c_k == h_{t-d,k}) * exp(-d / tau_k))`, minus `0.15` bonus when `sensory_contrasts_count >= 3`.
  - `alpha_m`: breakfast `0.35`, dessert `0.50`, lunch `0.85`, dinner `1.00`.
  - `(w_k, tau_k)`: `recipe_id (1.00, 5.0d, hard >=10d dinner cooldown)`, `flavor_profile (0.75, 2.5d, hard block consecutive days)`, `texture_class (0.35, 1.5d)`, `primary_protein (0.25, 1.5d)`, `temp_class (0.20, 1.0d)`.
- **Package Waste `W(P)`:** `sum_{i in Perishables} (ceil(q_i(P) / s_i) * s_i - q_i(P))` with `+/-10g` per-use realism tolerance.
- **Solver Runtime Budget:** Greedy set-cover + local-swap optimizer must complete in `<200ms` deterministically given a fixed RNG seed.

## 4. Verification & Design System Oracles

- **`food-core`:** Strict Red-Green TDD against read-only `fixtures/<slice-id>/oracle.json` (`absTol = 1e-6` for scores/costs), zero mocks, plus targeted fault-injection checks.
- **`storage-local`:** Seam-first boundary contract tests against in-memory IndexedDB/port stubs; round-trip JSON/MD export fidelity assertions.
- **`ui-app`:** Two-Stage Visual-to-Code workflow (`design/tokens.json` W3C 2025.10 + `design/LAYOUT_SPECS.md` before React code); One Component per Job; zero raw hex/pixel literals; Vitest/Playwright visual snapshots (`animations: 'disabled'`, `await document.fonts.ready`, mobile 390px + desktop 1280px viewports) + fresh-context Reviewer audit.
