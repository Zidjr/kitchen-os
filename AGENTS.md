# AGENTS.md — Kitchen OS (Module 01: Food System)

## Verification Commands

- Full typecheck: `pnpm -r typecheck`
- Full lint (includes design token linter): `pnpm -r lint`
- Unit tests (all): `pnpm test -- --run`
- Single slice test: `pnpm --filter <pkg> test <path/to/test.ts>`
- Visual regression: `pnpm --filter ui-app test:visual <path/to/spec.ts>`
- Session bootstrap: `bash .harness/init.sh`

## Session Discipline (Mandatory)

1. Start every fresh session by running `.harness/init.sh`, reading `.harness/PROGRESS.md`, `git log --oneline -10`, and picking ONE slice with `"passes": false` in `.harness/feature_list.json`.
2. Execute non-trivial slices in Read-Only Plan Mode first (`specs/<SLICE-ID>/PLAN.md`), then run `/clear` before writing code.
3. Keep active context within 40–60% utilization. Never bundle two slices in one session.
4. **2-Failure Circuit Breaker:** If two consecutive fix attempts fail on the same bug, STOP editing. Log failed hypotheses in `.harness/PROGRESS.md` under Dead Ends, run `git reset --hard` to the last green commit, `/clear`, and diagnose via minimal `// DEBUG_TEMP` runtime logging before fixing.
5. Before `/clear`, verify all commands after the final edit, prepend a <=25-line handoff entry to `.harness/PROGRESS.md`, and flip `"passes": true` in `.harness/feature_list.json` ONLY after an independent fresh-context audit passes.

## Three-Tier Boundaries

### ALWAYS

- Keep `packages/food-core` 100% pure, deterministic TypeScript (zero DOM, zero IndexedDB, zero network/fs I/O, zero mocks in unit tests).
- Execute strict Red-Green TDD on `food-core`: write failing tests reading `fixtures/<SLICE-ID>/oracle.json`, stop for human commit, then implement minimal green code.
- Use W3C 2025.10 semantic tokens (`design/tokens.json`) and canonical primitives in `packages/ui-app`.
- Keep all user-facing food copy, recipe cards, and grocery lists bilingual-ready with clear Arabic (Egyptian-friendly) + EGP defaults, and neutral non-shaming metrics.

### ASK FIRST

- Adding any new npm or Python dependency.
- Changing any DTO in `packages/food-core/src/types.ts` or any mathematical weight in `docs/ARCHITECTURE.md`.
- Adding a new UI primitive component instead of reusing an existing one.

### NEVER

- Edit, weaken, skip, or delete committed tests or anything under `fixtures/**` (enforced via `PreToolUse` hook). If an oracle looks wrong, STOP and report the discrepancy.
- Schedule an oven or microwave recipe without an explicit verified workaround when `no_oven` / `no_microwave` is active.
- Add anti-features listed in `docs/PRD.md` (manual calorie diary, gram-level pantry tracking, moralized Health Scores, retailer checkout APIs, punitive HP loss, or public leaderboards).
- Use raw hex colors, magic pixel literals, or prose UI adjectives ("sleek", "modern") in `ui-app`.
- Refactor adjacent files outside `specs/<SLICE-ID>/PLAN.md`.
