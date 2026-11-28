import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_TOKENS_CSS_PATH,
  DEFAULT_TOKENS_PATH,
  loadAndCompileTokens,
} from "./compile-tokens.mjs";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const UI_APP_ROOT = path.resolve(CURRENT_DIR, "..");
const REPO_ROOT = path.resolve(UI_APP_ROOT, "..", "..");

const PROSE_ADJECTIVE_RE = /\b(sleek|modern|vibrant|stunning|seamless|elevate)\b/gi;
const ANTI_FEATURE_RE =
  /\b(health_score|health score|calorie_diary|calorie diary|hp_loss|punitive_hp|leaderboard|public_leaderboard|retailer_checkout|pantry_grams)\b/gi;
const HEX_COLOR_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const COLOR_FN_RE = /\b(?:rgb|rgba|hsl|hsla|oklch|oklab)\s*\(/gi;
const NONZERO_DIMENSION_RE = /(^|[^a-zA-Z0-9_-])(-?\d*\.?\d+)(px|rem|em)\b/g;
const CSS_VAR_USE_RE = /var\(\s*(--[a-zA-Z0-9-]+)/g;

export function extractDefinedCssVars(tokensCss) {
  const vars = new Set();
  const re = /^\s*(--[a-zA-Z0-9-]+)\s*:/gm;
  let match;
  while ((match = re.exec(tokensCss)) !== null) {
    vars.add(match[1]);
  }
  return vars;
}

function stripCssCommentsPreservingLines(content) {
  return content.replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, " "));
}

function scanProseAdjectives(filePath, lines, issues) {
  lines.forEach((lineText, idx) => {
    const lineNo = idx + 1;
    PROSE_ADJECTIVE_RE.lastIndex = 0;
    let match;
    while ((match = PROSE_ADJECTIVE_RE.exec(lineText)) !== null) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "prose-adjective",
        message: `Disallowed prose UI adjective '${match[1]}'. Describe objective tokens or geometry instead.`,
      });
    }
  });
}

function scanAntiFeatures(filePath, lines, issues) {
  lines.forEach((lineText, idx) => {
    const lineNo = idx + 1;
    ANTI_FEATURE_RE.lastIndex = 0;
    let match;
    while ((match = ANTI_FEATURE_RE.exec(lineText)) !== null) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "anti-feature",
        message: `Forbidden anti-feature token/copy '${match[1]}' detected.`,
      });
    }
  });
}

function scanSharedCopyRules(filePath, lines, issues) {
  scanProseAdjectives(filePath, lines, issues);
  scanAntiFeatures(filePath, lines, issues);
}

function scanCssValue(filePath, lineNo, declValue, definedVars, issues) {
  HEX_COLOR_RE.lastIndex = 0;
  let hexMatch;
  while ((hexMatch = HEX_COLOR_RE.exec(declValue)) !== null) {
    issues.push({
      file: filePath,
      line: lineNo,
      rule: "raw-hex",
      message: `Raw hex color '${hexMatch[0]}' forbidden outside tokens.json/tokens.css.`,
    });
  }

  COLOR_FN_RE.lastIndex = 0;
  let fnMatch;
  while ((fnMatch = COLOR_FN_RE.exec(declValue)) !== null) {
    issues.push({
      file: filePath,
      line: lineNo,
      rule: "raw-color-fn",
      message: `Raw functional color '${fnMatch[0]}' forbidden; reference a semantic CSS custom property.`,
    });
  }

  CSS_VAR_USE_RE.lastIndex = 0;
  let varMatch;
  while ((varMatch = CSS_VAR_USE_RE.exec(declValue)) !== null) {
    const varName = varMatch[1];
    if (!definedVars.has(varName)) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "unknown-var",
        message: `Undefined semantic CSS variable '${varName}' not emitted by design/tokens.json.`,
      });
    }
  }

  NONZERO_DIMENSION_RE.lastIndex = 0;
  let dimMatch;
  while ((dimMatch = NONZERO_DIMENSION_RE.exec(declValue)) !== null) {
    const num = Number.parseFloat(dimMatch[2]);
    const literal = `${dimMatch[2]}${dimMatch[3]}`;
    if (num !== 0) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "magic-dimension",
        message: `Magic dimension literal '${literal}' forbidden in component styles; use semantic tokens.`,
      });
    }
  }
}

function lintCssFile(filePath, content, definedVars, issues) {
  const rawLines = content.split(/\r?\n/);
  scanSharedCopyRules(filePath, rawLines, issues);

  const stripped = stripCssCommentsPreservingLines(content);
  const lines = stripped.split(/\r?\n/);
  let inAtMediaHeader = false;
  let inDeclaration = false;

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) {
      return;
    }

    if (trimmed.startsWith("@media")) {
      inAtMediaHeader = !trimmed.includes("{");
      inDeclaration = false;
      return;
    }
    if (inAtMediaHeader) {
      if (trimmed.includes("{")) {
        inAtMediaHeader = false;
      }
      return;
    }
    if (trimmed.startsWith("@") || trimmed === "}" || trimmed.endsWith("{")) {
      inDeclaration = false;
      return;
    }

    let declValue = "";
    if (!inDeclaration) {
      if (!/^(?:--|[a-z])[a-z0-9-]*\s*:/i.test(trimmed)) {
        return;
      }
      const colonIndex = trimmed.indexOf(":");
      declValue = trimmed.slice(colonIndex + 1);
      inDeclaration = !trimmed.includes(";") && !trimmed.includes("}");
    } else {
      declValue = trimmed;
      if (trimmed.includes(";") || trimmed.includes("}")) {
        inDeclaration = false;
      }
    }

    if (declValue.trim().length > 0) {
      scanCssValue(filePath, lineNo, declValue, definedVars, issues);
    }
  });
}

function lintTsxFile(filePath, content, issues) {
  const lines = content.split(/\r?\n/);
  scanSharedCopyRules(filePath, lines, issues);

  lines.forEach((lineText, idx) => {
    const lineNo = idx + 1;
    const trimmed = lineText.trim();
    if (trimmed.startsWith("import ")) {
      return;
    }

    HEX_COLOR_RE.lastIndex = 0;
    let hexMatch;
    while ((hexMatch = HEX_COLOR_RE.exec(lineText)) !== null) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "raw-hex",
        message: `Raw hex color '${hexMatch[0]}' forbidden inside TypeScript/TSX sources.`,
      });
    }

    COLOR_FN_RE.lastIndex = 0;
    let fnMatch;
    while ((fnMatch = COLOR_FN_RE.exec(lineText)) !== null) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "raw-color-fn",
        message: `Raw color function '${fnMatch[0]}' forbidden inside TypeScript/TSX sources.`,
      });
    }

    const stringLitRe = /(["'`])((?:\\.|(?!\1).)*)\1/g;
    let strMatch;
    while ((strMatch = stringLitRe.exec(lineText)) !== null) {
      const inner = strMatch[2];
      NONZERO_DIMENSION_RE.lastIndex = 0;
      let dimMatch;
      while ((dimMatch = NONZERO_DIMENSION_RE.exec(inner)) !== null) {
        const num = Number.parseFloat(dimMatch[2]);
        if (num !== 0) {
          issues.push({
            file: filePath,
            line: lineNo,
            rule: "magic-dimension",
            message: `Magic dimension literal '${dimMatch[2]}${dimMatch[3]}' forbidden in TSX code.`,
          });
        }
      }
    }
  });
}

export function lintUiSources(files, definedVars) {
  const issues = [];
  for (const file of files) {
    const norm = file.path.replace(/\\/g, "/");
    if (norm.endsWith(".css")) {
      lintCssFile(norm, file.content, definedVars, issues);
    } else if (norm.endsWith(".ts") || norm.endsWith(".tsx")) {
      lintTsxFile(norm, file.content, issues);
    } else if (norm.endsWith(".md")) {
      scanProseAdjectives(norm, file.content.split(/\r?\n/), issues);
    }
  }
  return issues;
}

function collectDiskFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) {
    return out;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectDiskFiles(full, predicate, out);
      continue;
    }
    const rel = path.relative(UI_APP_ROOT, full).replace(/\\/g, "/");
    if (predicate(rel)) {
      out.push({ path: rel, content: fs.readFileSync(full, "utf8") });
    }
  }
  return out;
}

function runCli() {
  const { css } = loadAndCompileTokens(DEFAULT_TOKENS_PATH);
  const existingCss = fs.existsSync(DEFAULT_TOKENS_CSS_PATH)
    ? fs.readFileSync(DEFAULT_TOKENS_CSS_PATH, "utf8")
    : "";

  const issues = [];
  if (existingCss !== css) {
    issues.push({
      file: "src/styles/tokens.css",
      line: 1,
      rule: "tokens-drift",
      message: "src/styles/tokens.css is out of sync with design/tokens.json. Run tokens:build.",
    });
  }

  const definedVars = extractDefinedCssVars(css);
  const sourceFiles = collectDiskFiles(
    path.join(UI_APP_ROOT, "src"),
    (rel) =>
      rel !== "src/styles/tokens.css" &&
      !rel.endsWith(".test.ts") &&
      !rel.endsWith(".test.tsx") &&
      !rel.endsWith(".spec.ts") &&
      (rel.endsWith(".css") || rel.endsWith(".ts") || rel.endsWith(".tsx")),
  );

  const designLayout = path.join(UI_APP_ROOT, "design", "LAYOUT_SPECS.md");
  if (fs.existsSync(designLayout)) {
    sourceFiles.push({
      path: "design/LAYOUT_SPECS.md",
      content: fs.readFileSync(designLayout, "utf8"),
    });
  }
  const specsRoot = path.join(REPO_ROOT, "specs");
  if (fs.existsSync(specsRoot)) {
    for (const entry of fs.readdirSync(specsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith("SLICE-")) {
        continue;
      }
      const specFile = path.join(specsRoot, entry.name, "SPEC.md");
      if (fs.existsSync(specFile)) {
        sourceFiles.push({
          path: `specs/${entry.name}/SPEC.md`,
          content: fs.readFileSync(specFile, "utf8"),
        });
      }
    }
  }

  issues.push(...lintUiSources(sourceFiles, definedVars));

  if (issues.length > 0) {
    for (const issue of issues) {
      console.error(`${issue.file}:${issue.line} [${issue.rule}] ${issue.message}`);
    }
    process.exit(1);
  }

  console.log(`OK: token lint passed cleanly across ${sourceFiles.length} file(s).`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
