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

### ADR-003: Tactile Materiality & W3C DTCG 2025.10 Token Resolver Architecture

- **Decision:** Standardize on Palette 1 (_Terracotta & Stoneware_) + _Evening Stovetop Dark_ (`#1C1714`), structured in `design/tokens/base.tokens.json` + `design/kitchenos.resolver.json` (`theme` + `script` modifiers) compiled to CSS custom properties, paired with `design/LAYOUT_SPECS.md` encoding the `390x844px` thumb-zone pixel bands (Hard `0–152px`, Stretch `152–557px`, Natural `557–844px`) and `1280px` desktop grids. Adopt the 3-layer 3D Pushable CTA (`34ms` active press detent), `200x200` cached SVG paper grain, and 3 spring curves (`stampUnlock` `520ms`, `tactilePop` `380ms`, `cozyDrawer` `400ms` zero-bounce).
- **Rationale:** Gives Kitchen OS a tactile stoneware workbench identity with zero runtime CSS-in-JS or JS physics libraries while passing WCAG 2.2 AA (`>=4.5:1` text, `>=3:1` UI borders) in both daylight and evening stovetop modes.
- **Rejected:** Generic SaaS flat cards/blue accents (`3.68:1` fail), runtime JS spring libraries, or un-tokenized CSS values.
- **Affected:** `design/tokens/`, `design/kitchenos.resolver.json`, `design/LAYOUT_SPECS.md`, `packages/ui-app` (`SLICE-11`, `SLICE-13`–`SLICE-15`).

### ADR-004: Bilingual Arabic/English Typography & Isolated Tabular Numerals

- **Decision:** Pair Fraunces (Latin) / El Messiri (Arabic) for editorial display titles with IBM Plex Sans (Latin) / IBM Plex Sans Arabic (Arabic) for UI body, enforcing explicit `line-height` overrides (`1.3–1.4` headings, `1.7–1.8` Arabic body). Format all numbers via `Intl.NumberFormat('ar-EG-u-nu-latn')` wrapped in `<span dir="ltr" style="unicode-bidi: isolate">` (`tabular-nums`), and ban Tajawal, Readex Pro, Almarai, and El Messiri on `.stat-num`, `.timer-display`, and `.price-egp`.
- **Rationale:** Prevents `line-height: normal` diacritic clipping (`1.11x`) and card bloat (`2.11x`), avoids Arabic-Indic digit scrambling in RTL contexts, and guarantees jitter-free countdown timers and EGP price alignment.
- **Rejected:** `line-height: normal`, proportional-numeral fonts on numeric readouts, or bare un-isolated numbers inside RTL strings.
- **Affected:** `packages/ui-app` typography tokens, RTL helpers, and numeric readouts (`SLICE-11`, `SLICE-13`–`SLICE-15`).

### ADR-005: Offline Recipe Media & Fog-of-War Provenance Contract

- **Decision:** Add an optional `media` contract to `BatchComponent` and `AssemblyMeal` (`image_path | blob_key`, `image_source: 'cookbook' | 'youtube' | 'web_og' | 'user_photo' | 'blueprint'`, `source_ref`, `blueprint_vessel`), storing center-cropped `4:3` WebP blobs (`<= 960x720`, quality `0.82`) in IndexedDB (`packages/storage-local`) for 100% offline PWA reliability, with deterministic Fog-of-War ink blueprint SVG fallbacks and a solo "Cook & Snap to Unlock" capture flow.
- **Rationale:** Ensures every dish card renders reliably offline in the kitchen without hotlink rot or CORS failures while keeping `packages/food-core` free of I/O or DOM dependencies.
- **Rejected:** External hotlinked URLs, uncropped arbitrary aspect ratios, or blocking recipe creation when a photo is absent.
- **Affected:** `packages/food-core/src/types.ts`, `packages/storage-local`, `packages/ingest-tools`, `packages/ui-app` (`SLICE-12`–`SLICE-13`).
