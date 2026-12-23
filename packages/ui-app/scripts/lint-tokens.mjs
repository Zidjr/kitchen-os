import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(CURRENT_DIR, "..", "src");
const TOKENS_FILE = path.join(SRC_ROOT, "styles", "tokens.css");

const HEX_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const BOX_SHADOW_RE = /\bbox-shadow\s*:\s*(?!none\b)/i;
const GRADIENT_RE = /\b(?:linear|radial|conic)-gradient\s*\(/i;
const CSS_VAR_USE_RE = /var\(\s*(--[a-zA-Z0-9-]+)/g;

function walkCssFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkCssFiles(full, out);
    } else if (entry.name.endsWith(".css")) {
      out.push(full);
    }
  }
  return out;
}

const tokensCss = fs.readFileSync(TOKENS_FILE, "utf8");
const definedVars = new Set();
for (const match of tokensCss.matchAll(/^\s*(--[a-zA-Z0-9-]+)\s*:/gm)) {
  definedVars.add(match[1]);
}

const cssFiles = walkCssFiles(SRC_ROOT);
const issues = [];

for (const file of cssFiles) {
  if (file === TOKENS_FILE) continue;
  const rel = path.relative(SRC_ROOT, file);
  const raw = fs.readFileSync(file, "utf8");
  const lines = raw.split("\n");

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    const cleaned = line.replace(/\/\*.*?\*\//g, "");

    for (const m of cleaned.matchAll(HEX_RE)) {
      issues.push(`${rel}:${lineNo} raw hex '${m[0]}' — use tokens.css CSS variables`);
    }
    if (BOX_SHADOW_RE.test(cleaned)) {
      issues.push(
        `${rel}:${lineNo} box-shadow forbidden — Impossible Foods system is strictly flat`,
      );
    }
    if (GRADIENT_RE.test(cleaned)) {
      issues.push(`${rel}:${lineNo} gradient forbidden — use flat color surfaces`);
    }
    for (const m of cleaned.matchAll(CSS_VAR_USE_RE)) {
      if (!definedVars.has(m[1])) {
        issues.push(`${rel}:${lineNo} undefined CSS variable '${m[1]}'`);
      }
    }
  });
}

if (issues.length > 0) {
  console.error("Token lint failed:\n" + issues.map((i) => `  - ${i}`).join("\n"));
  process.exit(1);
}

console.log(`OK: Impossible Foods flat token lint passed across ${cssFiles.length} CSS file(s).`);
