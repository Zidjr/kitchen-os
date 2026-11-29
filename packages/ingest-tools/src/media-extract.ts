import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type BlueprintVessel,
  type RecipeBundle,
  type RecipeMedia,
  type Result,
} from "food-core";
import { serializeCanonicalRecipeBundle, validateRecipeBundleSchema } from "./validator.js";

const YOUTUBE_THUMB_TIERS = [
  "maxresdefault.jpg",
  "sddefault.jpg",
  "hqdefault.jpg",
  "mqdefault.jpg",
] as const;

export type YouTubeThumbTier = (typeof YOUTUBE_THUMB_TIERS)[number];

export interface HttpProbeResponse {
  readonly ok: boolean;
  readonly status: number;
  readonly headers: {
    get(name: string): string | null;
  };
  readonly arrayBuffer?: () => Promise<ArrayBuffer>;
  readonly text?: () => Promise<string>;
}

export type ProbeFetch = (
  url: string,
  init?: {
    readonly method?: string;
    readonly headers?: Readonly<Record<string, string>>;
    readonly redirect?: "follow" | "error" | "manual";
  },
) => Promise<HttpProbeResponse>;

export interface BinaryFetchResult {
  readonly bytes: Uint8Array;
  readonly content_type: string;
  readonly url: string;
}

export interface YouTubeThumbnailProbeResult {
  readonly video_id: string;
  readonly url: string;
  readonly tier: YouTubeThumbTier;
  readonly content_type: string;
}

export interface WebRecipeImageResult {
  readonly url: string;
  readonly extraction_source: "json_ld" | "og_image";
}

export interface ExtractedCookbookImage {
  readonly index: number;
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly mime_type: string;
  readonly converted_4x3_webp: boolean;
  readonly page?: number;
  readonly xref?: number;
  readonly manifest_href?: string;
}

export interface CookbookExtractionReport {
  readonly source_path: string;
  readonly format: "pdf" | "epub";
  readonly backend: string;
  readonly images: readonly ExtractedCookbookImage[];
}

export interface NormalizedWebpMeta {
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly src_width: number;
  readonly src_height: number;
  readonly mime_type: string;
  readonly converted_4x3_webp: boolean;
}

export interface ExternalMediaIngestResult {
  readonly recipe_id: string;
  readonly media: RecipeMedia;
  readonly width: number;
  readonly height: number;
  readonly src_width: number;
  readonly src_height: number;
  readonly extracted_image_url: string;
}

export interface BackfillBundleOptions {
  readonly fetchImpl?: ProbeFetch;
  readonly fetchBytes?: (url: string) => Promise<BinaryFetchResult | null>;
  readonly resolveWebHtml?: (url: string) => Promise<string | null>;
  readonly cookbookImageBaseDir?: string;
  readonly outputDir?: string;
  readonly publicPrefix?: string;
  readonly pythonBin?: string;
}

export interface BackfillReport {
  readonly bundle: RecipeBundle;
  readonly updated_components: number;
  readonly updated_meals: number;
  readonly blueprint_fallbacks: number;
  readonly resolved_sources: number;
}

const DEFAULT_HTTP_HEADERS: Readonly<Record<string, string>> = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,image/avif,image/webp,image/jpeg,image/*,*/*;q=0.8",
};

const BLUEPRINT_VESSELS: readonly BlueprintVessel[] = [
  "skillet",
  "pot",
  "bowl",
  "jar",
  "dessert_cup",
  "chopper",
  "plate",
  "pan_lid",
  "mixer",
  "thermos",
];

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministically selects one of the 10 warm-ink SVG vessel blueprints for any recipe/component.
 */
export function selectBlueprintVessel(item: {
  readonly id: string;
  readonly role?: string;
  readonly slot?: string;
  readonly required_caps?: readonly string[];
}): BlueprintVessel {
  if (item.slot === "DESSERT") {
    return "dessert_cup";
  }
  if (item.role === "SAUCE") {
    return "jar";
  }
  const caps = item.required_caps ?? [];
  if (caps.includes("COVERED_SKILLET")) {
    return "pan_lid";
  }
  if (caps.includes("SEAR_SAUTE") || caps.includes("DEEP_PAN")) {
    return "skillet";
  }
  if (caps.includes("BOIL_SIMMER")) {
    return "pot";
  }
  if (caps.includes("WHIP_EMULSIFY") || caps.includes("SMOOTH_EMULSIFY")) {
    return "mixer";
  }
  if (caps.includes("CHOP_MINCE") || caps.includes("PUREE_SOFT")) {
    return "chopper";
  }
  if (item.slot === "BREAKFAST") {
    return "bowl";
  }
  if (item.slot === "LUNCH" || item.slot === "DINNER") {
    return "plate";
  }
  return BLUEPRINT_VESSELS[stableHash(item.id) % BLUEPRINT_VESSELS.length] ?? "skillet";
}

/**
 * Extracts a canonical 11-character YouTube video ID from standard, short, shorts, embed, or live URLs.
 */
export function extractYouTubeVideoId(sourceRef: string): string | null {
  const trimmed = sourceRef.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?(?:[^#&]*&)*v=|shorts\/|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:[?&#/]|$)/,
  );
  return match?.[1] ?? null;
}

function getGlobalFetcher(fetchImpl?: ProbeFetch): ProbeFetch | undefined {
  const globalFetch = (globalThis as unknown as { fetch?: ProbeFetch }).fetch;
  return (
    fetchImpl ?? (typeof globalFetch === "function" ? globalFetch.bind(globalThis) : undefined)
  );
}

/**
 * Probes YouTube thumbnail tiers in descending quality order (`maxresdefault` -> `mqdefault`)
 * and verifies `HTTP 200` + `image/*` content-type without blind hotlinking.
 */
export async function probeYouTubeThumbnail(
  videoIdOrUrl: string,
  fetchImpl?: ProbeFetch,
): Promise<YouTubeThumbnailProbeResult | null> {
  const videoId = extractYouTubeVideoId(videoIdOrUrl);
  if (videoId === null) {
    return null;
  }
  const fetcher = getGlobalFetcher(fetchImpl);
  if (!fetcher) {
    return null;
  }

  for (const tier of YOUTUBE_THUMB_TIERS) {
    const url = `https://i.ytimg.com/vi/${videoId}/${tier}`;
    try {
      const response = await fetcher(url, { method: "HEAD", headers: DEFAULT_HTTP_HEADERS });
      const contentType = response.headers.get("content-type") ?? "";
      if (
        response.ok &&
        response.status === 200 &&
        contentType.toLowerCase().startsWith("image/")
      ) {
        return {
          video_id: videoId,
          url,
          tier,
          content_type: contentType,
        };
      }
    } catch {
      // Try next lower tier cleanly.
    }
  }
  return null;
}

/**
 * Heuristic URL filter discarding favicons, SVGs, avatars, tracking pixels, and generic site logos.
 */
export function isLikelyNonDishImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.startsWith("data:image/svg+xml")) {
    return true;
  }
  const lower = trimmed.toLowerCase();
  if (/\.(svg|ico)(\?|$|#)/i.test(lower)) {
    return true;
  }
  return /(favicon|apple-touch-icon|site[-_]?logo|brand[-_]?logo|\/logos?\/|header[-_]?logo|navbar[-_]?logo|sprite|gravatar|avatar|1x1|blank\.gif|transparent\.png|spacer\.gif)/.test(
    lower,
  );
}

function collectImageValues(candidate: unknown, out: string[]): void {
  if (typeof candidate === "string") {
    const trimmed = candidate.trim();
    if (trimmed.length > 0) {
      out.push(trimmed);
    }
    return;
  }
  if (Array.isArray(candidate)) {
    for (const item of candidate) {
      collectImageValues(item, out);
    }
    return;
  }
  if (typeof candidate === "object" && candidate !== null) {
    const rec = candidate as Record<string, unknown>;
    if (typeof rec.url === "string" && rec.url.trim().length > 0) {
      out.push(rec.url.trim());
    } else if (typeof rec.contentUrl === "string" && rec.contentUrl.trim().length > 0) {
      out.push(rec.contentUrl.trim());
    }
  }
}

function isRecipeNode(node: Record<string, unknown>): boolean {
  const rawType = node["@type"];
  if (typeof rawType === "string") {
    return rawType.toLowerCase() === "recipe";
  }
  if (Array.isArray(rawType)) {
    return rawType.some((entry) => typeof entry === "string" && entry.toLowerCase() === "recipe");
  }
  return false;
}

function collectJsonLdRecipeImages(
  node: unknown,
  recipeUrls: string[],
  primaryUrls: string[],
): void {
  if (Array.isArray(node)) {
    for (const item of node) {
      collectJsonLdRecipeImages(item, recipeUrls, primaryUrls);
    }
    return;
  }
  if (typeof node !== "object" || node === null) {
    return;
  }
  const rec = node as Record<string, unknown>;
  if (isRecipeNode(rec)) {
    collectImageValues(rec.image, recipeUrls);
  }
  if (Array.isArray(rec["@graph"])) {
    collectJsonLdRecipeImages(rec["@graph"], recipeUrls, primaryUrls);
  }
  if (rec.primaryImageOfPage !== undefined) {
    collectImageValues(rec.primaryImageOfPage, primaryUrls);
  }
}

function resolveMaybeRelativeUrl(candidate: string, baseUrl?: string): string | null {
  const clean = candidate.trim();
  if (!clean) return null;
  if (!baseUrl) return clean;
  try {
    return new URL(clean, baseUrl).href;
  } catch {
    return /^https?:\/\//i.test(clean) ? clean : null;
  }
}

/**
 * Extracts ranked recipe image candidates from HTML in strict precedence:
 * 1. JSON-LD `@type: "Recipe"` `.image` (`@graph`, `string`, `string[]`, `ImageObject.url`)
 * 2. JSON-LD `primaryImageOfPage`
 * 3. `<meta property="og:image">`
 * Obvious site logos, favicons, SVGs, and placeholder URLs are discarded.
 */
export function extractWebRecipeImageCandidates(
  html: string,
  baseUrl?: string,
): readonly WebRecipeImageResult[] {
  const jsonLdRecipes: string[] = [];
  const jsonLdPrimary: string[] = [];

  const scriptRegex =
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null = scriptRegex.exec(html);
  while (match !== null) {
    const rawJson = match[1]?.trim() ?? "";
    if (rawJson.length > 0) {
      try {
        const parsed: unknown = JSON.parse(rawJson);
        collectJsonLdRecipeImages(parsed, jsonLdRecipes, jsonLdPrimary);
      } catch {
        // Ignore malformed JSON-LD block and keep scanning.
      }
    }
    match = scriptRegex.exec(html);
  }

  const ogUrls: string[] = [];
  const ogRegexA = /<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["'][^>]*>/gi;
  const ogRegexB = /<meta\b[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["'][^>]*>/gi;
  let ogMatch: RegExpExecArray | null = ogRegexA.exec(html);
  while (ogMatch !== null) {
    if (ogMatch[1]) ogUrls.push(ogMatch[1].trim());
    ogMatch = ogRegexA.exec(html);
  }
  ogMatch = ogRegexB.exec(html);
  while (ogMatch !== null) {
    if (ogMatch[1]) ogUrls.push(ogMatch[1].trim());
    ogMatch = ogRegexB.exec(html);
  }

  const seen = new Set<string>();
  const ranked: WebRecipeImageResult[] = [];
  const pushAll = (urls: readonly string[], source: "json_ld" | "og_image") => {
    for (const raw of urls) {
      const resolved = resolveMaybeRelativeUrl(raw, baseUrl);
      if (!resolved || isLikelyNonDishImageUrl(resolved) || seen.has(resolved)) {
        continue;
      }
      seen.add(resolved);
      ranked.push({ url: resolved, extraction_source: source });
    }
  };

  pushAll(jsonLdRecipes, "json_ld");
  pushAll(jsonLdPrimary, "json_ld");
  pushAll(ogUrls, "og_image");
  return ranked;
}

/**
 * Extracts recipe image URL from HTML, preferring Schema.org `JSON-LD Recipe.image`
 * over Open Graph `<meta property="og:image">`.
 */
export function extractWebRecipeImage(html: string, baseUrl?: string): WebRecipeImageResult | null {
  return extractWebRecipeImageCandidates(html, baseUrl)[0] ?? null;
}

/**
 * Default Node HTTP HTML fetcher (bypasses browser CORS for Deep Research & recipe pages).
 */
export async function fetchWebHtmlDefault(
  url: string,
  fetchImpl?: ProbeFetch,
): Promise<string | null> {
  const fetcher = getGlobalFetcher(fetchImpl);
  if (!fetcher) return null;
  try {
    const res = await fetcher(url, {
      method: "GET",
      headers: DEFAULT_HTTP_HEADERS,
      redirect: "follow",
    });
    if (!res.ok || typeof res.text !== "function") {
      return null;
    }
    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    if (ct && !ct.includes("html") && !ct.includes("text") && !ct.includes("xml")) {
      return null;
    }
    return await res.text();
  } catch {
    return null;
  }
}

/**
 * Default binary image fetcher validating HTTP 200 and `image/*` MIME content-type.
 */
export async function fetchImageBytesDefault(
  url: string,
  fetchImpl?: ProbeFetch,
): Promise<BinaryFetchResult | null> {
  const fetcher = getGlobalFetcher(fetchImpl);
  if (!fetcher) return null;
  try {
    const res = await fetcher(url, {
      method: "GET",
      headers: DEFAULT_HTTP_HEADERS,
      redirect: "follow",
    });
    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!res.ok || res.status !== 200 || !contentType.startsWith("image/")) {
      return null;
    }
    if (typeof res.arrayBuffer !== "function") {
      return null;
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 512) {
      return null;
    }
    return {
      bytes: Buffer.from(buf),
      content_type: contentType,
      url,
    };
  } catch {
    return null;
  }
}

/**
 * Normalizes raw image bytes to a center-cropped `4:3` WebP (`<= 960x720`, quality `82`),
 * rejecting placeholders/tiny thumbnails below `minWidth x minHeight`.
 */
export function normalizeImageBytesTo4x3Webp(
  bytes: Uint8Array,
  outputPath: string,
  options?: {
    readonly minWidth?: number;
    readonly minHeight?: number;
    readonly pythonBin?: string;
  },
): Result<NormalizedWebpMeta> {
  const absOut = resolve(outputPath);
  mkdirSync(dirname(absOut), { recursive: true });
  const moduleDir = dirname(fileURLToPath(import.meta.url));
  const scriptPath = resolve(moduleDir, "../scripts/extract_cookbook_images.py");

  const tmp = mkdtempSync(join(tmpdir(), "kitchen-os-imgnorm-"));
  try {
    const inFile = join(tmp, "raw-input.bin");
    writeFileSync(inFile, bytes);

    const args = [
      scriptPath,
      "--normalize-image",
      "--input",
      inFile,
      "--out-file",
      absOut,
      "--min-width",
      String(options?.minWidth ?? 200),
      "--min-height",
      String(options?.minHeight ?? 150),
    ];

    const proc = spawnSync(options?.pythonBin ?? "python3", args, {
      encoding: "utf-8",
    });

    if (proc.error) {
      return err("INVALID_IMPORT_BUNDLE", `Failed to run image normalizer: ${proc.error.message}`);
    }
    if (proc.status !== 0) {
      return err(
        "INVALID_IMPORT_BUNDLE",
        `Image rejected during 4:3 WebP normalization: ${(proc.stderr || proc.stdout).trim()}`,
      );
    }

    const parsed = JSON.parse(proc.stdout) as NormalizedWebpMeta;
    return ok(parsed);
  } catch (error) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Invalid output from image normalizer: ${error instanceof Error ? error.message : String(error)}`,
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * Downloads, validates real dimensions, center-crops to `4:3` WebP (`<= 960x720`, quality `82`),
 * and saves an offline image for any external YouTube or Web Recipe URL.
 */
export async function ingestExternalRecipeMedia(input: {
  readonly recipeId: string;
  readonly sourceUrl: string;
  readonly outputDir: string;
  readonly publicPrefix?: string;
  readonly fetchImpl?: ProbeFetch;
  readonly fetchBytes?: (url: string) => Promise<BinaryFetchResult | null>;
  readonly resolveWebHtml?: (url: string) => Promise<string | null>;
  readonly minWidth?: number;
  readonly minHeight?: number;
  readonly pythonBin?: string;
}): Promise<Result<ExternalMediaIngestResult>> {
  const trimmedUrl = input.sourceUrl.trim();
  const prefix = (input.publicPrefix ?? "/recipes").replace(/\/+$/, "");
  const outWebpPath = join(resolve(input.outputDir), `${input.recipeId}.webp`);
  const imagePath = `${prefix}/${input.recipeId}.webp`;
  const byteFetcher =
    input.fetchBytes ?? ((u: string) => fetchImageBytesDefault(u, input.fetchImpl));

  const ytId = extractYouTubeVideoId(trimmedUrl);
  if (ytId !== null) {
    for (const tier of YOUTUBE_THUMB_TIERS) {
      const tierUrl = `https://i.ytimg.com/vi/${ytId}/${tier}`;
      const fetched = await byteFetcher(tierUrl);
      if (!fetched) {
        continue;
      }
      const norm = normalizeImageBytesTo4x3Webp(fetched.bytes, outWebpPath, {
        minWidth: input.minWidth ?? 200,
        minHeight: input.minHeight ?? 150,
        pythonBin: input.pythonBin,
      });
      if (norm.ok) {
        return ok({
          recipe_id: input.recipeId,
          media: {
            image_path: imagePath,
            image_source: "youtube",
            source_ref: tierUrl,
          },
          width: norm.value.width,
          height: norm.value.height,
          src_width: norm.value.src_width,
          src_height: norm.value.src_height,
          extracted_image_url: tierUrl,
        });
      }
    }
    return err(
      "INVALID_IMPORT_BUNDLE",
      `No non-placeholder YouTube thumbnail found across maxres/sd/hq/mq for "${ytId}"`,
    );
  }

  if (!/^https?:\/\//i.test(trimmedUrl)) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Unsupported external recipe URL (expected YouTube or http(s) URL): ${trimmedUrl}`,
    );
  }

  const html = input.resolveWebHtml
    ? await input.resolveWebHtml(trimmedUrl)
    : await fetchWebHtmlDefault(trimmedUrl, input.fetchImpl);

  if (!html) {
    return err("INVALID_IMPORT_BUNDLE", `Failed to fetch HTML from recipe URL: ${trimmedUrl}`);
  }

  const candidates = extractWebRecipeImageCandidates(html, trimmedUrl);
  for (const candidate of candidates) {
    const fetched = await byteFetcher(candidate.url);
    if (!fetched) {
      continue;
    }
    const norm = normalizeImageBytesTo4x3Webp(fetched.bytes, outWebpPath, {
      minWidth: input.minWidth ?? 240,
      minHeight: input.minHeight ?? 180,
      pythonBin: input.pythonBin,
    });
    if (norm.ok) {
      return ok({
        recipe_id: input.recipeId,
        media: {
          image_path: imagePath,
          image_source: "web_og",
          source_ref: trimmedUrl,
        },
        width: norm.value.width,
        height: norm.value.height,
        src_width: norm.value.src_width,
        src_height: norm.value.src_height,
        extracted_image_url: candidate.url,
      });
    }
  }

  return err(
    "INVALID_IMPORT_BUNDLE",
    `No valid non-logo dish image (>=240x180) found at web recipe URL: ${trimmedUrl}`,
  );
}

/**
 * Runs `scripts/extract_cookbook_images.py` against a local PDF or EPUB cookbook.
 */
export function extractCookbookImages(
  sourcePath: string,
  outputDir: string,
  options?: { readonly maxImages?: number; readonly pythonBin?: string },
): Result<CookbookExtractionReport> {
  const absSource = resolve(sourcePath);
  if (!existsSync(absSource)) {
    return err("INVALID_IMPORT_BUNDLE", `Cookbook source not found: ${absSource}`);
  }
  const absOut = resolve(outputDir);
  mkdirSync(absOut, { recursive: true });

  const moduleDir = dirname(fileURLToPath(import.meta.url));
  const scriptPath = resolve(moduleDir, "../scripts/extract_cookbook_images.py");
  const args = [scriptPath, absSource, absOut];
  if (options?.maxImages !== undefined) {
    args.push(String(options.maxImages));
  }

  const proc = spawnSync(options?.pythonBin ?? "python3", args, {
    encoding: "utf-8",
  });

  if (proc.error) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Failed to launch python3 extractor: ${proc.error.message}`,
    );
  }
  if (proc.status !== 0) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Cookbook image extraction failed: ${(proc.stderr || proc.stdout).trim()}`,
    );
  }

  try {
    const parsed = JSON.parse(proc.stdout) as CookbookExtractionReport;
    return ok(parsed);
  } catch (error) {
    return err(
      "INVALID_IMPORT_BUNDLE",
      `Invalid JSON report from cookbook image extractor: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

async function resolveItemMedia(
  item: {
    readonly id: string;
    readonly role?: string;
    readonly slot?: string;
    readonly required_caps?: readonly string[];
    readonly media?: RecipeMedia;
    readonly topSourceRef?: string;
  },
  options?: BackfillBundleOptions,
): Promise<{
  readonly media: RecipeMedia;
  readonly changed: boolean;
  readonly resolvedSource: boolean;
}> {
  const existing = item.media;
  const vessel = existing?.blueprint_vessel ?? selectBlueprintVessel(item);
  const publicPrefix = (options?.publicPrefix ?? "/recipes").replace(/\/+$/, "");

  // Preserve verified non-blueprint local assets or user blob captures without mutating.
  if (
    existing &&
    existing.image_source !== "blueprint" &&
    (existing.image_path || existing.blob_key)
  ) {
    if (existing.blueprint_vessel) {
      return { media: existing, changed: false, resolvedSource: false };
    }
    return {
      media: { ...existing, blueprint_vessel: vessel },
      changed: true,
      resolvedSource: false,
    };
  }

  // Also check if a real `.webp` already exists on disk in `outputDir` (e.g. extracted from cookbook).
  if (options?.outputDir && existsSync(join(resolve(options.outputDir), `${item.id}.webp`))) {
    const localPath = `${publicPrefix}/${item.id}.webp`;
    const nextMedia: RecipeMedia = {
      image_path: localPath,
      image_source:
        existing?.image_source && existing.image_source !== "blueprint"
          ? existing.image_source
          : "cookbook",
      ...(existing?.source_ref ? { source_ref: existing.source_ref } : {}),
      blueprint_vessel: vessel,
    };
    const changed =
      existing?.image_path !== nextMedia.image_path ||
      existing?.image_source !== nextMedia.image_source ||
      existing?.blueprint_vessel !== nextMedia.blueprint_vessel;
    return {
      media: nextMedia,
      changed,
      resolvedSource: nextMedia.image_source !== existing?.image_source,
    };
  }

  const candidateRef = existing?.source_ref ?? item.topSourceRef;
  if (candidateRef) {
    // When `outputDir` is specified, download + validate dimensions + normalize to 4:3 WebP on disk.
    if (
      options?.outputDir &&
      (extractYouTubeVideoId(candidateRef) !== null || /^https?:\/\//i.test(candidateRef))
    ) {
      const ingested = await ingestExternalRecipeMedia({
        recipeId: item.id,
        sourceUrl: candidateRef,
        outputDir: options.outputDir,
        publicPrefix,
        fetchImpl: options.fetchImpl,
        fetchBytes: options.fetchBytes,
        resolveWebHtml: options.resolveWebHtml,
        pythonBin: options.pythonBin,
      });
      if (ingested.ok) {
        return {
          media: { ...ingested.value.media, blueprint_vessel: vessel },
          changed: true,
          resolvedSource: true,
        };
      }
    }

    // 1. Probe-only external fallback (only when `outputDir` is omitted; when `outputDir` is set and
    // ingestion rejected placeholders/small logos above, never emit unbacked `media/*` paths).
    if (!options?.outputDir) {
      const ytId = extractYouTubeVideoId(candidateRef);
      if (ytId !== null) {
        const probed = await probeYouTubeThumbnail(ytId, options?.fetchImpl);
        if (probed !== null) {
          return {
            media: {
              image_path: `media/youtube/${item.id}.webp`,
              image_source: "youtube",
              source_ref: probed.url,
              blueprint_vessel: vessel,
            },
            changed: true,
            resolvedSource: true,
          };
        }
      }

      if (/^https?:\/\//i.test(candidateRef)) {
        const html = options?.resolveWebHtml ? await options.resolveWebHtml(candidateRef) : null;
        if (html) {
          const extracted = extractWebRecipeImage(html, candidateRef);
          if (extracted !== null) {
            return {
              media: {
                image_path: `media/web/${item.id}.webp`,
                image_source: "web_og",
                source_ref: extracted.url,
                blueprint_vessel: vessel,
              },
              changed: true,
              resolvedSource: true,
            };
          }
        }
      }
    }

    // 3. Local cookbook image path reference
    if (
      options?.cookbookImageBaseDir &&
      existsSync(join(options.cookbookImageBaseDir, candidateRef))
    ) {
      const fileName = basename(candidateRef);
      return {
        media: {
          image_path: `${publicPrefix}/${fileName}`,
          image_source: "cookbook",
          source_ref: candidateRef,
          blueprint_vessel: vessel,
        },
        changed: true,
        resolvedSource: true,
      };
    }
  }

  // Fallback to deterministic Fog-of-War blueprint metadata (omit non-existent `image_path` cleanly).
  const fallback: RecipeMedia = {
    image_source: "blueprint",
    ...(existing?.source_ref ? { source_ref: existing.source_ref } : {}),
    blueprint_vessel: vessel,
  };
  const changed =
    existing === undefined ||
    existing.image_source !== fallback.image_source ||
    existing.blueprint_vessel !== fallback.blueprint_vessel ||
    existing.image_path !== undefined;
  return { media: fallback, changed, resolvedSource: false };
}

/**
 * Backfills `media` metadata across all components and meals in a `RecipeBundle`
 * without mutating any ingredient, macro, equipment, or step fields.
 */
export async function backfillBundleImages(
  bundle: RecipeBundle,
  options?: BackfillBundleOptions,
): Promise<Result<BackfillReport>> {
  const valid = validateRecipeBundleSchema(bundle);
  if (!valid.ok) {
    return valid;
  }
  const clean = valid.value;

  let updatedComponents = 0;
  let updatedMeals = 0;
  let blueprintFallbacks = 0;
  let resolvedSources = 0;

  const nextComponents: BatchComponent[] = [];
  for (const comp of clean.components) {
    const res = await resolveItemMedia(
      {
        id: comp.id,
        role: comp.role,
        required_caps: comp.required_caps,
        media: comp.media,
        topSourceRef: comp.source_ref,
      },
      options,
    );
    if (res.changed) updatedComponents += 1;
    if (res.resolvedSource) resolvedSources += 1;
    if (res.media.image_source === "blueprint") blueprintFallbacks += 1;
    nextComponents.push({ ...comp, media: res.media });
  }

  const nextMeals: AssemblyMeal[] = [];
  for (const meal of clean.meals) {
    const res = await resolveItemMedia(
      {
        id: meal.id,
        slot: meal.slot,
        required_caps: meal.required_caps,
        media: meal.media,
        topSourceRef: meal.source_ref,
      },
      options,
    );
    if (res.changed) updatedMeals += 1;
    if (res.resolvedSource) resolvedSources += 1;
    if (res.media.image_source === "blueprint") blueprintFallbacks += 1;
    nextMeals.push({ ...meal, media: res.media });
  }

  const nextBundle: RecipeBundle = {
    ...clean,
    components: nextComponents,
    meals: nextMeals,
  };

  return ok({
    bundle: nextBundle,
    updated_components: updatedComponents,
    updated_meals: updatedMeals,
    blueprint_fallbacks: blueprintFallbacks,
    resolved_sources: resolvedSources,
  });
}

function readFlagValue(argv: readonly string[], flag: string): string | undefined {
  const idx = argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= argv.length) return undefined;
  return argv[idx + 1];
}

/**
 * CLI runner for `backfill-images` — reads a JSON `RecipeBundle`, downloads/normalizes
 * external or local recipe images into `4:3` WebP, and writes canonical JSON when `--write` is passed.
 */
export async function runBackfillImagesCli(
  argv: readonly string[],
  options?: BackfillBundleOptions,
): Promise<{ readonly exitCode: number; readonly stdout: string; readonly stderr: string }> {
  if (argv.includes("--help") || argv.includes("-h")) {
    return {
      exitCode: 0,
      stdout:
        "Usage: backfill-images <bundle.json> [--write] [--out-dir <dir>] [--public-prefix </recipes>] [--probe-only]\n",
      stderr: "",
    };
  }
  const writeInPlace = argv.includes("--write");
  const probeOnly = argv.includes("--probe-only");
  const outDirFlag = readFlagValue(argv, "--out-dir");
  const publicPrefixFlag = readFlagValue(argv, "--public-prefix");

  const skipIndices = new Set<number>();
  for (const f of ["--out-dir", "--public-prefix"]) {
    const idx = argv.indexOf(f);
    if (idx !== -1) {
      skipIndices.add(idx);
      skipIndices.add(idx + 1);
    }
  }
  const fileArg = argv.find((arg, idx) => !skipIndices.has(idx) && !arg.startsWith("-"));
  if (!fileArg) {
    return {
      exitCode: 2,
      stdout: "",
      stderr:
        "Usage: backfill-images <bundle.json> [--write] [--out-dir <dir>] [--public-prefix </recipes>] [--probe-only]\n",
    };
  }
  const absPath = resolve(fileArg);
  if (!existsSync(absPath)) {
    return {
      exitCode: 1,
      stdout: "",
      stderr: `Bundle file not found: ${absPath}\n`,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(absPath, "utf-8"));
  } catch (error) {
    return {
      exitCode: 1,
      stdout: "",
      stderr: `Invalid JSON in ${absPath}: ${error instanceof Error ? error.message : String(error)}\n`,
    };
  }

  const effectiveOptions: BackfillBundleOptions = {
    ...options,
    ...(outDirFlag && !probeOnly ? { outputDir: outDirFlag } : {}),
    ...(publicPrefixFlag ? { publicPrefix: publicPrefixFlag } : {}),
  };

  const res = await backfillBundleImages(parsed as RecipeBundle, effectiveOptions);
  if (!res.ok) {
    return {
      exitCode: 1,
      stdout: "",
      stderr: `${res.error.code}: ${res.error.message}\n`,
    };
  }

  if (writeInPlace) {
    const serialized = serializeCanonicalRecipeBundle(res.value.bundle);
    if (!serialized.ok) {
      return {
        exitCode: 1,
        stdout: "",
        stderr: `${serialized.error.code}: ${serialized.error.message}\n`,
      };
    }
    writeFileSync(absPath, serialized.value, "utf-8");
  }

  return {
    exitCode: 0,
    stdout: `${JSON.stringify(
      {
        file: absPath,
        written: writeInPlace,
        output_dir: effectiveOptions.outputDir ?? null,
        updated_components: res.value.updated_components,
        updated_meals: res.value.updated_meals,
        resolved_sources: res.value.resolved_sources,
        blueprint_fallbacks: res.value.blueprint_fallbacks,
      },
      null,
      2,
    )}\n`,
    stderr: "",
  };
}
