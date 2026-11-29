const PAPER_GRAIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">' +
  '<filter id="ko-grain"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" stitchTiles="stitch"/>' +
  '<feColorMatrix type="saturate" values="0"/></filter>' +
  '<rect width="200" height="200" filter="url(#ko-grain)" opacity="0.02"/>' +
  "</svg>";

let cachedPaperGrainDataUri: string | null = null;

/**
 * Returns a cached 200x200 SVG feTurbulence paper grain data URI (<=2% opacity)
 * for static background tiling on outer workbench canvases and blueprint frames.
 */
export function getPaperGrainDataUri(): string {
  if (cachedPaperGrainDataUri === null) {
    cachedPaperGrainDataUri = `url("data:image/svg+xml,${encodeURIComponent(PAPER_GRAIN_SVG)}")`;
  }
  return cachedPaperGrainDataUri;
}

export const PAPER_GRAIN_TILE_SIZE = 200;
export const PAPER_GRAIN_MAX_OPACITY = 0.02;
