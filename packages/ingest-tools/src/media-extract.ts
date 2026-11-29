import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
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
}

export type ProbeFetch = (
  url: string,
  init?: { readonly method?: string },
) => Promise<HttpProbeResponse>;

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
  readonly manifest_href?: string;
}

export interface CookbookExtractionReport {
  readonly source_path: string;
  readonly format: "pdf" | "epub";
  readonly backend: string;
  readonly images: readonly ExtractedCookbookImage[];
}

export interface BackfillBundleOptions {
  readonly fetchImpl?: ProbeFetch;
  readonly resolveWebHtml?: (url: string) => Promise<string | null>;
  readonly cookbookImageBaseDir?: string;
}

export interface BackfillReport {
  readonly bundle: RecipeBundle;
  readonly updated_components: number;
  readonly updated_meals: number;
  readonly blueprint_fallbacks: number;
  readonly resolved_sources: number;
}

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
 * Extracts a canonical 11-character YouTube video ID from a URL or raw ID string.
 */
export function extractYouTubeVideoId(sourceRef: string): string | null {
  const trimmed = sourceRef.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  );
  return match?.[1] ?? null;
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
  const globalFetch = (globalThis as unknown as { fetch?: ProbeFetch }).fetch;
  const fetcher: ProbeFetch | undefined =
    fetchImpl ?? (typeof globalFetch === "function" ? globalFetch.bind(globalThis) : undefined);

  if (!fetcher) {
    return null;
  }

  for (const tier of YOUTUBE_THUMB_TIERS) {
    const url = `https://i.ytimg.com/vi/${videoId}/${tier}`;
    try {
      const response = await fetcher(url, { method: "HEAD" });
      const contentType = response.headers.get("content-type") ?? "";
      if (response.ok && response.status === 200 && contentType.toLowerCase().startsWith("image/")) {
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

function resolveImageValue(candidate: unknown): string | null {
  if (typeof candidate === "string" && candidate.trim().length > 0) {
    return candidate.trim();
  }
  if (Array.isArray(candidate)) {
    for (const item of candidate) {
      const resolved = resolveImageValue(item);
      if (resolved !== null) {
        return resolved;
      }
    }
    return null;
  }
  if (typeof candidate === "object" && candidate !== null) {
    const rec = candidate as Record<string, unknown>;
    if (typeof rec.url === "string" && rec.url.trim().length > 0) {
      return rec.url.trim();
    }
    if (typeof rec.contentUrl === "string" && rec.contentUrl.trim().length > 0) {
      return rec.contentUrl.trim();
    }
  }
  return null;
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

function findJsonLdRecipeImage(node: unknown): string | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findJsonLdRecipeImage(item);
      if (hit !== null) {
        return hit;
      }
    }
    return null;
  }
  if (typeof node !== "object" || node === null) {
    return null;
  }
  const rec = node as Record<string, unknown>;
  if (isRecipeNode(rec)) {
    const direct = resolveImageValue(rec.image);
    if (direct !== null) {
      return direct;
    }
  }
  if (Array.isArray(rec["@graph"])) {
    const graphHit = findJsonLdRecipeImage(rec["@graph"]);
    if (graphHit !== null) {
      return graphHit;
    }
  }
  const primary = resolveImageValue(rec.primaryImageOfPage);
  if (primary !== null) {
    return primary;
  }
  return null;
}

/**
 * Extracts recipe image URL from HTML, preferring Schema.org `JSON-LD Recipe.image`
 * over Open Graph `<meta property="og:image">`.
 */
export function extractWebRecipeImage(html: string): WebRecipeImageResult | null {
  const scriptRegex =
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null = scriptRegex.exec(html);
  while (match !== null) {
    const rawJson = match[1]?.trim() ?? "";
    if (rawJson.length > 0) {
      try {
        const parsed: unknown = JSON.parse(rawJson);
        const jsonLdUrl = findJsonLdRecipeImage(parsed);
        if (jsonLdUrl !== null) {
          return {
            url: jsonLdUrl,
            extraction_source: "json_ld",
          };
        }
      } catch {
        // Ignore malformed JSON-LD block and keep scanning.
      }
    }
    match = scriptRegex.exec(html);
  }

  const ogRegexA =
    /<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["'][^>]*>/i;
  const ogRegexB =
    /<meta\b[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["'][^>]*>/i;
  const ogMatch = html.match(ogRegexA) ?? html.match(ogRegexB);
  const ogUrl = ogMatch?.[1]?.trim();
  if (ogUrl && ogUrl.length > 0) {
    return {
      url: ogUrl,
      extraction_source: "og_image",
    };
  }
  return null;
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
    return err("INVALID_IMPORT_BUNDLE", `Failed to launch python3 extractor: ${proc.error.message}`);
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
  },
  options?: BackfillBundleOptions,
): Promise<{ readonly media: RecipeMedia; readonly changed: boolean; readonly resolvedSource: boolean }> {
  const existing = item.media;
  const vessel = existing?.blueprint_vessel ?? selectBlueprintVessel(item);

  // Preserve verified local image_path or blob_key without mutating.
  if (existing && (existing.image_path || existing.blob_key)) {
    if (existing.blueprint_vessel) {
      return { media: existing, changed: false, resolvedSource: false };
    }
    return {
      media: { ...existing, blueprint_vessel: vessel },
      changed: true,
      resolvedSource: false,
    };
  }

  const sourceRef = existing?.source_ref;
  if (sourceRef) {
    // 1. YouTube source_ref
    const ytId = extractYouTubeVideoId(sourceRef);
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

    // 2. Web recipe URL
    if (/^https?:\/\//i.test(sourceRef) && options?.resolveWebHtml) {
      const html = await options.resolveWebHtml(sourceRef);
      if (html) {
        const extracted = extractWebRecipeImage(html);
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

    // 3. Local cookbook image path reference
    if (
      options?.cookbookImageBaseDir &&
      existsSync(join(options.cookbookImageBaseDir, sourceRef))
    ) {
      return {
        media: {
          image_path: sourceRef,
          image_source: "cookbook",
          source_ref: sourceRef,
          blueprint_vessel: vessel,
        },
        changed: true,
        resolvedSource: true,
      };
    }
  }

  // Fallback to deterministic Fog-of-War blueprint metadata.
  const fallback: RecipeMedia = {
    image_source: "blueprint",
    ...(sourceRef ? { source_ref: sourceRef } : {}),
    blueprint_vessel: vessel,
  };
  const changed =
    existing === undefined ||
    existing.image_source !== fallback.image_source ||
    existing.blueprint_vessel !== fallback.blueprint_vessel;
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

/**
 * CLI runner for `backfill_images` — reads a JSON `RecipeBundle`, backfills `media`
 * without altering macro/step data, and writes canonical JSON when `--write` is passed.
 */
export async function runBackfillImagesCli(
  argv: readonly string[],
  options?: BackfillBundleOptions,
): Promise<{ readonly exitCode: number; readonly stdout: string; readonly stderr: string }> {
  const writeInPlace = argv.includes("--write");
  const fileArg = argv.find((arg) => !arg.startsWith("-"));
  if (!fileArg) {
    return {
      exitCode: 2,
      stdout: "",
      stderr: "Usage: backfill-images <bundle.json> [--write]\n",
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

  const res = await backfillBundleImages(parsed as RecipeBundle, options);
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
