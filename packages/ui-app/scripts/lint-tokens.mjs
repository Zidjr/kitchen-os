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
  /\b(health_score|health score|calorie_diary|calorie diary|hp_loss|punitive_hp|leaderboard|public_leaderboard|retailer_checkout|pantry_grams|autoPlay\b|autoplay\b)\b/gi;
const HEX_COLOR_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const COLD_SAAS_HEX_RE = /#(?:3b82f6|f8fafc|64748b|6366f1|000000|000)\b/gi;
const COLOR_FN_RE = /\b(?:rgb|rgba|hsl|hsla|oklch|oklab)\s*\(/gi;
const NONZERO_DIMENSION_RE = /(^|[^a-zA-Z0-9_-])(-?\d*\.?\d+)(px|rem|em)\b/g;
const CSS_VAR_USE_RE = /var\(\s*(--[a-zA-Z0-9-]+)/g;
const PHYSICAL_HORIZONTAL_PROP_RE =
  /^(margin-left|margin-right|padding-left|padding-right|left|right|border-left|border-right|border-left-width|border-right-width|border-left-color|border-right-color)$/i;
const BANNED_NUMERIC_FONT_RE = /\b(Tajawal|Readex Pro|Almarai|El Messiri)\b/i;
const LAYOUT_THRASH_TRANSITION_RE =
  /\b(box-shadow|border-bottom-width|height|margin-top)\b/i;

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

function scanCssValue(filePath, lineNo, propName, declValue, selectorCtx, definedVars, issues) {
  // Rule 1: Cold SaaS chrome colors + raw hex literals
  COLD_SAAS_HEX_RE.lastIndex = 0;
  let coldMatch;
  while ((coldMatch = COLD_SAAS_HEX_RE.exec(declValue)) !== null) {
    issues.push({
      file: filePath,
      line: lineNo,
      rule: "cold-saas-chrome",
      message: `Cold SaaS or pure-black hex '${coldMatch[0]}' is forbidden.`,
    });
  }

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

  // Rule 2: Physical horizontal CSS properties outside explicit [dir="ltr"] timer/playback blocks
  const lowerProp = propName.toLowerCase();
  const isLtrOverride = /\[dir=["']ltr["']\]/.test(selectorCtx);
  if (!isLtrOverride) {
    if (PHYSICAL_HORIZONTAL_PROP_RE.test(lowerProp)) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "physical-horizontal-css",
        message: `Physical horizontal property '${propName}' forbidden; use CSS logical properties.`,
      });
    }
    if (lowerProp === "text-align" && /^\s*(left|right)\b/i.test(declValue)) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "physical-horizontal-css",
        message: `Physical text-align '${declValue.trim()}' forbidden; use 'start' or 'end'.`,
      });
    }
  }

  // Rule 3: Arabic tracking, synthetic italics, uppercase, line-height: normal
  const isArabicSelector = /:lang\(ar\)|\[lang=["']ar["']\]|\[dir=["']rtl["']\]|:dir\(rtl\)/i.test(
    selectorCtx,
  );
  if (isArabicSelector) {
    if (lowerProp === "letter-spacing" && !/^\s*(0(?:px|em|rem)?|var\(--font-tracking-normal\)|var\(--dtcg-typography-[a-z-]+-tracking\))\s*;?\s*$/i.test(declValue)) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "arabic-typography",
        message: `Non-zero Arabic letter-spacing '${declValue.trim()}' breaks cursive joining.`,
      });
    }
    if (lowerProp === "font-style" && /italic|oblique/i.test(declValue)) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "arabic-typography",
        message: "Synthetic italics forbidden on Arabic text.",
      });
    }
    if (lowerProp === "text-transform" && /uppercase/i.test(declValue)) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "arabic-typography",
        message: "text-transform: uppercase forbidden on Arabic text.",
      });
    }
    if (lowerProp === "line-height" && /^\s*normal\s*;?\s*$/i.test(declValue)) {
      issues.push({
        file: filePath,
        line: lineNo,
        rule: "arabic-typography",
        message: "line-height: normal forbidden on Arabic text; set explicit 1.3-1.4 / 1.7-1.8 leading.",
      });
    }
  }

  // Rule 4: Proportional-only fonts on numeric readouts
  const isNumericSelector = /\.(stat-num|timer-display|price-egp)\b/i.test(selectorCtx);
  if (isNumericSelector && lowerProp === "font-family" && BANNED_NUMERIC_FONT_RE.test(declValue)) {
    issues.push({
      file: filePath,
      line: lineNo,
      rule: "proportional-numeric-font",
      message: `Proportional-only font '${declValue.trim()}' forbidden on numeric readout '${selectorCtx}'.`,
    });
  }

  // Rule 6: Layout-thrashing button transitions
  const isButtonSelector = /(\.button|\.pushable|\.cta|button)\b/i.test(selectorCtx);
  if (
    isButtonSelector &&
    (lowerProp === "transition" || lowerProp === "transition-property") &&
    LAYOUT_THRASH_TRANSITION_RE.test(declValue)
  ) {
    issues.push({
      file: filePath,
      line: lineNo,
      rule: "layout-thrashing-button",
      message: `Layout-thrashing button transition '${declValue.trim()}' forbidden; animate GPU transform: translateY() only.`,
    });
  }
}

function lintCssFile(filePath, content, definedVars, issues) {
  const rawLines = content.split(/\r?\n/);
  scanSharedCopyRules(filePath, rawLines, issues);

  const stripped = stripCssCommentsPreservingLines(content);
  const lines = stripped.split(/\r?\n/);
  let inAtMediaHeader = false;
  let inDeclaration = false;
  let currentProp = "";
  let selectorBuffer = "";
  const selectorStack = [];

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) {
      return;
    }

    if (trimmed.startsWith("@media") || trimmed.startsWith("@keyframes")) {
      inAtMediaHeader = !trimmed.includes("{");
      if (trimmed.includes("{")) {
        selectorStack.push(trimmed.slice(0, trimmed.indexOf("{")).trim());
      }
      inDeclaration = false;
      selectorBuffer = "";
      return;
    }
    if (inAtMediaHeader) {
      if (trimmed.includes("{")) {
        inAtMediaHeader = false;
        selectorStack.push("@media");
      }
      return;
    }
    if (trimmed === "}") {
      inDeclaration = false;
      currentProp = "";
      selectorStack.pop();
      selectorBuffer = "";
      return;
    }
    if (trimmed.endsWith("{")) {
      const sel = `${selectorBuffer} ${trimmed.slice(0, -1)}`.trim();
      selectorStack.push(sel);
      selectorBuffer = "";
      inDeclaration = false;
      currentProp = "";
      return;
    }
    if (trimmed.startsWith("@")) {
      inDeclaration = false;
      return;
    }

    let declValue = "";
    if (!inDeclaration) {
      if (!/^(?:--|[a-z])[a-z0-9-]*\s*:/i.test(trimmed)) {
        selectorBuffer = `${selectorBuffer} ${trimmed}`.trim();
        return;
      }
      const colonIndex = trimmed.indexOf(":");
      currentProp = trimmed.slice(0, colonIndex).trim();
      declValue = trimmed.slice(colonIndex + 1);
      inDeclaration = !trimmed.includes(";") && !trimmed.includes("}");
    } else {
      declValue = trimmed;
      if (trimmed.includes(";") || trimmed.includes("}")) {
        inDeclaration = false;
      }
    }

    if (declValue.trim().length > 0) {
      const selectorCtx = selectorStack.join(" ");
      scanCssValue(filePath, lineNo, currentProp, declValue, selectorCtx, definedVars, issues);
    }
  });
}

function lintTsxFile(filePath, content, issues) {
  const lines = content.split(/\r?\n/);
  scanSharedCopyRules(filePath, lines, issues);

  // Rule 9: Fragile PWA Media & Import Lifecycles
  const isAudioHook = filePath.endsWith("useTactileAudio.ts");
  if (!isAudioHook && /\bnew\s+(?:window\.)?(?:AudioContext|webkitAudioContext)\b/.test(content)) {
    issues.push({
      file: filePath,
      line: 1,
      rule: "fragile-pwa-lifecycle",
      message: "AudioContext must only be constructed inside the gesture-unlocked useTactileAudio hook.",
    });
  }
  if (/maxresdefault\.jpg/.test(content) && !/(sddefault|hqdefault|mqdefault)/.test(content)) {
    issues.push({
      file: filePath,
      line: 1,
      rule: "fragile-pwa-lifecycle",
      message: "Direct YouTube maxresdefault.jpg hotlink without sddefault/hqdefault/mqdefault fallback is forbidden.",
    });
  }

  lines.forEach((lineText, idx) => {
    const lineNo = idx + 1;
    const trimmed = lineText.trim();
    if (trimmed.startsWith("import ")) {
      return;
    }
    // Allow paperGrain.ts SVG feTurbulence template (no color literals anyway)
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

  console.log(`OK: 10-rule token lint passed cleanly across ${sourceFiles.length} file(s).`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
