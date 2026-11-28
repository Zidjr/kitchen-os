---
trigger: glob
globs: "packages/storage-local/**"
description: "StoragePort seam, contract testing, data portability, and anti-feature schema bans for packages/storage-local."
---

# `packages/storage-local` Package Rules

- **Strict `StoragePort` Boundary Seam:** Define persistence operations behind a typed `StoragePort` interface (`IndexedDB` / Dexie adapter behind the seam). Never leak raw Dexie table queries outside `storage-local`.
  - **Why:** Decouples offline browser persistence from domain orchestration and keeps React views testable without a real browser DB.
- **Import Boundary:** Import types (and pure helpers if needed) ONLY from `packages/food-core`. Never import from `ui-app` or `ingest-tools`.
  - **Why:** Enforces unidirectional architecture (`docs/ARCHITECTURE.md` §1).
- **Contract Testing with Stubs/Spies:** Verify adapters and mastery/streak logic exclusively with in-memory `StoragePort` stub/spy contract tests (plus fake-indexeddb if configured).
  - **Why:** Exercises serialization, quota, and error-recovery edge cases deterministically without brittle browser flakiness.
- **Zero Vendor Lock-In (Day-1 Export/Import):** Implement lossless, deterministic full-workspace JSON export/import plus human-readable Markdown plan/recipe/shopping export. Assert round-trip structural equality in tests.
  - **Why:** Protects solo cooks against lock-in (`docs/PRD.md` F5) and enables clean backup/migration across devices.
- **Forgiving Retention Mechanics:** Store Weekly Prep Streaks (`>=1` batch session/week), 1 free monthly Streak Freeze, `zen_mode_bool` toggle, and Level 1–3 base/sauce mastery counters (`3` completions -> Mastered).
  - **Why:** Prevents punitive abandonment spirals while rewarding culinary skill growth (`docs/PRD.md` F5).
- **Explicit Schema Bans (Anti-Features):** Never create tables or fields for manual calorie/barcode diaries, gram-level live pantry inventories, moralized Health Scores, retailer checkout tokens, punitive HP loss, or public leaderboards.
  - **Why:** Preserves Kitchen OS's zero-guilt, low-friction design (`docs/PRD.md` §4).
