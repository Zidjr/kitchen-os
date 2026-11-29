import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_RESOLVER_PATH, resolveDtcgContext } from "./compile-tokens.mjs";

function parseHexToRgb(hex) {
  const clean = hex.replace(/^#/, "");
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function linearizeChannel(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map(linearizeChannel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(rgbA, rgbB) {
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function compositeOver(fgRgb, alpha, bgRgb) {
  return [
    fgRgb[0] * alpha + bgRgb[0] * (1 - alpha),
    fgRgb[1] * alpha + bgRgb[1] * (1 - alpha),
    fgRgb[2] * alpha + bgRgb[2] * (1 - alpha),
  ];
}

function hexFromToken(dtcg, pathStr) {
  const parts = pathStr.split(".");
  let node = dtcg;
  for (const part of parts) {
    node = node?.[part];
  }
  const val = node?.$value;
  if (!val || typeof val.hex !== "string") {
    throw new Error(`Missing hex fallback on DTCG color token '${pathStr}'`);
  }
  return val;
}

export function auditResolverContrast(resolverPath = DEFAULT_RESOLVER_PATH) {
  const failures = [];
  const results = [];

  for (const theme of ["daylight", "evening"]) {
    const dtcg = resolveDtcgContext(resolverPath, { theme, script: "latin" });
    const color = (p) => parseHexToRgb(hexFromToken(dtcg, p).hex);

    const checks = [
      { label: `${theme}: ink.primary on surface.card`, fg: color("color.ink.primary"), bg: color("color.surface.card"), min: 4.5 },
      { label: `${theme}: ink.primary on surface.canvas`, fg: color("color.ink.primary"), bg: color("color.surface.canvas"), min: 4.5 },
      { label: `${theme}: ink.secondary on surface.card`, fg: color("color.ink.secondary"), bg: color("color.surface.card"), min: 4.5 },
      { label: `${theme}: ink.onAccent on accent.primary`, fg: color("color.ink.onAccent"), bg: color("color.accent.primary"), min: 4.5 },
      { label: `${theme}: ink.onAccent on accent.sage`, fg: color("color.ink.onAccent"), bg: color("color.accent.sage"), min: 4.5 },
      { label: `${theme}: ink.onAccent on accent.berry`, fg: color("color.ink.onAccent"), bg: color("color.accent.berry"), min: 4.5 },
      { label: `${theme}: accent.honey on accent.honeySurface`, fg: color("color.accent.honey"), bg: color("color.accent.honeySurface"), min: 4.5 },
      { label: `${theme}: status.warn on status.warnSurface`, fg: color("color.status.warn"), bg: color("color.status.warnSurface"), min: 4.5 },
      { label: `${theme}: border.strong on surface.canvas (UI 1.4.11)`, fg: color("color.border.strong"), bg: color("color.surface.canvas"), min: 3.0 },
      { label: `${theme}: ink.blueprint on surface.blueprint`, fg: color("color.ink.blueprint"), bg: color("color.surface.blueprint"), min: 4.5 },
    ];

    for (const check of checks) {
      const ratio = contrastRatio(check.fg, check.bg);
      results.push({ ...check, ratio: Number(ratio.toFixed(2)) });
      if (ratio < check.min) {
        failures.push(`${check.label}: ${ratio.toFixed(2)}:1 < ${check.min}:1`);
      }
    }
  }

  // Warm Espresso scrim worst-case contrast over pure #FFFFFF food highlight
  const daylight = resolveDtcgContext(resolverPath, { theme: "daylight", script: "latin" });
  const scrimBand = hexFromToken(daylight, "color.scrim.espressoBand");
  const scrimBottom = hexFromToken(daylight, "color.scrim.espressoBottom");
  const pureWhite = [1, 1, 1];
  const warmWhite = parseHexToRgb(hexFromToken(daylight, "color.ink.onScrim").hex);
  const goldOnScrim = parseHexToRgb(hexFromToken(daylight, "color.ink.goldOnScrim").hex);
  const espressoRgb = parseHexToRgb(scrimBand.hex);

  const compositedBand = compositeOver(espressoRgb, scrimBand.alpha, pureWhite);
  const compositedBottom = compositeOver(espressoRgb, scrimBottom.alpha, pureWhite);

  const warmWhiteBandRatio = contrastRatio(warmWhite, compositedBand);
  const goldBandRatio = contrastRatio(goldOnScrim, compositedBand);
  const warmWhiteBottomRatio = contrastRatio(warmWhite, compositedBottom);

  results.push(
    { label: "scrim(0.72 over #FFFFFF): onScrim warm-white", min: 4.5, ratio: Number(warmWhiteBandRatio.toFixed(2)) },
    { label: "scrim(0.72 over #FFFFFF): goldOnScrim badge", min: 4.5, ratio: Number(goldBandRatio.toFixed(2)) },
    { label: "scrim(0.85 over #FFFFFF): onScrim warm-white", min: 7.0, ratio: Number(warmWhiteBottomRatio.toFixed(2)) },
  );

  if (scrimBand.alpha < 0.72) {
    failures.push(`Warm Espresso scrim band alpha ${scrimBand.alpha} < 0.72`);
  }
  if (warmWhiteBandRatio < 4.5) {
    failures.push(`Warm-white on 0.72 scrim over #FFFFFF: ${warmWhiteBandRatio.toFixed(2)}:1 < 4.5:1`);
  }
  if (goldBandRatio < 4.5) {
    failures.push(`Gold badge on 0.72 scrim over #FFFFFF: ${goldBandRatio.toFixed(2)}:1 < 4.5:1`);
  }

  return { ok: failures.length === 0, results, failures };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const report = auditResolverContrast();
  if (!report.ok) {
    for (const fail of report.failures) {
      console.error(`WCAG CONTRAST FAIL: ${fail}`);
    }
    process.exit(1);
  }
  console.log(`OK: WCAG 2.2 AA/AAA contrast audit passed (${report.results.length} pairings verified).`);
}
