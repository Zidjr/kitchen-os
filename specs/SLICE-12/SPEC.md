# SPEC: SLICE-12 Recipe Media DTO, IndexedDB 4:3 WebP Store, Image Extraction & Fog-of-War Blueprints

- **Status:** Draft
- **Target Packages:** `packages/food-core`, `packages/storage-local`, `packages/ingest-tools`, `packages/ui-app`
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-12"`
- **References:** `docs/UX_GAME_BLUEPRINT.md`, `docs/DECISIONS.md` (`ADR-005`), `.agents/plugins/kitchen-os-food/skills/food-source-ingest/SKILL.md`

## 1. Outcome & Rationale

Eliminates missing recipe photography across Kitchen OS with an offline-first `4:3` WebP media pipeline (`<=960x720`, quality `0.82`). Adds an optional `media` contract to `food-core`, an IndexedDB blob store in `storage-local`, automated cookbook (PDF/EPUB), YouTube, and Web (`JSON-LD` / `og:image`) image extraction + `backfill_images` CLI in `ingest-tools`, and 10 deterministic Fog-of-War ink blueprint SVGs with a solo "Cook & Snap to Unlock" photo capture flow in `ui-app`.

## 2. Data Contracts & DTOs

- **`packages/food-core/src/types.ts` (Additive Optional Field Only):**
  ```ts
  export type RecipeImageSource = "cookbook" | "youtube" | "web_og" | "user_photo" | "blueprint";

  export type BlueprintVessel =
    | "skillet"
    | "pot"
    | "bowl"
    | "jar"
    | "dessert_cup"
    | "chopper"
    | "plate"
    | "pan_lid"
    | "mixer"
    | "thermos";

  export interface RecipeMedia {
    image_path?: string;
    blob_key?: string;
    image_source: RecipeImageSource;
    source_ref?: string;
    blueprint_vessel?: BlueprintVessel;
  }
  ```
  - Added as `media?: RecipeMedia` on `BatchComponent` and `AssemblyMeal` (zero breaking changes to existing `SLICE-01`–`SLICE-10` fixtures or solvers).
- **`packages/storage-local`:**
  - `saveRecipeMediaBlob(blobKey: string, webpBlob: Blob): Promise<void>`
  - `getRecipeMediaBlob(blobKey: string): Promise<Blob | null>`
  - `deleteRecipeMediaBlob(blobKey: string): Promise<void>`
  - Center-crops and encodes incoming user photos to `4:3` WebP (`<=960x720`, quality `0.82`) before persisting in IndexedDB (`DexieStorageAdapter`).
- **`packages/ingest-tools`:**
  - `extract_cookbook_images` (PDF via `pymupdf`; EPUB via `META-INF/container.xml` -> OPF manifest).
  - `probe_youtube_thumbnail(video_id)` probing `maxresdefault.jpg` -> `sddefault.jpg` -> `hqdefault.jpg` -> `mqdefault.jpg` (`HTTP 200` + `image/*`).
  - `extract_web_recipe_image(html)` reading `JSON-LD Recipe.image` -> `<meta property="og:image">`.
  - `backfill_images` CLI updating existing `RecipeBundle` files that have `source_ref` without mutating macro or step data.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **Backward-Compatible `RecipeMedia` Contract (`food-core`):**
   - **Given** existing `RecipeBundle` fixtures without `media`
   - **When** `food-core` types and validators run
   - **Then** all existing `SLICE-01`–`SLICE-10` tests pass unchanged, and recipes with `media` validate cleanly.
2. **Offline `4:3` WebP Blob Store (`storage-local`):**
   - **Given** a user photo or imported recipe image
   - **When** stored via `saveRecipeMediaBlob`
   - **Then** the stored asset is `image/webp` at `4:3` aspect ratio (`<=960x720`), survives offline reloads in IndexedDB, and can be retrieved via `getRecipeMediaBlob`.
3. **Automated Source Extraction & Backfill (`ingest-tools`):**
   - **Given** a PDF/EPUB cookbook, YouTube video ID, or recipe HTML page
   - **When** the corresponding extractor or `backfill_images` CLI runs
   - **Then** PDF/EPUB images are extracted to `4:3` WebP, YouTube thumbnails fall back cleanly from `maxresdefault` to `mqdefault` without blind hotlinking, Web pages prefer `JSON-LD Recipe.image` over `og:image`, and `media` metadata records `image_source` and `source_ref`.
4. **Fog-of-War Blueprints & "Cook & Snap to Unlock" (`ui-app`):**
   - **Given** a recipe with `image_source: "blueprint"` or missing `image_path`/`blob_key`
   - **When** rendered in `ui-app`
   - **Then** it displays one of 10 deterministic warm-ink SVG vessel blueprints (`aspect-ratio: 4 / 3`) and offers a single-tap "Cook & Snap to Unlock" camera/file input that converts the captured photo to `4:3` WebP, saves it to IndexedDB, and replaces the blueprint immediately.

## 4. Explicit Non-Goals

- Does NOT include multi-photo galleries, cloud CDN uploads, or external image hotlinking at runtime.
- Does NOT redesign the full Today/Codex/Gear/Batch views (`SLICE-13`–`SLICE-15`).

## 5. Verification Commands

- `pnpm -r typecheck`
- `pnpm -r lint`
- `pnpm test -- --run`
- `pnpm --filter ui-app test:visual src/views/recipe-media.spec.ts`
