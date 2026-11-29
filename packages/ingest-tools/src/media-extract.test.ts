import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { RecipeBundle } from "food-core";
import starterBundle from "../bundles/egypt-starter-bundle.json" with { type: "json" };
import {
  backfillBundleImages,
  extractCookbookImages,
  extractWebRecipeImage,
  probeYouTubeThumbnail,
  runBackfillImagesCli,
  selectBlueprintVessel,
  type ProbeFetch,
} from "./media-extract.js";
import { validateRecipeBundleSchema } from "./validator.js";

describe("SLICE-12 Recipe Media Extraction & Backfill", () => {
  it("validates optional RecipeMedia on components and meals while rejecting invalid values", () => {
    const base = structuredClone(starterBundle) as unknown as RecipeBundle;
    const withMedia: RecipeBundle = {
      ...base,
      components: base.components.map((c, idx) =>
        idx === 0
          ? {
              ...c,
              media: {
                image_source: "blueprint",
                blueprint_vessel: "skillet",
              },
            }
          : c,
      ),
      meals: base.meals.map((m, idx) =>
        idx === 0
          ? {
              ...m,
              media: {
                image_source: "youtube",
                image_path: "media/youtube/sample.webp",
                source_ref: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
                blueprint_vessel: "plate",
              },
            }
          : m,
      ),
    };
    expect(validateRecipeBundleSchema(withMedia).ok).toBe(true);

    const invalid = structuredClone(withMedia) as unknown as Record<string, unknown>;
    const meals = invalid.meals as Array<Record<string, unknown>>;
    meals[0] = {
      ...meals[0],
      media: {
        image_source: "invalid_source",
      },
    };
    const badRes = validateRecipeBundleSchema(invalid);
    expect(badRes.ok).toBe(false);
  });

  it("probes YouTube thumbnails from maxresdefault down to mqdefault and rejects non-image 200s", async () => {
    const visited: string[] = [];
    const mockFetch: ProbeFetch = async (url) => {
      visited.push(url);
      if (url.endsWith("maxresdefault.jpg")) {
        return { ok: false, status: 404, headers: { get: () => "text/html" } };
      }
      if (url.endsWith("sddefault.jpg")) {
        // Fake 200 HTML error page must be rejected!
        return { ok: true, status: 200, headers: { get: () => "text/html; charset=utf-8" } };
      }
      if (url.endsWith("hqdefault.jpg")) {
        return { ok: true, status: 200, headers: { get: () => "image/jpeg" } };
      }
      return { ok: false, status: 404, headers: { get: () => null } };
    };

    const hit = await probeYouTubeThumbnail("https://www.youtube.com/watch?v=abc123XYZ89", mockFetch);
    expect(hit).toEqual({
      video_id: "abc123XYZ89",
      url: "https://i.ytimg.com/vi/abc123XYZ89/hqdefault.jpg",
      tier: "hqdefault.jpg",
      content_type: "image/jpeg",
    });
    expect(visited).toEqual([
      "https://i.ytimg.com/vi/abc123XYZ89/maxresdefault.jpg",
      "https://i.ytimg.com/vi/abc123XYZ89/sddefault.jpg",
      "https://i.ytimg.com/vi/abc123XYZ89/hqdefault.jpg",
    ]);
  });

  it("extracts web recipe images preferring Schema.org JSON-LD Recipe.image over og:image", () => {
    const htmlWithBoth = `
      <html><head>
        <meta property="og:image" content="https://example.com/fallback-og.jpg" />
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@graph": [
              { "@type": "WebPage", "name": "Tahini Chicken" },
              {
                "@type": ["Recipe"],
                "name": "Tahini Chicken",
                "image": [{ "@type": "ImageObject", "url": "https://example.com/jsonld-hero.webp" }]
              }
            ]
          }
        </script>
      </head></html>
    `;
    expect(extractWebRecipeImage(htmlWithBoth)).toEqual({
      url: "https://example.com/jsonld-hero.webp",
      extraction_source: "json_ld",
    });

    const htmlOgOnly = `
      <html><head>
        <meta content="https://example.com/only-og.jpg" property="og:image" />
      </head></html>
    `;
    expect(extractWebRecipeImage(htmlOgOnly)).toEqual({
      url: "https://example.com/only-og.jpg",
      extraction_source: "og_image",
    });
  });

  it("extracts images from synthetic EPUB (container.xml -> OPF manifest) and PDF fixtures", () => {
    const tmp = mkdtempSync(join(tmpdir(), "kitchen-os-media-"));
    try {
      const epubPath = join(tmp, "sample.epub");
      const pdfPath = join(tmp, "sample.pdf");
      const epubOut = join(tmp, "epub-out");
      const pdfOut = join(tmp, "pdf-out");

      // Create valid minimal EPUB + PDF with embedded JPEG via python3 stdlib
      const pySetup = spawnSync(
        "python3",
        [
          "-c",
          `
import zipfile, pathlib, sys
epub_path, pdf_path = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
fake_jpg = b"\\xff\\xd8\\xff\\xe0\\x00\\x10JFIF\\x00\\x01\\x01\\x00\\x00\\x01\\x00\\x01\\x00\\x00\\xff\\xd9"
with zipfile.ZipFile(epub_path, "w") as zf:
    zf.writestr("META-INF/container.xml",
        '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    zf.writestr("OEBPS/content.opf",
        '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf"><manifest><item id="img1" href="images/dish1.jpg" media-type="image/jpeg"/></manifest></package>')
    zf.writestr("OEBPS/images/dish1.jpg", fake_jpg)
pdf_path.write_bytes(b"%PDF-1.4\\n1 0 obj\\n<< /Filter /DCTDecode >>\\nstream\\n" + fake_jpg + b"\\nendstream\\nendobj\\n%%EOF")
`,
          epubPath,
          pdfPath,
        ],
        { encoding: "utf-8" },
      );
      expect(pySetup.status).toBe(0);

      const epubRes = extractCookbookImages(epubPath, epubOut);
      expect(epubRes.ok).toBe(true);
      if (epubRes.ok) {
        expect(epubRes.value.format).toBe("epub");
        expect(epubRes.value.images.length).toBe(1);
        expect(existsSync(epubRes.value.images[0]!.path)).toBe(true);
      }

      const pdfRes = extractCookbookImages(pdfPath, pdfOut);
      expect(pdfRes.ok).toBe(true);
      if (pdfRes.ok) {
        expect(pdfRes.value.format).toBe("pdf");
        expect(pdfRes.value.images.length).toBe(1);
        expect(existsSync(pdfRes.value.images[0]!.path)).toBe(true);
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("backfills RecipeBundle media without mutating any macro, ingredient, or step fields", async () => {
    const base = structuredClone(starterBundle) as unknown as RecipeBundle;
    const withRefs: RecipeBundle = {
      ...base,
      meals: base.meals.map((meal, idx) =>
        idx === 0
          ? {
              ...meal,
              media: {
                image_source: "blueprint",
                source_ref: "https://youtu.be/testVid1234",
              },
            }
          : meal,
      ),
    };

    const mockFetch: ProbeFetch = async (url) => {
      if (url.endsWith("maxresdefault.jpg")) {
        return { ok: true, status: 200, headers: { get: () => "image/jpeg" } };
      }
      return { ok: false, status: 404, headers: { get: () => null } };
    };

    const backfill = await backfillBundleImages(withRefs, { fetchImpl: mockFetch });
    expect(backfill.ok).toBe(true);
    if (!backfill.ok) return;

    expect(backfill.value.resolved_sources).toBe(1);
    expect(backfill.value.bundle.meals[0]?.media?.image_source).toBe("youtube");
    expect(backfill.value.bundle.meals[0]?.media?.source_ref).toBe(
      "https://i.ytimg.com/vi/testVid1234/maxresdefault.jpg",
    );

    // Every ingredient, macro, component prep time, and meal assembly time is 100% preserved
    const stripMedia = <T extends { readonly media?: unknown }>(entry: T): Omit<T, "media"> => {
      const copy = { ...entry } as Record<string, unknown>;
      delete copy.media;
      return copy as Omit<T, "media">;
    };
    expect(backfill.value.bundle.ingredients).toEqual(base.ingredients);
    expect(backfill.value.bundle.components.map(stripMedia)).toEqual(
      base.components.map(stripMedia),
    );
    expect(backfill.value.bundle.meals.map(stripMedia)).toEqual(base.meals.map(stripMedia));

    // CLI --write round-trip preserves schema validity
    const tmp = mkdtempSync(join(tmpdir(), "kitchen-os-backfill-cli-"));
    try {
      const bundlePath = join(tmp, "bundle.json");
      writeFileSync(bundlePath, JSON.stringify(withRefs, null, 2), "utf-8");
      const cli = await runBackfillImagesCli([bundlePath, "--write"], { fetchImpl: mockFetch });
      expect(cli.exitCode).toBe(0);
      const written = JSON.parse(readFileSync(bundlePath, "utf-8")) as RecipeBundle;
      expect(validateRecipeBundleSchema(written).ok).toBe(true);
      expect(written.meals.every((m) => m.media !== undefined)).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("maps recipes deterministically to the 10 blueprint vessels", () => {
    expect(selectBlueprintVessel({ id: "m1", slot: "DESSERT" })).toBe("dessert_cup");
    expect(selectBlueprintVessel({ id: "c1", role: "SAUCE" })).toBe("jar");
    expect(selectBlueprintVessel({ id: "c2", required_caps: ["COVERED_SKILLET"] })).toBe("pan_lid");
    expect(selectBlueprintVessel({ id: "c3", required_caps: ["BOIL_SIMMER"] })).toBe("pot");
    expect(selectBlueprintVessel({ id: "c4", required_caps: ["SEAR_SAUTE"] })).toBe("skillet");
    expect(selectBlueprintVessel({ id: "c5", required_caps: ["WHIP_EMULSIFY"] })).toBe("mixer");
  });
});
