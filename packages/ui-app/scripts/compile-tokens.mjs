import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const UI_APP_ROOT = path.resolve(CURRENT_DIR, "..");
export const DEFAULT_TOKENS_PATH = path.join(UI_APP_ROOT, "design", "tokens.json");
export const DEFAULT_RESOLVER_PATH = path.join(UI_APP_ROOT, "design", "kitchenos.resolver.json");
export const DEFAULT_TOKENS_CSS_PATH = path.join(UI_APP_ROOT, "src", "styles", "tokens.css");
export const DEFAULT_DESIGN_TOKENS_CSS_PATH = path.join(UI_APP_ROOT, "design", "tokens.css");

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

function collectTokens(node, prefix = [], map = new Map(), inheritedType = undefined) {
  if (!isPlainObject(node)) {
    throw new Error(`Expected object at token path '${prefix.join(".")}'`);
  }
  const currentType = typeof node.$type === "string" ? node.$type : inheritedType;
  if (isTokenLeaf(node)) {
    const tokenType = typeof node.$type === "string" ? node.$type : inheritedType;
    if (typeof tokenType !== "string" || tokenType.length === 0) {
      throw new Error(`Missing W3C 2025.10 $type at token '${prefix.join(".")}'`);
    }
    map.set(prefix.join("."), {
      path: prefix.join("."),
      type: tokenType,
      value: node.$value,
      extensions: isPlainObject(node.$extensions) ? node.$extensions : undefined,
    });
    return map;
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith("$")) {
      continue;
    }
    collectTokens(child, [...prefix, key], map, currentType);
  }
  return map;
}

function deepMerge(target, source) {
  const out = { ...target };
  for (const [key, value] of Object.entries(source)) {
    if (key.startsWith("$") && key !== "$type") {
      continue;
    }
    if (isPlainObject(value) && isPlainObject(out[key]) && !isTokenLeaf(value)) {
      out[key] = deepMerge(out[key], value);
    } else {
      out[key] = value;
    }
  }
  return out;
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

function formatDtcgColor(val) {
  if (typeof val === "string") {
    return val;
  }
  if (isPlainObject(val) && typeof val.colorSpace === "string" && Array.isArray(val.components)) {
    const alpha = typeof val.alpha === "number" ? val.alpha : 1;
    if (val.colorSpace === "srgb") {
      const [r, g, b] = val.components.map((c) => Math.round(Number(c) * 255));
      if (alpha < 1) {
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      return typeof val.hex === "string" ? val.hex : `rgb(${r}, ${g}, ${b})`;
    }
    if (val.colorSpace === "oklch") {
      const [l, c, h] = val.components;
      if (alpha < 1) {
        return `oklch(${l} ${c} ${h} / ${alpha})`;
      }
      return typeof val.hex === "string" ? val.hex : `oklch(${l} ${c} ${h})`;
    }
    if (typeof val.hex === "string") {
      return val.hex;
    }
  }
  throw new Error(`Unsupported DTCG color value: ${JSON.stringify(val)}`);
}

function formatDtcgDimension(val) {
  if (typeof val === "string") {
    return val;
  }
  if (isPlainObject(val) && typeof val.value === "number" && typeof val.unit === "string") {
    return `${val.value}${val.unit}`;
  }
  throw new Error(`Unsupported DTCG dimension/duration value: ${JSON.stringify(val)}`);
}

function formatShadowLayer(layer) {
  const ox = formatDtcgDimension(layer.offsetX ?? "0px");
  const oy = formatDtcgDimension(layer.offsetY ?? "0px");
  const blur = formatDtcgDimension(layer.blur ?? "0px");
  const spread = formatDtcgDimension(layer.spread ?? "0px");
  const color = formatDtcgColor(layer.color);
  return `${layer.inset ? "inset " : ""}${ox} ${oy} ${blur} ${spread} ${color}`;
}

function formatCssValue(tokenType, resolvedValue, extensions) {
  if (tokenType === "color") {
    return formatDtcgColor(resolvedValue);
  }
  if (tokenType === "dimension" || tokenType === "duration") {
    return formatDtcgDimension(resolvedValue);
  }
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
  if (tokenType === "border") {
    const width = formatDtcgDimension(resolvedValue.width);
    const style = String(resolvedValue.style ?? "solid");
    const color = formatDtcgColor(resolvedValue.color);
    return `${width} ${style} ${color}`;
  }
  if (tokenType === "shadow") {
    if (Array.isArray(resolvedValue)) {
      return resolvedValue.map(formatShadowLayer).join(", ");
    }
    if (isPlainObject(resolvedValue)) {
      return formatShadowLayer(resolvedValue);
    }
    return String(resolvedValue);
  }
  if (tokenType === "transition") {
    const customLinear = extensions?.["kitchenos.motion"]?.cssLinear;
    const duration = formatDtcgDimension(resolvedValue.duration);
    const timing =
      typeof customLinear === "string"
        ? customLinear
        : `cubic-bezier(${resolvedValue.timingFunction.join(", ")})`;
    return `${duration} ${timing}`;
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

function formatCssDeclarationLines(entries) {
  return entries.map(([name, val]) => {
    const singleLine = `  ${name}: ${val};`;
    return singleLine.length > 100 ? `  ${name}:\n    ${val};` : singleLine;
  });
}

function readJsonRef(resolverDir, refPath) {
  const fullPath = path.resolve(resolverDir, refPath);
  return JSON.parse(fs.readFileSync(fullPath, "utf8"));
}

/**
 * Resolve a W3C DTCG 2025.10 Resolver (`kitchenos.resolver.json`) for a given modifier context.
 */
export function resolveDtcgContext(
  resolverPath = DEFAULT_RESOLVER_PATH,
  { theme = "daylight", script = "latin" } = {},
) {
  const resolverDir = path.dirname(resolverPath);
  const resolver = JSON.parse(fs.readFileSync(resolverPath, "utf8"));
  let merged = {};

  for (const step of resolver.resolutionOrder ?? []) {
    const ref = step.$ref;
    if (ref === "#/sets/base") {
      for (const src of resolver.sets.base.sources) {
        merged = deepMerge(merged, readJsonRef(resolverDir, src.$ref));
      }
    } else if (ref === "#/modifiers/theme") {
      const ctx = resolver.modifiers.theme.contexts[theme];
      if (!ctx) {
        throw new Error(`Unknown resolver theme context '${theme}'`);
      }
      for (const src of ctx) {
        merged = deepMerge(merged, readJsonRef(resolverDir, src.$ref));
      }
    } else if (ref === "#/modifiers/script") {
      const ctx = resolver.modifiers.script.contexts[script];
      if (!ctx) {
        throw new Error(`Unknown resolver script context '${script}'`);
      }
      for (const src of ctx) {
        merged = deepMerge(merged, readJsonRef(resolverDir, src.$ref));
      }
    }
  }

  return merged;
}

function extractDtcgCssEntries(mergedDtcg) {
  const map = collectTokens(mergedDtcg);
  const entries = [];

  for (const [tokenPath, token] of map.entries()) {
    const resolved = resolveAliasValue(token.value, map, new Set([tokenPath]));
    if (token.type === "typography" && isPlainObject(resolved)) {
      const baseVar = toCssVarName(`dtcg.${tokenPath}`);
      entries.push([`${baseVar}-family`, formatCssValue("fontFamily", resolved.fontFamily)]);
      entries.push([`${baseVar}-size`, formatDtcgDimension(resolved.fontSize)]);
      entries.push([`${baseVar}-weight`, String(resolved.fontWeight)]);
      entries.push([`${baseVar}-leading`, String(resolved.lineHeight)]);
      entries.push([`${baseVar}-tracking`, formatDtcgDimension(resolved.letterSpacing)]);
      continue;
    }

    const cssName = toCssVarName(`dtcg.${tokenPath}`);
    const cssVal = formatCssValue(token.type, resolved, token.extensions);
    entries.push([cssName, cssVal]);

    if (token.type === "transition" && token.extensions?.["kitchenos.motion"]?.cssLinear) {
      entries.push([
        `${cssName}-ease`,
        token.extensions["kitchenos.motion"].cssLinear,
      ]);
    }
  }

  // Derived composite Warm Espresso photo scrim gradient (0% 0.85 -> 26% 0.72 -> 56% 0)
  const b0 = map.get("color.scrim.espressoBottom");
  const b26 = map.get("color.scrim.espressoBand");
  const b56 = map.get("color.scrim.espressoClear");
  if (b0 && b26 && b56) {
    entries.push([
      "--scrim-warm-espresso",
      `linear-gradient(to top, ${formatDtcgColor(b0.value)} 0%, ${formatDtcgColor(b26.value)} 26%, ${formatDtcgColor(b56.value)} 56%)`,
    ]);
  }

  entries.sort((a, b) => a[0].localeCompare(b[0]));
  return entries;
}

function buildEveningSemanticBridge(eveningDtcg) {
  const map = collectTokens(eveningDtcg);
  const c = (p) => formatDtcgColor(resolveAliasValue(map.get(p).value, map, new Set([p])));
  const has = (p) => map.has(p);
  const sageBg = has("color.accent.sageSurface") ? c("color.accent.sageSurface") : c("color.surface.inset");
  const berryBg = has("color.accent.berrySurface") ? c("color.accent.berrySurface") : c("color.accent.honeySurface");
  const primaryBg = has("color.accent.primarySurface") ? c("color.accent.primarySurface") : c("color.surface.inset");
  return [
    ["--color-surface-canvas", c("color.surface.canvas")],
    ["--color-surface-card", c("color.surface.card")],
    ["--color-surface-elevated", c("color.surface.card")],
    ["--color-surface-inset", c("color.surface.inset")],
    ["--color-surface-rack", c("color.surface.inset")],
    ["--color-surface-blueprint", c("color.surface.blueprint")],
    ["--color-surface-blueprint-grid", c("color.surface.blueprintGrid")],
    ["--color-text-primary", c("color.ink.primary")],
    ["--color-text-secondary", c("color.ink.secondary")],
    ["--color-text-muted", c("color.ink.secondary")],
    ["--color-text-on-accent", c("color.ink.onAccent")],
    ["--color-border-subtle", c("color.border.subtle")],
    ["--color-border-strong", c("color.border.strong")],
    ["--color-border-focus", c("color.border.focus")],
    ["--color-border-accent", c("color.accent.primary")],
    ["--color-accent-primary", c("color.accent.primary")],
    ["--color-accent-primary-hover", c("color.accent.primary")],
    ["--color-accent-primary-edge", c("color.accent.primaryEdge")],
    ["--color-accent-primary-edge-dark", c("color.accent.primaryEdgeDark")],
    ["--color-accent-terracotta", c("color.accent.primary")],
    ["--color-accent-terracotta-bg", primaryBg],
    ["--color-accent-sage", c("color.accent.sage")],
    ["--color-accent-sage-edge", c("color.accent.sageEdge")],
    ["--color-accent-sage-bg", sageBg],
    ["--color-accent-cobalt", "#8AB4E8"],
    ["--color-accent-cobalt-bg", "#192330"],
    ["--color-accent-amber", c("color.status.warn")],
    ["--color-accent-amber-bg", c("color.status.warnSurface")],
    ["--color-accent-honey", c("color.accent.honey")],
    ["--color-accent-honey-bg", c("color.accent.honeySurface")],
    ["--color-accent-berry", c("color.accent.berry")],
    ["--color-accent-berry-edge", c("color.accent.berryEdge")],
    ["--color-accent-dessert", c("color.accent.berry")],
    ["--color-accent-dessert-bg", berryBg],
    ["--dtcg-border-stoneware", `1px solid ${c("color.border.subtle")}`],
    ["--dtcg-border-dessert-frame", `2px solid ${c("color.accent.berryEdge")}`],
    ["--dtcg-shadow-stoneware-card", "0px 2px 0px 0px rgba(0, 0, 0, 0.48)"],
    ["--dtcg-shadow-recessed-socket", "inset 0px 2px 4px 0px rgba(0, 0, 0, 0.58)"],
    ["--shadow-card", "0px 2px 0px 0px rgba(0, 0, 0, 0.48)"],
    ["--shadow-raised", "0px 10px 24px -4px rgba(0, 0, 0, 0.62)"],
  ];
}

/**
 * Compile W3C DTCG 2025.10 tokens object into deterministic CSS custom properties.
 */
export function compileTokensCss(tokensJson, resolverPath = null) {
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
    const cssVal = formatCssValue(token.type, resolved, token.extensions);
    semanticEntries.push([cssName, cssVal]);
  }

  semanticEntries.push(["--slide-dir", "1"]);

  let extraBlocks = [];
  if (resolverPath && fs.existsSync(resolverPath)) {
    const daylightLatin = resolveDtcgContext(resolverPath, { theme: "daylight", script: "latin" });
    const eveningLatin = resolveDtcgContext(resolverPath, { theme: "evening", script: "latin" });
    const daylightArabic = resolveDtcgContext(resolverPath, { theme: "daylight", script: "arabic" });

    const rootDtcgEntries = extractDtcgCssEntries(daylightLatin);
    const rootMap = new Map(semanticEntries);
    for (const [k, v] of rootDtcgEntries) {
      rootMap.set(k, v);
    }
    semanticEntries.length = 0;
    semanticEntries.push(...rootMap.entries());

    const eveningDtcgEntries = extractDtcgCssEntries(eveningLatin);
    const eveningChanged = eveningDtcgEntries.filter(([k, v]) => rootMap.get(k) !== v);
    const eveningBridge = buildEveningSemanticBridge(eveningLatin);
    const eveningMerged = new Map([...eveningChanged, ...eveningBridge]);
    const eveningSorted = [...eveningMerged.entries()].sort((a, b) => a[0].localeCompare(b[0]));

    const arabicDtcgEntries = extractDtcgCssEntries(daylightArabic);
    const arabicChanged = arabicDtcgEntries.filter(([k, v]) => rootMap.get(k) !== v);
    arabicChanged.push(["--slide-dir", "-1"]);
    arabicChanged.sort((a, b) => a[0].localeCompare(b[0]));

    extraBlocks = [
      "",
      '[data-theme="evening"] {',
      ...formatCssDeclarationLines(eveningSorted),
      "}",
      "",
      'html[lang="ar"],',
      ':dir(rtl) {',
      ...formatCssDeclarationLines(arabicChanged),
      "}",
    ];
  }

  semanticEntries.sort((a, b) => a[0].localeCompare(b[0]));

  for (const prefix of REQUIRED_SEMANTIC_PREFIXES) {
    if (!semanticEntries.some(([name]) => name.startsWith(prefix))) {
      throw new Error(`Missing required semantic CSS variable namespace '${prefix}*'`);
    }
  }

  const lines = [
    "/* Auto-generated from packages/ui-app/design/tokens.json & design/kitchenos.resolver.json. */",
    "/* Do not edit directly; run `npm run tokens:build --workspace=ui-app` after updating tokens. */",
    ":root {",
    ...formatCssDeclarationLines(semanticEntries),
    "}",
    ...extraBlocks,
    "",
  ];
  return lines.join("\n");
}

export function loadAndCompileTokens(
  tokensPath = DEFAULT_TOKENS_PATH,
  resolverPath = DEFAULT_RESOLVER_PATH,
) {
  const raw = fs.readFileSync(tokensPath, "utf8");
  const parsed = JSON.parse(raw);
  return {
    tokensJson: parsed,
    css: compileTokensCss(parsed, resolverPath),
  };
}

function runCli() {
  const checkOnly = process.argv.includes("--check");
  const { css } = loadAndCompileTokens(DEFAULT_TOKENS_PATH, DEFAULT_RESOLVER_PATH);

  if (checkOnly) {
    if (!fs.existsSync(DEFAULT_TOKENS_CSS_PATH)) {
      console.error(`Missing compiled tokens file: ${DEFAULT_TOKENS_CSS_PATH}`);
      process.exit(1);
    }
    const existing = fs.readFileSync(DEFAULT_TOKENS_CSS_PATH, "utf8");
    if (existing !== css) {
      console.error(
        `Token CSS drift detected at ${DEFAULT_TOKENS_CSS_PATH}. Run 'npm run tokens:build --workspace=ui-app'.`,
      );
      process.exit(1);
    }
    console.log("OK: src/styles/tokens.css matches design/tokens.json + kitchenos.resolver.json.");
    return;
  }

  fs.mkdirSync(path.dirname(DEFAULT_TOKENS_CSS_PATH), { recursive: true });
  fs.writeFileSync(DEFAULT_TOKENS_CSS_PATH, css, "utf8");
  fs.writeFileSync(DEFAULT_DESIGN_TOKENS_CSS_PATH, css, "utf8");
  console.log(`Generated ${DEFAULT_TOKENS_CSS_PATH} and ${DEFAULT_DESIGN_TOKENS_CSS_PATH}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
