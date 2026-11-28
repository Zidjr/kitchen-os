---
name: spec-slice-runner
description: >-
  Execute one vertical slice end-to-end from .harness/feature_list.json using
  Spec-Anchored, Oracle-Gated Red-Green TDD, fault injection, 2-failure circuit
  breaking, fresh-context audit, and clean PROGRESS.md handoff. Use whenever
  starting or advancing a tracked slice (SLICE-01..SLICE-10). Do NOT use when
  making one-off documentation edits or running standalone recipe ingestion.
---

# Spec-Anchored Slice Runner (12-Step Loop)

Execute **exactly ONE incomplete slice** (`"passes": false`) per context window. Never bundle two slices in one session (`AGENTS.md`).

## Workflow Steps

1. **Bootstrap Session:** Run `bash .harness/init.sh`, read `.harness/PROGRESS.md`, `git log --oneline -10`, and `.harness/feature_list.json`. Confirm a clean baseline before picking the target slice.
2. **Clarity Gate & Freeze SPEC:** Author `specs/<SLICE-ID>/SPEC.md` using `assets/spec-template.md` (`<150` lines) with EARS / Given-When-Then acceptance criteria and explicit non-goals. Ask user via `ask_question` before modifying any `packages/food-core/src/types.ts` DTO, `docs/ARCHITECTURE.md` weight, or adding dependencies.
3. **Read-Only Plan (`PLAN.md`):** Create `specs/<SLICE-ID>/PLAN.md` naming exact files, functions, and verification commands. Get explicit user approval before editing implementation code.
4. **Reset Context (`/clear` Reminder):** Instruct or perform context clear after freezing `SPEC.md` + `PLAN.md` so implementation stays inside `40–60%` context utilization.
5. **Compute External Oracle (`food-core`):** For math/scheduling slices, generate and verify `fixtures/<SLICE-ID>/oracle.json` via an external Python script in scratch space first (`jq empty` check), then freeze `fixtures/<SLICE-ID>/oracle.json` in commit before writing implementation.
6. **Red Phase (Failing Tests First):** Write Vitest tests reading frozen `fixtures/<SLICE-ID>/oracle.json` (`absTol = 1e-6`, zero mocks). Run `pnpm --filter <pkg> test <test-file>` to verify deterministic failure, format with Prettier, and commit RED tests before any production implementation.
7. **Green Phase (Minimal Implementation):** Implement strictly within `specs/<SLICE-ID>/PLAN.md` scope; return `Result<T, DomainError>` for expected domain failures; stay under `<200ms` solver runtime where specified.
8. **Layer-Specific Verification:**
   - `packages/food-core`: Run targeted fault-injection perturbation on critical constants/guards to prove tests catch mutations, then restore cleanly.
   - `packages/storage-local`: Verify `StoragePort` contract tests via stubs/spies plus lossless JSON/MD round-trip equality.
   - `packages/ui-app`: Verify semantic token lint + Playwright `toHaveScreenshot()` (`animations: 'disabled'`, `await document.fonts.ready`) at `390px` and `1280px`.
9. **2-Failure Circuit Breaker:** If two consecutive fixes fail on the same bug, STOP editing. Record hypotheses under `Dead Ends (Do Not Retry)` in `.harness/PROGRESS.md`, wait/request manual `git reset --hard` to last green commit, clear context, and diagnose via temporary `// DEBUG_TEMP` logs before retrying.
10. **Fresh-Context Audit (`spec-auditor`):** Invoke subagent `spec-auditor` with `specs/<SLICE-ID>/SPEC.md`, `specs/<SLICE-ID>/PLAN.md`, and `git diff` scope. Fix any `BLOCKER` / `MAJOR` and re-audit until it outputs `AUDIT PASSED`.
11. **Full Post-Edit Verification:** Re-run `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run` (plus slice visual check if `ui-app`) AFTER the final edit. Never edit committed `fixtures/**` or weaken assertions.
12. **Atomic Handoff Ledger:** Update `"passes": true` in `.harness/feature_list.json` ONLY after `AUDIT PASSED` and green checks, prepend a `<=25`-line handoff block to `.harness/PROGRESS.md`, commit, merge fast-forward to `main`, and trigger `/clear`.

## Validation / Gotchas Checklist

- [ ] `git status` shows changes strictly inside `specs/<SLICE-ID>/PLAN.md` boundaries plus handoff ledgers.
- [ ] `fixtures/<SLICE-ID>/oracle.json` has zero `null` fields where TypeScript expects `undefined` (`?` optional properties).
- [ ] Prettier ran BEFORE committing RED tests so `guard-immutable` / `stop-verify` never clash with unformatted tests.
- [ ] Every metric, line number, and command output in `PROGRESS.md` reflects direct post-final-edit observation.
