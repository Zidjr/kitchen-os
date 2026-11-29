---
name: food-source-ingest
description: >-
  Ingest, audit, and normalize recipes, dish photography, and Egypt/MENA staple
  pricing from local PDF/EPUB cookbooks, YouTube videos, or Deep Research reports
  into validated RecipeBundle JSON matching Kitchen OS invariants. Use when
  extracting recipes, backfilling recipe images, or building the staple library.
  Do NOT use when editing domain solvers in packages/food-core or UI components
  in packages/ui-app.
---

# Food Source Ingestion Workflow

Convert unstructured recipe sources into schema-valid, bilingual-ready `RecipeBundle` JSON (`docs/ARCHITECTURE.md` §2) with offline `4:3` WebP recipe media (`ADR-005`) tailored to constrained Egypt/MENA kitchens.

## Prerequisites & Black-Box Tool Rule

- Run `python3 scripts/audit_cookbook.py --help` or `python3 scripts/fetch_yt_transcript.py --help` from this skill directory BEFORE invoking either script. Treat scripts strictly as black-box CLIs; do not inline full source files into prompts.
- Inspect `references/egypt-staples-nov2026.md` for canonical ingredient IDs, Nov-2026 EGP prices, macro densities, and no-bake protein Tiramisu ratios.
- Use `assets/recipe-bundle-template.json` as the structural canonical sample aligned with `packages/food-core/src/types.ts`.

## Step 1: Select Ingestion Source Mode & Extract Media

All extracted recipe images MUST be center-cropped to `4:3` WebP (`<= 960x720`, quality `0.82`) and tagged with `media` provenance (`image_path`, `image_source`, `source_ref`). If no authentic image is available, omit `image_path` and set `image_source: "blueprint"` with `blueprint_vessel` so UI renders a deterministic Fog-of-War ink SVG.

### Mode A — Local Cookbook PDF / EPUB

1. List chapters without dumping whole books into context:
   `python3 scripts/audit_cookbook.py "<path/to/book.pdf|epub>" toc`
2. Filter relevant high-protein, chicken, legume, dairy, sauce, or dessert sections:
   `python3 scripts/audit_cookbook.py "<path>" search --query "chicken,lentil,tiramisu,yogurt"`
3. Extract only target pages or EPUB section IDs (hard-capped character output):
   `python3 scripts/audit_cookbook.py "<path>" extract --pages 42-48 --max-chars 8000`
   - **Gotcha (`FIT FOODIE.pdf`):** Cross-check extracted gram weights against macro totals (`4 * P + 4 * C + 9 * F ≈ kcal`) before accepting.
4. **Automated Image Extraction:**
   - **PDF:** Extract embedded raster images via `pymupdf` (`page.get_images(full=True)`); if using browser `pdfjs-dist`, route any `g_` shared image key to `page.commonObjs.get(key)` instead of `page.objs`.
   - **EPUB:** Parse `META-INF/container.xml` -> OPF `<manifest>` to resolve `media-type="image/*"` assets referenced by the extracted XHTML section.

### Mode B — YouTube Recipe Video

1. Fetch clean text without loading noisy timestamps:
   `python3 scripts/fetch_yt_transcript.py "<youtube-url>" --langs en,ar`
2. **Thumbnail Availability Probe:** Never blindly hotlink `maxresdefault.jpg`. Probe in order `maxresdefault.jpg` -> `sddefault.jpg` -> `hqdefault.jpg` -> `mqdefault.jpg` (`HTTP 200` + `image/*`), download, and convert to local `4:3` WebP.

### Mode C — Web Recipe / Deep Research Report / Backfill

- **Web Recipe:** Extract `JSON-LD` (`@type: Recipe` `image` array/string) first, falling back to `<meta property="og:image">`, and cache locally as `4:3` WebP (`image_source: "web_og"`).
- **Backfill Existing Bundles:** Run `backfill_images` CLI (`packages/ingest-tools`) on existing `RecipeBundle` JSON files that already carry `source_ref` to populate missing `media` entries without altering macro or step data.
- **Deep Research Coverage Gaps:** Specify owned hardware ONLY (`single_hotplate`, `deep_nonstick_pan`, `electric_chopper`, `hand_mixer`, `fridge_freezer`), banned unadapted oven/microwave steps, bilingual `name_ar`/`method_note_ar`, and Egypt Nov-2026 EGP staples.

## Step 2: Normalize to `RecipeBundle` Schema

1. Reuse canonical IDs from `references/egypt-staples-nov2026.md` whenever mapping Quraish cheese, dry foul, dry lentils, shredded tuna, eggs, chicken breast (`baneh`), or Greek yogurt.
2. Add any new `Ingredient` entries with exact `std_pack_g`, `region_price_per_kg`, `shelf_type` (`PERISHABLE` | `STABLE`), `aisle`, `protein_100g`, `fat_100g`, `kcal_100g`, and `tolerance_g: 10`.
3. Decompose multi-part recipes into reusable neutral `BatchComponent` items (`ingredient_usages`) + distinct `SAUCE` components + fast `AssemblyMeal` plates (`finisher_usages` for crisp/fresh garnishes).

## Step 3: Domain Invariants Audit Gate (Mandatory Before Saving)

Reject or adapt any candidate failing ANY rule from `food-domain-invariants.md`:

- **Hardware Gate:** Missing `OVEN_BAKE`, `DRY_CONVECTION`, `BROIL`, or `MICROWAVE_REHEAT` capability MUST have an explicit `Workaround` whose `alt_caps` are `⊆` owned loadout.
- **Shelf-Life Cap:** `fridge_life_days <= 3` (poultry/fish), `<= 4` (legumes/grains/hard-boiled eggs), `<= 5` (sealed sauces).
- **Assembly & Cleanup Budget:** Weekday savory `assembly_min <= 10`, `dish_count <= 2`, and `sensory_contrasts_count >= 3`.
- **Daily Protein Dessert Targets (`DESSERT` slot):** No-bake, `assembly_min <= 5`, `150–300 kcal`, `>= 20g` protein, `<= 6g` fat.
- **No Anti-Features:** Exclude brand-specific checkout URLs, Health Scores, or raw macro-logging UX copy.

## Validation / Gotchas Checklist

- [ ] JSON validates cleanly via `jq empty <bundle.json>`.
- [ ] Every `component_ids` and `sauce_id` reference exists inside `components[]`.
- [ ] Every `ingredient_id` exists in `ingredients[]` or `EGYPT_NOV_2026_STAPLE_CATALOG`.
- [ ] Arabic names (`name_ar`) use natural Egyptian culinary terms and realistic EGP retail prices.
- [ ] Zero unadapted oven/microwave requirements appear anywhere in the bundle.
- [ ] Every `media.image_path` (when present) resolves to a `4:3` WebP (`<= 960x720`) or falls back to `image_source: "blueprint"`.
