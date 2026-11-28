---
paths:
  - "packages/food-core/**"
---

# `packages/food-core` Package Rules

- Pure, deterministic TypeScript only: ZERO DOM, IndexedDB, `node:*`, `fs`, network, or `Math.random()` (seeded PRNG only when randomness is needed).
- Zero internal package dependencies and zero external runtime npm dependencies.
- Invalid inputs return typed `Result<T, DomainError>`; never propagate `NaN`/`Infinity` or throw on expected domain validation failures.
- Red-Green TDD against read-only `fixtures/<SLICE-ID>/oracle.json`: zero mocks in unit tests, `absTol = 1e-6` for floating-point comparisons, and verify fault-injection breaks tests before marking complete.
