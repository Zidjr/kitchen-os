import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RecipeBundle } from "food-core";
import cookbookAdditions from "../bundles/egypt-cookbook-additions.json" with { type: "json" };
import starterBundle from "../bundles/egypt-starter-bundle.json" with { type: "json" };
import { auditRecipeBundleDomain } from "./domain-audit.js";
import {
  extractWebRecipeImageCandidates,
  extractYouTubeVideoId,
  ingestExternalRecipeMedia,
  isLikelyNonDishImageUrl,
  probeYouTubeThumbnail,
  runBackfillImagesCli,
  type ProbeFetch,
} from "./media-extract.js";
import { validateRecipeBundleSchema } from "./validator.js";

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function makeTestJpeg(
  width: number,
  height: number,
  rgb: readonly [number, number, number],
): Uint8Array {
  const script = [
    "import io, sys",
    "from PIL import Image",
    `img = Image.new('RGB', (${width}, ${height}), (${rgb[0]}, ${rgb[1]}, ${rgb[2]}))`,
    "buf = io.BytesIO()",
    "img.save(buf, format='JPEG', quality=90)",
    "sys.stdout.write(buf.getvalue().hex())",
  ].join("\n");
  const proc = spawnSync("python3", ["-c", script], { encoding: "utf-8" });
  if (proc.status !== 0) {
    throw new Error(`Failed generating test JPEG: ${proc.stderr}`);
  }
  return hexToBytes(proc.stdout);
}

function readWebpDimensions(filePath: string): { width: number; height: number } {
  const script = [
    "import json, sys",
    "from PIL import Image",
    "with Image.open(sys.argv[1]) as img:",
    "    sys.stdout.write(json.dumps({'width': img.width, 'height': img.height, 'format': img.format}))",
  ].join("\n");
  const proc = spawnSync("python3", ["-c", script, filePath], { encoding: "utf-8" });
  if (proc.status !== 0) {
    throw new Error(`Failed reading WebP metadata: ${proc.stderr}`);
  }
  const parsed = JSON.parse(proc.stdout) as { width: number; height: number; format: string };
  expect(parsed.format).toBe("WEBP");
  return { width: parsed.width, height: parsed.height };
}

describe("Local Media Pipeline (YouTube, Web JSON-LD/OG & Backfill CLI)", () => {
  let workDir = "";
  let placeholder120x90: Uint8Array;
  let wide1280x720: Uint8Array;
  let sd480x360: Uint8Array;
  let tall1200x1600: Uint8Array;

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), "kitchen-os-media-pipeline-"));
    placeholder120x90 = makeTestJpeg(120, 90, [140, 140, 140]);
    wide1280x720 = makeTestJpeg(1280, 720, [201, 108, 62]);
    sd480x360 = makeTestJpeg(480, 360, [175, 112, 74]);
    tall1200x1600 = makeTestJpeg(1200, 1600, [84, 138, 92]);
  });

  afterAll(() => {
    if (workDir) {
      rmSync(workDir, { recursive: true, force: true });
    }
  });

  it("extracts 11-char YouTube IDs from standard, si-param, shorts, embed, live, and youtu.be URLs", () => {
    expect(extractYouTubeVideoId("https://www.youtube.com/watch?si=abc&v=dQw4w9WgXcQ&t=42s")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(extractYouTubeVideoId("https://youtu.be/9bZkp7q19f0?si=share123")).toBe("9bZkp7q19f0");
    expect(extractYouTubeVideoId("https://youtube.com/shorts/JGwWNGJdvx8?feature=share")).toBe(
      "JGwWNGJdvx8",
    );
    expect(extractYouTubeVideoId("https://www.youtube.com/embed/kJQP7kiw5Fk")).toBe("kJQP7kiw5Fk");
    expect(extractYouTubeVideoId("https://www.youtube.com/live/21X5lGlDOfg?app=desktop")).toBe(
      "21X5lGlDOfg",
    );
    expect(extractYouTubeVideoId("M7lc1UVf-VE")).toBe("M7lc1UVf-VE");
    expect(extractYouTubeVideoId("https://example.com/recipes/foul")).toBeNull();
  });

  it("rejects HTTP 404 or 120x90 placeholder YouTube thumbnails and normalizes valid tier to 4:3 WebP", async () => {
    const outDir = join(workDir, "yt-out");
    const calls: string[] = [];

    const fallbackRes = await ingestExternalRecipeMedia({
      recipeId: "meal_yt_fallback",
      sourceUrl: "https://youtu.be/dQw4w9WgXcQ?t=5",
      outputDir: outDir,
      fetchBytes: async (url) => {
        calls.push(url);
        if (url.endsWith("/maxresdefault.jpg")) return null;
        if (url.endsWith("/sddefault.jpg")) {
          return { bytes: placeholder120x90, content_type: "image/jpeg", url };
        }
        if (url.endsWith("/hqdefault.jpg")) {
          return { bytes: sd480x360, content_type: "image/jpeg", url };
        }
        return null;
      },
    });

    expect(fallbackRes.ok).toBe(true);
    if (!fallbackRes.ok) return;
    expect(calls).toEqual([
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg",
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/sddefault.jpg",
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    ]);
    expect(fallbackRes.value.media).toEqual({
      image_path: "/recipes/meal_yt_fallback.webp",
      image_source: "youtube",
      source_ref: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    });
    const fallbackMeta = readWebpDimensions(join(outDir, "meal_yt_fallback.webp"));
    expect(fallbackMeta).toEqual({ width: 480, height: 360 });

    const hdRes = await ingestExternalRecipeMedia({
      recipeId: "meal_yt_maxres",
      sourceUrl: "https://www.youtube.com/watch?v=9bZkp7q19f0",
      outputDir: outDir,
      fetchBytes: async (url) => ({ bytes: wide1280x720, content_type: "image/jpeg", url }),
    });
    expect(hdRes.ok).toBe(true);
    if (!hdRes.ok) return;
    expect(readWebpDimensions(join(outDir, "meal_yt_maxres.webp"))).toEqual({
      width: 960,
      height: 720,
    });
  });

  it("ranks JSON-LD @graph Recipe images, primaryImageOfPage, and og:image while filtering logos", async () => {
    expect(isLikelyNonDishImageUrl("https://site.com/assets/site-logo.png")).toBe(true);
    expect(isLikelyNonDishImageUrl("https://site.com/icons/brand.svg")).toBe(true);
    expect(isLikelyNonDishImageUrl("https://cdn.site.com/plates/grilled-chicken.jpg")).toBe(false);

    const html = `
      <!doctype html>
      <html>
        <head>
          <meta content="https://recipes.example/images/site-logo.png" property="og:image" />
          <meta property="og:image" content="/images/og-fallback-dish.jpg" />
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebPage",
                  "primaryImageOfPage": { "@type": "ImageObject", "url": "/images/primary-hero.jpg" }
                },
                {
                  "@type": ["NewsArticle", "Recipe"],
                  "name": "High-Protein Lemon Herb Chicken",
                  "image": [
                    "/assets/favicon.ico",
                    { "@type": "ImageObject", "url": "/images/tiny-thumbnail.jpg" },
                    "/images/lemon-chicken-plate.jpg"
                  ]
                }
              ]
            }
          </script>
        </head>
      </html>
    `;

    const candidates = extractWebRecipeImageCandidates(
      html,
      "https://recipes.example/posts/lemon-chicken",
    );
    expect(candidates).toEqual([
      { url: "https://recipes.example/images/tiny-thumbnail.jpg", extraction_source: "json_ld" },
      {
        url: "https://recipes.example/images/lemon-chicken-plate.jpg",
        extraction_source: "json_ld",
      },
      { url: "https://recipes.example/images/primary-hero.jpg", extraction_source: "json_ld" },
      { url: "https://recipes.example/images/og-fallback-dish.jpg", extraction_source: "og_image" },
    ]);

    const outDir = join(workDir, "web-out");
    const ingested = await ingestExternalRecipeMedia({
      recipeId: "meal_web_lemon_chicken",
      sourceUrl: "https://recipes.example/posts/lemon-chicken",
      outputDir: outDir,
      resolveWebHtml: async () => html,
      fetchBytes: async (url) => {
        if (url.endsWith("/tiny-thumbnail.jpg")) {
          return { bytes: placeholder120x90, content_type: "image/jpeg", url };
        }
        if (url.endsWith("/lemon-chicken-plate.jpg")) {
          return { bytes: tall1200x1600, content_type: "image/jpeg", url };
        }
        return null;
      },
    });

    expect(ingested.ok).toBe(true);
    if (!ingested.ok) return;
    expect(ingested.value.media).toEqual({
      image_path: "/recipes/meal_web_lemon_chicken.webp",
      image_source: "web_og",
      source_ref: "https://recipes.example/posts/lemon-chicken",
    });
    expect(ingested.value.extracted_image_url).toBe(
      "https://recipes.example/images/lemon-chicken-plate.jpg",
    );
    const dim = readWebpDimensions(join(outDir, "meal_web_lemon_chicken.webp"));
    expect(dim.width).toBeLessThanOrEqual(960);
    expect(dim.height).toBeLessThanOrEqual(720);
    expect(Math.abs(dim.width / dim.height - 4 / 3)).toBeLessThan(0.02);
  });

  it("backfills mixed YouTube, Web, local cookbook, and blueprint items cleanly via CLI", async () => {
    const cliDir = join(workDir, "cli-run");
    const outDir = join(cliDir, "public-recipes");
    const cookbookDir = join(cliDir, "cookbook-plates");
    const tempBundlePath = join(cliDir, "mixed-bundle.json");
    const probeFetch: ProbeFetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => "image/jpeg" },
    });

    const sampleProbe = await probeYouTubeThumbnail("dQw4w9WgXcQ", probeFetch);
    expect(sampleProbe?.tier).toBe("maxresdefault.jpg");

    const cloned = structuredClone(starterBundle) as unknown as RecipeBundle;
    const baseMeals = [...cloned.meals];
    const m0 = baseMeals[0]!;
    const m1 = baseMeals[1]!;
    const m2 = baseMeals[2]!;
    const m3 = baseMeals[3]!;

    const mixedBundle: RecipeBundle = {
      ...cloned,
      meals: [
        {
          ...m0,
          source_ref: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
          media: undefined,
        },
        {
          ...m1,
          source_ref: "https://kitchen.example/foul-skillet",
          media: undefined,
        },
        {
          ...m2,
          source_ref: "plates/custom-dish.webp",
          media: undefined,
        },
        {
          ...m3,
          media: {
            image_source: "blueprint",
            image_path: "/recipes/stale-nonexistent.webp",
            source_ref: "egypt-home-adaptation",
            blueprint_vessel: "plate",
          },
        },
        ...baseMeals.slice(4).map((meal) => ({
          ...meal,
          media: {
            image_source: "blueprint" as const,
            source_ref: "egypt-starter-bundle.json",
            blueprint_vessel: meal.media?.blueprint_vessel ?? ("skillet" as const),
          },
        })),
      ],
    };

    mkdirSync(cookbookDir, { recursive: true });
    mkdirSync(join(cookbookDir, "plates"), { recursive: true });
    writeFileSync(join(cookbookDir, "plates", "custom-dish.webp"), wide1280x720);
    writeFileSync(tempBundlePath, JSON.stringify(mixedBundle, null, 2), "utf-8");

    const cliRes = await runBackfillImagesCli([tempBundlePath, "--write", "--out-dir", outDir], {
      cookbookImageBaseDir: cookbookDir,
      resolveWebHtml: async () =>
        '<html><head><meta property="og:image" content="https://kitchen.example/img/dish.jpg"></head></html>',
      fetchBytes: async (url) => {
        if (url.includes("M7lc1UVf-VE")) {
          return { bytes: wide1280x720, content_type: "image/jpeg", url };
        }
        if (url.endsWith("/dish.jpg")) {
          return { bytes: sd480x360, content_type: "image/jpeg", url };
        }
        return null;
      },
    });

    expect(cliRes.exitCode).toBe(0);
    const written = JSON.parse(readFileSync(tempBundlePath, "utf-8")) as RecipeBundle;
    const valid = validateRecipeBundleSchema(written);
    expect(valid.ok).toBe(true);

    const outM0 = written.meals.find((m) => m.id === m0.id)!;
    const outM1 = written.meals.find((m) => m.id === m1.id)!;
    const outM2 = written.meals.find((m) => m.id === m2.id)!;
    const outM3 = written.meals.find((m) => m.id === m3.id)!;

    expect(outM0.media?.image_source).toBe("youtube");
    expect(outM0.media?.image_path).toBe(`/recipes/${m0.id}.webp`);
    expect(existsSync(join(outDir, `${m0.id}.webp`))).toBe(true);
    expect(outM0.component_ids).toEqual(m0.component_ids);
    expect(outM0.assembly_min).toBe(m0.assembly_min);
    expect(outM0.instructions).toEqual(m0.instructions);

    expect(outM1.media?.image_source).toBe("web_og");
    expect(outM1.media?.image_path).toBe(`/recipes/${m1.id}.webp`);
    expect(existsSync(join(outDir, `${m1.id}.webp`))).toBe(true);

    expect(outM2.media?.image_source).toBe("cookbook");
    expect(outM2.media?.image_path).toBe("/recipes/custom-dish.webp");

    expect(outM3.media?.image_source).toBe("blueprint");
    expect(outM3.media?.image_path).toBeUndefined();
    expect(outM3.media?.blueprint_vessel).toBe("plate");
  });

  it("validates egypt-cookbook-additions.json cookbook recipes, real 4:3 WebP photos, and combined weekly planning", () => {
    const publicRecipesDir = resolve(
      dirname(fileURLToPath(import.meta.url)),
      "../../ui-app/public/recipes",
    );
    const parsedAdditions = cookbookAdditions as unknown as RecipeBundle;
    const schemaRes = validateRecipeBundleSchema(parsedAdditions);
    expect(schemaRes.ok).toBe(true);

    const domainRes = auditRecipeBundleDomain(parsedAdditions, { check_weekly_plan: false });
    expect(domainRes.ok).toBe(true);
    if (!domainRes.ok) return;
    expect(domainRes.value.meal_count).toBe(4);
    expect(domainRes.value.locked_meal_ids).toEqual([]);
    expect(domainRes.value.non_compliant_dessert_ids).toEqual([]);
    expect(domainRes.value.missing_arabic_ids).toEqual([]);

    for (const meal of parsedAdditions.meals) {
      expect(meal.media?.image_source).toBe("cookbook");
      expect(meal.media?.image_path).toBe(`/recipes/${meal.id}.webp`);
      const photoFile = join(publicRecipesDir, `${meal.id}.webp`);
      expect(existsSync(photoFile)).toBe(true);
      const dim = readWebpDimensions(photoFile);
      expect(dim.width).toBeLessThanOrEqual(960);
      expect(dim.height).toBeLessThanOrEqual(720);
      expect(Math.abs(dim.width / dim.height - 4 / 3)).toBeLessThan(0.02);
    }

    const base = starterBundle as unknown as RecipeBundle;
    const mergeUniqueById = <T extends { readonly id: string }>(
      a: readonly T[],
      b: readonly T[],
    ): T[] => {
      const byId = new Map<string, T>();
      for (const item of [...a, ...b]) byId.set(item.id, item);
      return [...byId.values()];
    };
    const merged: RecipeBundle = {
      ...base,
      ingredients: mergeUniqueById(base.ingredients, parsedAdditions.ingredients),
      components: mergeUniqueById(base.components, parsedAdditions.components),
      meals: mergeUniqueById(base.meals, parsedAdditions.meals),
    };
    const mergedAudit = auditRecipeBundleDomain(merged, { check_weekly_plan: true });
    expect(mergedAudit.ok).toBe(true);
    if (!mergedAudit.ok) return;
    expect(mergedAudit.value.locked_meal_ids).toEqual([]);
    expect(mergedAudit.value.weekly_plan_ok).toBe(true);
  });

  it("falls back cleanly to blueprint (without dead image_path) when --out-dir rejects placeholder or undersized external images", async () => {
    const rejectDir = join(workDir, "reject-fallback");
    const outDir = join(rejectDir, "public-recipes");
    mkdirSync(rejectDir, { recursive: true });
    const bundlePath = join(rejectDir, "reject-bundle.json");

    const cloned = structuredClone(starterBundle) as unknown as RecipeBundle;
    const ytMeal = cloned.meals[0]!;
    const webMeal = cloned.meals[1]!;

    const testBundle: RecipeBundle = {
      ...cloned,
      meals: [
        {
          ...ytMeal,
          source_ref: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
          media: undefined,
        },
        {
          ...webMeal,
          source_ref: "https://kitchen.example/tiny-only",
          media: undefined,
        },
        ...cloned.meals.slice(2),
      ],
    };
    writeFileSync(bundlePath, JSON.stringify(testBundle, null, 2), "utf-8");

    const cliRes = await runBackfillImagesCli([bundlePath, "--write", "--out-dir", outDir], {
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        headers: { get: () => "image/jpeg" },
      }),
      resolveWebHtml: async () =>
        '<html><head><meta property="og:image" content="https://kitchen.example/tiny.jpg"></head></html>',
      fetchBytes: async (url) => ({
        bytes: placeholder120x90,
        content_type: "image/jpeg",
        url,
      }),
    });

    expect(cliRes.exitCode).toBe(0);
    const written = JSON.parse(readFileSync(bundlePath, "utf-8")) as RecipeBundle;
    const outYt = written.meals.find((m) => m.id === ytMeal.id)!;
    const outWeb = written.meals.find((m) => m.id === webMeal.id)!;

    expect(outYt.media?.image_source).toBe("blueprint");
    expect(outYt.media?.image_path).toBeUndefined();
    expect(existsSync(join(outDir, `${ytMeal.id}.webp`))).toBe(false);

    expect(outWeb.media?.image_source).toBe("blueprint");
    expect(outWeb.media?.image_path).toBeUndefined();
    expect(existsSync(join(outDir, `${webMeal.id}.webp`))).toBe(false);
  });
});
