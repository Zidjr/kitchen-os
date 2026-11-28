---
trigger: glob
globs: "packages/food-core/**"
description: "Pure deterministic domain engine, Oracle-Gated Red-Green TDD, and error-handling rules for packages/food-core."
---

# `packages/food-core` Package Rules

- **Zero I/O or Side Effects:** Write 100% pure deterministic TypeScript. Never import DOM APIs, IndexedDB, `node:*`, `fs`, network clients, or call `Math.random()` (use an explicit seeded PRNG when needed).
  - **Why:** Guarantees offline determinism, `<200ms` solver reproducibility, and zero runtime coupling across browser and CLI targets.
- **Zero Dependencies:** Keep zero internal workspace imports (`storage-local`, `ui-app`, `ingest-tools`) and zero external runtime npm dependencies. Ask first before adding any dev/runtime package.
  - **Why:** Prevents circular layering and preserves pure unit-testability in isolation.
- **Typed Error Contracts:** Return `Result<T, DomainError>` from every public domain solver on invalid/unbounded inputs; never propagate `NaN`/`Infinity` or throw for expected validation failures.
  - **Why:** Keeps downstream planners and UI resilient without uncaught runtime crashes.
- **Oracle-Gated Red-Green TDD:** Write failing Vitest specs reading immutable `fixtures/<SLICE-ID>/oracle.json` (`absTol = 1e-6` for floating-point costs/scores), stop for commit/review, then implement minimal green code.
  - **Why:** Prevents hindsight oracle tuning and enforces falsifiable mathematical correctness (`docs/ARCHITECTURE.md` §4).
- **Zero Mocks & Fault Injection:** Never mock functions or data inside `food-core` tests. Run a targeted constant/guard perturbation check to confirm tests fail before declaring a slice done.
  - **Why:** Unmocked solver tests catch real algorithmic regressions rather than stub assumptions.
- **Solver & Schedule Safety:** Seeded greedy set-cover + local-swap solvers must finish in `<200ms`; never include any `LOCKED` (uncookable) component or meal in an active schedule.
  - **Why:** Meets `<3 min` weekly planning UX latency and the `0%` uncookable plan guarantee (`docs/PRD.md` F1–F3).
- **DTO Stability:** Ask first before modifying existing fields in `packages/food-core/src/types.ts` or documented constants in `docs/ARCHITECTURE.md`.
  - **Why:** Downstream adapters (`storage-local`, `ingest-tools`, `ui-app`) and frozen oracles depend on stable contracts.
