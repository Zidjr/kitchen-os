import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-06/oracle.json" with { type: "json" };

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(join(__dirname, "../../.."));
const PKG_ROOT = resolve(join(__dirname, ".."));

const AUDIT_COOKBOOK_PY = join(PKG_ROOT, "scripts/audit_cookbook.py");
const PLUGIN_AUDIT_COOKBOOK_PY = join(
  REPO_ROOT,
  ".agents/plugins/kitchen-os-food/skills/food-source-ingest/scripts/audit_cookbook.py",
);
const FETCH_YT_PY = join(PKG_ROOT, "scripts/fetch_yt_transcript.py");
const PLUGIN_FETCH_YT_PY = join(
  REPO_ROOT,
  ".agents/plugins/kitchen-os-food/skills/food-source-ingest/scripts/fetch_yt_transcript.py",
);
const VALIDATE_CLI_MJS = join(PKG_ROOT, "bin/validate-bundle.mjs");
const STARTER_BUNDLE_PATH = join(PKG_ROOT, "bundles/egypt-starter-bundle.json");

function createTinyEpub(destPath: string): void {
  const py = `
import sys, zipfile
dest = sys.argv[1]
container = '''<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>'''
opf = '''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="2.0">
  <manifest>
    <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="ch1"/>
    <itemref idref="ch2"/>
  </spine>
</package>'''
ch1 = '<html><body><h1>Quraish Espresso Tiramisu</h1><p>Whipped quraish cream over espresso soaked rice cakes.</p></body></html>'
ch2 = '<html><body><h1>Pan Chicken Baneh</h1><p>160g chicken breast seared in covered skillet for 6 min.</p></body></html>'
with zipfile.ZipFile(dest, 'w') as zf:
    zf.writestr('mimetype', 'application/epub+zip')
    zf.writestr('META-INF/container.xml', container)
    zf.writestr('OEBPS/content.opf', opf)
    zf.writestr('OEBPS/ch1.xhtml', ch1)
    zf.writestr('OEBPS/ch2.xhtml', ch2)
`;
  execFileSync("python3", ["-c", py, destPath], { encoding: "utf-8" });
}

describe("SLICE-06: Offline & Local Cookbook / YouTube / Validator CLIs", () => {
  it("exposes --help on both canonical and plugin-wrapped Python CLIs and validate-bundle CLI", () => {
    for (const script of [AUDIT_COOKBOOK_PY, PLUGIN_AUDIT_COOKBOOK_PY]) {
      const out = execFileSync("python3", [script, "--help"], { encoding: "utf-8" });
      expect(out).toContain("toc");
      expect(out).toContain("search");
      expect(out).toContain("extract");
    }

    for (const script of [FETCH_YT_PY, PLUGIN_FETCH_YT_PY]) {
      const out = execFileSync("python3", [script, "--help"], { encoding: "utf-8" });
      expect(out).toContain("--vtt");
      expect(out).toContain("--transcript-file");
      expect(out).toContain("--format");
    }

    const nodeHelp = execFileSync("node", [VALIDATE_CLI_MJS, "--help"], { encoding: "utf-8" });
    expect(nodeHelp).toContain("--input");
    expect(nodeHelp).toContain("--check-weekly-plan");
  });

  it("audits The Anabolic Cookbook 2.0.pdf via PDF outline TOC without glyph distortion", () => {
    const check = oracle.cookbook_checks.anabolic_pdf;
    const pdfPath = join(REPO_ROOT, check.path);

    const tocOut = JSON.parse(
      execFileSync("python3", [AUDIT_COOKBOOK_PY, pdfPath, "toc", "--limit", "25"], {
        encoding: "utf-8",
      }),
    ) as { format: string; total_pages: number; toc_source: string; toc: unknown[] };

    expect(tocOut.format).toBe("pdf");
    expect(tocOut.total_pages).toBeGreaterThanOrEqual(check.min_total_pages);
    expect(tocOut.toc_source).toBe(check.toc_source);
    expect(tocOut.toc.length).toBeGreaterThan(0);

    const extOut = JSON.parse(
      execFileSync(
        "python3",
        [
          AUDIT_COOKBOOK_PY,
          pdfPath,
          "extract",
          "--pages",
          String(check.sample_recipe_page),
          "--max-chars",
          "3000",
        ],
        { encoding: "utf-8" },
      ),
    ) as {
      has_glyph_distortion: boolean;
      chunks: { page: number; text: string }[];
    };

    expect(extOut.has_glyph_distortion).toBe(check.expected_has_glyph_distortion);
    expect(extOut.chunks[0]!.text).toContain(check.expected_title_substr);
  });

  it("falls back to heuristic TOC scan and flags glyph distortion on FIT FOODIE.pdf", () => {
    const check = oracle.cookbook_checks.fit_foodie_pdf;
    const pdfPath = join(REPO_ROOT, check.path);

    const tocOut = JSON.parse(
      execFileSync("python3", [AUDIT_COOKBOOK_PY, pdfPath, "toc", "--limit", "25"], {
        encoding: "utf-8",
      }),
    ) as {
      format: string;
      total_pages: number;
      toc_source: string;
      toc: { title: string; page: number }[];
    };

    expect(tocOut.format).toBe("pdf");
    expect(tocOut.total_pages).toBe(check.total_pages);
    expect(tocOut.toc_source).toBe(check.toc_source);
    expect(tocOut.toc.length).toBeGreaterThan(0);

    const extOut = JSON.parse(
      execFileSync(
        "python3",
        [
          AUDIT_COOKBOOK_PY,
          pdfPath,
          "extract",
          "--pages",
          String(check.sample_recipe_page),
          "--max-chars",
          "3000",
        ],
        { encoding: "utf-8" },
      ),
    ) as {
      has_glyph_distortion: boolean;
      glyph_warning?: string;
      chunks: { page: number; text: string }[];
    };

    expect(extOut.has_glyph_distortion).toBe(check.expected_has_glyph_distortion);
    expect(extOut.glyph_warning).toBeTruthy();
    expect(extOut.chunks[0]!.text).toContain(check.expected_title_substr);
  });

  it("reads EPUB TOC, search, and clean extract via stdlib fallback and reports strict optional dep errors", () => {
    const dir = mkdtempSync(join(tmpdir(), "kitchen-os-epub-"));
    try {
      const epubPath = join(dir, "sample.epub");
      createTinyEpub(epubPath);

      const tocOut = JSON.parse(
        execFileSync("python3", [AUDIT_COOKBOOK_PY, epubPath, "toc"], { encoding: "utf-8" }),
      ) as { format: string; parser: string; sections: { id: string; href: string }[] };
      expect(tocOut.format).toBe("epub");
      expect(tocOut.sections.length).toBe(2);

      const searchOut = JSON.parse(
        execFileSync("python3", [AUDIT_COOKBOOK_PY, epubPath, "search", "--query", "tiramisu"], {
          encoding: "utf-8",
        }),
      ) as { hits: { id: string; matched: string[]; snippet: string }[] };
      expect(searchOut.hits.length).toBe(1);
      expect(searchOut.hits[0]!.id).toBe("ch1");

      const extOut = JSON.parse(
        execFileSync("python3", [AUDIT_COOKBOOK_PY, epubPath, "extract", "--sections", "ch2"], {
          encoding: "utf-8",
        }),
      ) as { chunks: { id: string; text: string }[] };
      expect(extOut.chunks[0]!.text).toContain("160g chicken breast");
      expect(extOut.chunks[0]!.text).not.toContain("<h1>");

      const strictProc = spawnSync(
        "python3",
        [AUDIT_COOKBOOK_PY, epubPath, "toc", "--require-optional-deps"],
        { encoding: "utf-8" },
      );
      if (tocOut.parser === "stdlib_zip") {
        expect(strictProc.status).toBe(1);
        expect(strictProc.stderr).toContain("ebooklib");
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("extracts and deduplicates offline .vtt and transcript files via fetch_yt_transcript.py", () => {
    const dir = mkdtempSync(join(tmpdir(), "kitchen-os-vtt-"));
    try {
      const vttPath = join(dir, "recipe.vtt");
      writeFileSync(
        vttPath,
        [
          "WEBVTT",
          "Kind: captions",
          "",
          "00:00:01.000 --> 00:00:04.500",
          "<c>Mix 125g quraish cheese</c>",
          "",
          "00:00:04.500 --> 00:00:07.000",
          "Mix 125g quraish cheese",
          "Add 85g Greek yogurt",
          "",
        ].join("\n"),
        "utf-8",
      );

      const vttJson = JSON.parse(
        execFileSync(
          "python3",
          [FETCH_YT_PY, "https://youtu.be/dQw4w9WgXcQ", "--vtt", vttPath, "--format", "json"],
          { encoding: "utf-8" },
        ),
      ) as {
        video_id: string;
        source: string;
        segments: { text: string; start: number; duration: number }[];
      };

      expect(vttJson.video_id).toBe("dQw4w9WgXcQ");
      expect(vttJson.source).toBe("vtt_file");
      expect(vttJson.segments).toHaveLength(2);
      expect(vttJson.segments[0]!.text).toBe("Mix 125g quraish cheese");
      expect(vttJson.segments[0]!.start).toBeCloseTo(1.0, 5);
      expect(vttJson.segments[0]!.duration).toBeCloseTo(3.5, 5);
      expect(vttJson.segments[1]!.text).toBe("Add 85g Greek yogurt");

      const txtPath = join(dir, "notes.txt");
      writeFileSync(txtPath, "Sear baneh cutlets 3 minutes per side covered with lid", "utf-8");
      const capped = execFileSync(
        "python3",
        [FETCH_YT_PY, "--transcript-file", txtPath, "--max-chars", "24"],
        { encoding: "utf-8" },
      ).trim();
      expect(capped.length).toBeLessThanOrEqual(24);
      expect(capped).toBe("Sear baneh cutlets 3 min");

      const badUrl = spawnSync("python3", [FETCH_YT_PY, "https://example.com/not-youtube"], {
        encoding: "utf-8",
      });
      expect(badUrl.status).toBe(1);
      expect(badUrl.stderr).toContain("ERROR:");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("validates bundles/egypt-starter-bundle.json and rejects invalid JSON via validate-bundle.mjs CLI", () => {
    const dir = mkdtempSync(join(tmpdir(), "kitchen-os-cli-"));
    try {
      const outPath = join(dir, "clean.json");
      const stdout = execFileSync(
        "node",
        [
          VALIDATE_CLI_MJS,
          "--input",
          STARTER_BUNDLE_PATH,
          "--check-weekly-plan",
          "--out",
          outPath,
          "--report",
          "json",
        ],
        { encoding: "utf-8" },
      );
      const report = JSON.parse(stdout) as {
        meal_count: number;
        locked_meal_ids: string[];
        weekly_plan_ok: boolean;
      };
      expect(report.meal_count).toBe(oracle.expected_starter_bundle.meal_count);
      expect(report.locked_meal_ids).toEqual([]);
      expect(report.weekly_plan_ok).toBe(true);
      expect(readFileSync(outPath, "utf-8").endsWith("\n")).toBe(true);

      const badPath = join(dir, "bad.json");
      writeFileSync(badPath, JSON.stringify({ bundle_version: "1.0", health_score: 99 }), "utf-8");
      const failProc = spawnSync("node", [VALIDATE_CLI_MJS, "--input", badPath], {
        encoding: "utf-8",
      });
      expect(failProc.status).toBe(1);
      expect(failProc.stderr).toContain("health_score");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
