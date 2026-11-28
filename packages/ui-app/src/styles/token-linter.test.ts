import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { compileTokensCss, loadAndCompileTokens } from "../../scripts/compile-tokens.mjs";
import { extractDefinedCssVars, lintUiSources } from "../../scripts/lint-tokens.mjs";

const UI_APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function makeHex(digits: string): string {
  return ["#", digits].join("");
}

describe("W3C 2025.10 Design Token Compiler & Static Linter", () => {
  it("compiles design/tokens.json without drift against src/styles/tokens.css", () => {
    const { css } = loadAndCompileTokens();
    const committedCss = fs.readFileSync(path.join(UI_APP_ROOT, "src/styles/tokens.css"), "utf8");
    expect(css).toBe(committedCss);

    for (const prefix of [
      "--color-surface-",
      "--color-text-",
      "--color-accent-",
      "--space-",
      "--radius-",
      "--font-",
    ]) {
      expect(css).toContain(prefix);
    }
  });

  it("rejects unresolved or circular semantic token aliases", () => {
    expect(() =>
      compileTokensCss({
        primitive: { color: { base: { $type: "color", $value: makeHex("fffdf9") } } },
        semantic: { color: { missing: { $type: "color", $value: "{primitive.color.nope}" } } },
      }),
    ).toThrow(/Unresolved token alias/);

    expect(() =>
      compileTokensCss({
        primitive: {},
        semantic: {
          color: {
            a: { $type: "color", $value: "{semantic.color.b}" },
            b: { $type: "color", $value: "{semantic.color.a}" },
          },
        },
      }),
    ).toThrow(/Circular token alias/);
  });

  it("passes clean semantic token CSS Modules and neutral TSX components", () => {
    const { css } = loadAndCompileTokens();
    const vars = extractDefinedCssVars(css);
    const issues = lintUiSources(
      [
        {
          path: "src/components/Sample.module.css",
          content: `.panel {\n  background-color: var(--color-surface-card);\n  padding: var(--space-4);\n  border-radius: var(--radius-md);\n}\n`,
        },
        {
          path: "src/components/Sample.tsx",
          content: `export function Sample() {\n  return <button type="button">130 g protein · 85 EGP</button>;\n}\n`,
        },
      ],
      vars,
    );
    expect(issues).toEqual([]);
  });

  it("blocks raw hex colors, color functions, off-scale dimensions, unknown vars, prose adjectives, and anti-features", () => {
    const { css } = loadAndCompileTokens();
    const vars = extractDefinedCssVars(css);
    const issues = lintUiSources(
      [
        {
          path: "src/components/Broken.module.css",
          content: [
            ".broken {",
            `  color: ${makeHex("ff00aa")};`,
            "  background: rgb(20, 30, 40);",
            "  padding: 13px;",
            "  border-color: var(--color-does-not-exist);",
            "}",
          ].join("\n"),
        },
        {
          path: "src/components/Broken.tsx",
          content: `export function Broken() { return <div data-note="sleek modern vibrant health_score calorie_diary hp_loss leaderboard" />; }\n`,
        },
      ],
      vars,
    );

    const rules = new Set(issues.map((issue) => issue.rule));
    expect(rules.has("raw-hex")).toBe(true);
    expect(rules.has("raw-color-fn")).toBe(true);
    expect(rules.has("magic-dimension")).toBe(true);
    expect(rules.has("unknown-var")).toBe(true);
    expect(rules.has("prose-adjective")).toBe(true);
    expect(rules.has("anti-feature")).toBe(true);
  });

  it("reports zero static token violations across the actual ui-app src directory", () => {
    const { css } = loadAndCompileTokens();
    const vars = extractDefinedCssVars(css);
    const srcRoot = path.join(UI_APP_ROOT, "src");
    const files: { path: string; content: string }[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        const rel = path.relative(UI_APP_ROOT, full).replace(/\\/g, "/");
        if (
          rel === "src/styles/tokens.css" ||
          rel.endsWith(".test.ts") ||
          rel.endsWith(".test.tsx") ||
          rel.endsWith(".spec.ts")
        ) {
          continue;
        }
        if (rel.endsWith(".css") || rel.endsWith(".ts") || rel.endsWith(".tsx")) {
          files.push({ path: rel, content: fs.readFileSync(full, "utf8") });
        }
      }
    };
    walk(srcRoot);

    expect(files.length).toBeGreaterThan(0);
    expect(lintUiSources(files, vars)).toEqual([]);
  });
});
