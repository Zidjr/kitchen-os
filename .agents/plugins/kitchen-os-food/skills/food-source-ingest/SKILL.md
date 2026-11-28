---
name: food-source-ingest
description: >-
  Ingest, audit, and normalize recipes and Egypt/MENA staple pricing from local
  PDF/EPUB cookbooks, YouTube videos, or Deep Research reports into validated
  RecipeBundle JSON matching Kitchen OS invariants. Use when extracting recipes,
  building the 15-20 staple starter library, or generating targeted Deep Research
  prompts. Do NOT use when editing domain solvers in packages/food-core or UI
  components in packages/ui-app.
---

# Food Source Ingestion Workflow

Convert unstructured recipe sources into schema-valid, bilingual-ready `RecipeBundle` JSON (`docs/ARCHITECTURE.md` §2) tailored to constrained Egypt/MENA kitchens.

## Prerequisites & Black-Box Tool Rule

- Run `python3 scripts/audit_cookbook.py --help` or `python3 scripts/fetch_yt_transcript.py --help` from this skill directory BEFORE invoking either script. Treat scripts strictly as black-box CLIs; do not inline full source files into prompts.
- Inspect `references/egypt-staples-nov2026.md` for canonical ingredient IDs, Nov-2026 EGP prices, macro densities, and no-bake protein Tiramisu ratios.
- Use `assets/recipe-bundle-template.json` as the structural canonical sample aligned with `packages/food-core/src/types.ts`.

## Step 1: Select Ingestion Source Mode

### Mode A — Local Cookbook PDF / EPUB
1. List chapters without dumping whole books into context:
   `python3 scripts/audit_cookbook.py "<path/to/book.pdf|epub>" toc`
2. Filter relevant high-protein, chicken, legume, dairy, sauce, or dessert sections:
   `python3 scripts/audit_cookbook.py "<path>" search --query "chicken,lentil,tiramisu,yogurt"`
3. Extract only target pages or EPUB section IDs (hard-capped character output):
   `python3 scripts/audit_cookbook.py "<path>" extract --pages 42-48 --max-chars 8000`
   - **Gotcha (`FIT FOODIE.pdf`):** Some legacy PDFs use custom glyph encoding for numerals; cross-check extracted gram weights against macro totals (`4 * P + 4 * C + 9 * F ≈ kcal`) before accepting.

### Mode B — YouTube Recipe Video
1. Fetch clean text without loading noisy timestamps:
   `python3 scripts/fetch_yt_transcript.py "<youtube-url>" --langs en,ar`
2. If optional Python packages are missing on host (`youtube_transcript_api` / `yt-dlp`), report the exact missing CLI dependency cleanly and pause or switch to pasted transcript text.

### Mode C — Deep Research Report or Coverage Gap Prompt
- When pasted Deep Research outputs arrive, normalize each dish into separate `BatchComponent` (`PROTEIN` / `GRAIN` / `SAUCE`) and `AssemblyMeal` entries.
- When filling gaps toward the initial **15–20 verified staples** (savory anchors + 2–3 low-fat no-bake protein Tiramisu/dessert variations), emit a targeted Deep Research prompt specifying:
  - Owned hardware ONLY: `single_hotplate` (`heat_lanes: 1`), `deep_nonstick_pan`, `electric_chopper`, `hand_mixer`, `fridge_freezer`.
  - Banned unadapted steps: NO oven, NO microwave unless an explicit covered-pan or no-bake `Workaround` is provided.
  - Bilingual English + Egyptian-friendly Arabic (`name_ar`, `method_note_ar`) and Egypt Nov-2026 EGP staples (`references/egypt-staples-nov2026.md`).

## Step 2: Normalize to `RecipeBundle` Schema

1. Reuse canonical IDs from `references/egypt-staples-nov2026.md` whenever mapping Quraish cheese, dry foul, dry lentils, shredded tuna, eggs, chicken breast (`baneh`), or Greek yogurt.
2. Add any new `Ingredient` entries with exact `std_pack_g`, `region_price_per_kg`, `shelf_type` (`PERISHABLE` | `STABLE`), `aisle`, `protein_100g`, `fat_100g`, `kcal_100g`, and `tolerance_g: 10`.
3. Decompose multi-part recipes into reusable neutral `BatchComponent` items (`ingredient_usages`) + distinct `SAUCE` components + fast `AssemblyMeal` plates (`finisher_usages` for crisp/fresh garnishes).

## Step 3: Domain Invariants Audit Gate (Mandatory Before Saving)

Reject or adapt any candidate failing ANY rule from `food-domain-invariants.md`:
- **Hardware Gate:** Missing `OVEN_BAKE`, `DRY_CONVECTION`, `BROIL`, or `MICROWAVE_REHEAT` capability MUST have an explicit `Workaround` whose `alt_caps` are `⊆` owned loadout (`SEAR_SAUTE`, `BOIL_SIMMER`, `DEEP_PAN`, `COVERED_SKILLET`, `CHOP_MINCE`, `PUREE_SOFT`, `WHIP_EMULSIFY`, `REFRIGERATION`, `FREEZER`).
- **Shelf-Life Cap:** `fridge_life_days <= 3` (poultry/fish), `<= 4` (legumes/grains/hard-boiled eggs), `<= 5` (sealed sauces).
- **Assembly & Cleanup Budget:** Weekday savory `assembly_min <= 10`, `dish_count <= 2`, and `sensory_contrasts_count >= 3`.
- **Daily Protein Dessert Targets (`DESSERT` slot):** No-bake, `assembly_min <= 5`, `150–300 kcal`, `>= 20g` protein, `<= 6g` fat.
- **No Anti-Features:** Exclude brand-specific checkout URLs, Health Scores, or raw macro-logging UX copy.

## Validation / Gotchas Checklist

- [ ] JSON validates cleanly via `jq empty <bundle.json>`.
- [ ] Every `component_ids` and `sauce_id` reference exists inside `components[]`.
- [ ] Every `ingredient_id` in `ingredient_usages` / `finisher_usages` exists in `ingredients[]` or `EGYPT_NOV_2026_STAPLE_CATALOG`.
- [ ] Arabic names (`name_ar`) use natural Egyptian culinary terms (e.g. جبنة قريش, فول تدميس, صدور بانية) and realistic EGP retail prices.
- [ ] Zero unadapted oven/microwave requirements appear anywhere in the bundle.
