import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const UI_APP_ROOT = path.resolve(CURRENT_DIR, "..");
export const DEFAULT_TOKENS_PATH = path.join(UI_APP_ROOT, "design", "tokens.json");
export const DEFAULT_TOKENS_CSS_PATH = path.join(UI_APP_ROOT, "src", "styles", "tokens.css");

const REQUIRED_SEMANTIC_PREFIXES = [
  "--color-surface-",
  "--color-text-",
  "--color-accent-",
  "--space-",
  "--radius-",
  "--font-",
];

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTokenLeaf(node) {
  return isPlainObject(node) && "$value" in node;
}

function collectTokens(node, prefix = [], map = new Map()) {
  if (!isPlainObject(node)) {
    throw new Error(`Expected object at token path '${prefix.join(".")}'`);
  }
  if (isTokenLeaf(node)) {
    const tokenType = node.$type;
    if (typeof tokenType !== "string" || tokenType.length === 0) {
      throw new Error(`Missing W3C 2025.10 $type at token '${prefix.join(".")}'`);
    }
    map.set(prefix.join("."), {
      path: prefix.join("."),
      type: tokenType,
      value: node.$value,
    });
    return map;
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$")) {
      continue;
    }
    collectTokens(child, [...prefix, key], map);
  }
  return map;
}

function resolveAliasValue(rawValue, tokenMap, stack = new Set()) {
  if (typeof rawValue === "string") {
    const match = /^\{([a-zA-Z0-9_.-]+)\}$/.exec(rawValue.trim());
    if (match) {
      const targetPath = match[1];
      if (stack.has(targetPath)) {
        throw new Error(`Circular token alias detected: ${[...stack, targetPath].join(" -> ")}`);
      }
      const target = tokenMap.get(targetPath);
      if (!target) {
        throw new Error(`Unresolved token alias '{${targetPath}}'`);
      }
      const nextStack = new Set(stack);
      nextStack.add(targetPath);
      return resolveAliasValue(target.value, tokenMap, nextStack);
    }
    return rawValue;
  }
  if (Array.isArray(rawValue)) {
    return rawValue.map((item) => resolveAliasValue(item, tokenMap, stack));
  }
  if (isPlainObject(rawValue)) {
    const resolved = {};
    for (const [k, v] of Object.entries(rawValue)) {
      resolved[k] = resolveAliasValue(v, tokenMap, stack);
    }
    return resolved;
  }
  return rawValue;
}

function formatCssValue(tokenType, resolvedValue) {
  if (tokenType === "fontFamily") {
    const list = Array.isArray(resolvedValue) ? resolvedValue : [String(resolvedValue)];
    return list
      .map((entry) => {
        const clean = String(entry).trim();
        if (
          /^[a-z-]+$/i.test(clean) &&
          ["sans-serif", "serif", "monospace", "ui-monospace"].includes(clean)
        ) {
          return clean;
        }
        return `"${clean.replace(/"/g, '\\"')}"`;
      })
      .join(", ");
  }
  if (tokenType === "cubicBezier") {
    if (!Array.isArray(resolvedValue) || resolvedValue.length !== 4) {
      throw new Error(`Invalid cubicBezier token value: ${JSON.stringify(resolvedValue)}`);
    }
    return `cubic-bezier(${resolvedValue.join(", ")})`;
  }
  if (tokenType === "shadow") {
    if (isPlainObject(resolvedValue)) {
      const { offsetX, offsetY, blur, spread, color } = resolvedValue;
      return `${offsetX ?? "0px"} ${offsetY ?? "0px"} ${blur ?? "0px"} ${spread ?? "0px"} ${color}`;
    }
    return String(resolvedValue);
  }
  if (typeof resolvedValue === "number") {
    return String(resolvedValue);
  }
  if (typeof resolvedValue === "string") {
    return resolvedValue;
  }
  throw new Error(
    `Unsupported W3C token value for '${tokenType}': ${JSON.stringify(resolvedValue)}`,
  );
}

function toCssVarName(semanticPath) {
  const withoutSemantic = semanticPath.replace(/^semantic\./, "");
  const kebab = withoutSemantic.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  return `--${kebab.replace(/\./g, "-")}`;
}

/**
 * Compile W3C DTCG 2025.10 tokens object into deterministic CSS custom properties.
 */
export function compileTokensCss(tokensJson) {
  if (
    !isPlainObject(tokensJson) ||
    !isPlainObject(tokensJson.primitive) ||
    !isPlainObject(tokensJson.semantic)
  ) {
    throw new Error("design/tokens.json must contain both 'primitive' and 'semantic' collections.");
  }

  const allTokens = collectTokens(tokensJson);
  const semanticEntries = [];

  for (const [tokenPath, token] of allTokens.entries()) {
    if (!tokenPath.startsWith("semantic.")) {
      continue;
    }
    const resolved = resolveAliasValue(token.value, allTokens, new Set([tokenPath]));
    const cssName = toCssVarName(tokenPath);
    const cssVal = formatCssValue(token.type, resolved);
    semanticEntries.push([cssName, cssVal]);
  }

  semanticEntries.sort((a, b) => a[0].localeCompare(b[0]));

  for (const prefix of REQUIRED_SEMANTIC_PREFIXES) {
    if (!semanticEntries.some(([name]) => name.startsWith(prefix))) {
      throw new Error(`Missing required semantic CSS variable namespace '${prefix}*'`);
    }
  }

  const lines = [
    "/* Auto-generated from packages/ui-app/design/tokens.json via scripts/compile-tokens.mjs. */",
    "/* Do not edit directly; run `pnpm --filter ui-app tokens:build` after updating tokens.json. */",
    ":root {",
    ...semanticEntries.map(([name, val]) => {
      const singleLine = `  ${name}: ${val};`;
      return singleLine.length > 100 ? `  ${name}:\n    ${val};` : singleLine;
    }),
    "}",
    "",
  ];
  return lines.join("\n");
}

export function loadAndCompileTokens(tokensPath = DEFAULT_TOKENS_PATH) {
  const raw = fs.readFileSync(tokensPath, "utf8");
  const parsed = JSON.parse(raw);
  return {
    tokensJson: parsed,
    css: compileTokensCss(parsed),
  };
}

function runCli() {
  const checkOnly = process.argv.includes("--check");
  const { css } = loadAndCompileTokens(DEFAULT_TOKENS_PATH);

  if (checkOnly) {
    if (!fs.existsSync(DEFAULT_TOKENS_CSS_PATH)) {
      console.error(`Missing compiled tokens file: ${DEFAULT_TOKENS_CSS_PATH}`);
      process.exit(1);
    }
    const existing = fs.readFileSync(DEFAULT_TOKENS_CSS_PATH, "utf8");
    if (existing !== css) {
      console.error(
        `Token CSS drift detected at ${DEFAULT_TOKENS_CSS_PATH}. Run 'pnpm --filter ui-app tokens:build'.`,
      );
      process.exit(1);
    }
    console.log("OK: src/styles/tokens.css matches design/tokens.json.");
    return;
  }

  fs.mkdirSync(path.dirname(DEFAULT_TOKENS_CSS_PATH), { recursive: true });
  fs.writeFileSync(DEFAULT_TOKENS_CSS_PATH, css, "utf8");
  console.log(`Generated ${DEFAULT_TOKENS_CSS_PATH}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
