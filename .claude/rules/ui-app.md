---
trigger: glob
globs: "packages/ui-app/**"
description: "Semantic design tokens, component discipline, Wake Lock UX, and anti-shaming rules for packages/ui-app."
---

# `packages/ui-app` Package Rules

- **Two-Stage UI Discipline & W3C Tokens:** Style components exclusively via semantic CSS custom properties generated from W3C 2025.10 `design/tokens.json` (`$value`/`$type`). Follow `design/LAYOUT_SPECS.md` before authoring views.
  - **Why:** Prevents ad-hoc styling drift and keeps the Tactile Culinary Workbench cohesive across mobile (`390px`) and desktop (`1280px`).
- **Strict Styling Bans:** Never write raw hex colors (`#fff`, `#1e1e1e`), magic pixel literals outside tokens, or prose UI adjectives (`"sleek"`, `"modern"`, `"vibrant"`) in components or specs.
  - **Why:** Enforces static token linter guarantees (`pnpm -r lint`) and objective visual specifications (`AGENTS.md`).
- **One Component per Job:** Reuse canonical primitives (`Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Button`) in `packages/ui-app`; ask first before adding a new primitive component.
  - **Why:** Keeps UI surface minimal and prevents duplicate visual variants.
- **Import Boundary & Offline-First PWA:** Import ONLY from `packages/food-core` and `packages/storage-local` (`StoragePort` hooks). Cache active weekly plans, batch timelines, and shopping checklists via Service Worker.
  - **Why:** Guarantees offline kitchen usability without network dependency (`docs/PRD.md` §5).
- **Wake-Locked Batch Mode:** Acquire `navigator.wakeLock.request("screen")` during active batch sessions, reacquire automatically on `visibilitychange`, and provide a non-blocking fallback banner if unsupported.
  - **Why:** Keeps single-burner hands-free timers visible while cooking (`docs/PRD.md` §5).
- **Bilingual Copy & Anti-Shaming Guardrails:** Display neutral numbers (`g protein`, `g fat`, `EGP`, `min`), bilingual-ready English + Egyptian-friendly Arabic labels, and hide dense charts from Today Command View. Never add manual food diaries, gram pantry forms, Health Scores, HP damage, retailer checkout APIs, or public leaderboards.
  - **Why:** Protects user autonomy and zero-guilt adherence (`docs/PRD.md` §4–5).
