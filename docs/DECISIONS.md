# Architecture Decision Records (Kitchen OS)

### ADR-001: Gitignore ~68 MB Reference PDFs/DOCX & Use TypeScript/Vitest/ESLint/Prettier Dev Toolchain

- **Decision:** Keep local research/cookbook source files (`*.pdf`, `*.docx`) untracked via `.gitignore` and bootstrap the pnpm workspace with `typescript`, `vitest`, `eslint`, and `prettier` as devDependencies only (`packages/food-core` keeps zero runtime dependencies).
- **Rationale:** Keeps git history fast and clean while matching `AGENTS.md` verification commands and Playbook PostToolUse/Stop hooks.
- **Rejected:** Tracking 68 MB binary docs in git or using `node --test` without ESLint/Prettier.
- **Affected:** Root workspace, `.gitignore`, all TypeScript packages.

### ADR-002: Pure Capability Subset Model & Dual `+1 Gear` / Workaround Upgrade Previews

- **Decision:** Model `no_oven` and `no_microwave` strictly as the absence of `OVEN_BAKE`/`MICROWAVE_REHEAT` from derived `user_caps` (pure subset checks). `+1 Gear` previews group strictly `LOCKED` items (`|missing_caps| == 1`) AND additionally expose an optional native-upgrade count (`upgraded_from_workaround_ids`) for `WORKAROUND_UNLOCKED` items.
- **Rationale:** Eliminates contradictory negative-flag state while giving constrained cooks transparent visibility into both true unlocks and quality upgrades (e.g., air fryer crisping vs. skillet workaround).
- **Rejected:** Parallel `force_exclude_caps` flags or hiding workaround upgrades from the Gear Locker preview.
- **Affected:** `packages/food-core` (`SLICE-01`), `packages/ui-app` (`SLICE-08`).
