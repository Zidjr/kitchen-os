# PLAN: SLICE-12 Recipe Media DTO, IndexedDB 4:3 WebP Store, Image Extraction & Fog-of-War Blueprints

## Scope & Files

1. `packages/food-core/src/types.ts`
   - Add `RecipeImageSource`, `BlueprintVessel`, `RecipeMedia`.
   - Add additive optional `readonly media?: RecipeMedia` to `BatchComponent` and `AssemblyMeal`.
2. `packages/storage-local`
   - Create `src/media-store.ts`: pure `computeCenterCrop4x3`, `encodeImageTo4x3Webp`, `resolveRecipeMediaBlobKey`.
   - Extend `StoragePort`, `createSpyStoragePort`, `InMemoryStorageAdapter`, and `DexieStorageAdapter` (Dexie v2 `recipe_media` store) with `saveRecipeMediaBlob`, `getRecipeMediaBlob`, `deleteRecipeMediaBlob`.
   - Add `src/media-store.test.ts` testing dual-adapter persistence, reopen survival, delete, and 4:3 crop geometry.
3. `packages/ingest-tools`
   - Extend `src/validator.ts` to validate optional `media` on components and meals.
   - Add `src/media-extract.ts`, `scripts/extract_cookbook_images.py` (PDF `pymupdf` + stdlib fallback, EPUB `META-INF/container.xml` -> OPF manifest), and `bin/backfill-images.mjs`.
   - Add `src/media-extract.test.ts` covering YouTube fallback, JSON-LD vs `og:image`, EPUB/PDF extraction, and non-destructive `backfillBundleImages`.
4. `packages/ui-app`
   - Add `src/views/media/BlueprintPlate.tsx` + `.module.css` (10 deterministic warm-ink SVG vessel blueprints, `aspect-ratio: 4 / 3`, drafting grid).
   - Add `src/views/media/RecipePlateMedia.tsx` + `.module.css` (IndexedDB blob hydration, Fog-of-War blueprint fallback, "Cook & Snap to Unlock" 4:3 WebP capture + Skip for Now).
   - Add `src/views/recipe-media.test.tsx` + `src/views/recipe-media.spec.ts`.

## Verification

- `npm run typecheck`
- `npm run lint`
- `npm test --workspace=food-core && npm test --workspace=storage-local && npm test --workspace=ui-app`
- `npx vitest run src/media-extract.test.ts src/validator.test.ts src/domain-audit.test.ts src/boundary-edges.test.ts` in `packages/ingest-tools`
- `npm run build --workspace=ui-app`
