import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditResolverContrast } from "../../scripts/check-contrast.mjs";
import { loadAndCompileTokens } from "../../scripts/compile-tokens.mjs";
import { extractDefinedCssVars, lintUiSources } from "../../scripts/lint-tokens.mjs";
import { Button, Icon } from "../components/index.js";
import {
  formatNumber,
  formatTimer,
  getPaperGrainDataUri,
  normalizeArabicSearch,
  NumericStat,
  PAPER_GRAIN_MAX_OPACITY,
  PAPER_GRAIN_TILE_SIZE,
  TACTILE_CUE_MAX_DURATION_MS,
  useTactileAudio,
} from "./index.js";

function AudioHarness() {
  const audio = useTactileAudio();
  return (
    <div>
      <span data-testid="audio-muted">{String(audio.muted)}</span>
      <span data-testid="audio-unlocked">{String(audio.unlocked)}</span>
      <button type="button" onClick={() => audio.playCue("gearToggle")}>
        Play Gear
      </button>
      <button type="button" onClick={audio.toggleMute}>
        Toggle Mute
      </button>
    </div>
  );
}

describe("SLICE-11: W3C DTCG 2025.10 Token Pipeline, RTL Typography, 3D CTA & 10-Rule Lint Gate", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("compiles W3C DTCG 2025.10 resolver contexts (daylight/evening x latin/arabic) and passes WCAG 2.2 AA/AAA contrast", () => {
    const { css } = loadAndCompileTokens();
    expect(css).toContain('[data-theme="evening"]');
    expect(css).toContain('html[lang="ar"]');
    expect(css).toContain("--dtcg-motion-transition-stamp-unlock");
    expect(css).toContain("--dtcg-motion-transition-tactile-pop");
    expect(css).toContain("--dtcg-motion-transition-cozy-drawer");
    expect(css).toContain("--scrim-warm-espresso");

    const report = auditResolverContrast();
    expect(report.ok).toBe(true);
    expect(report.failures).toEqual([]);
    expect(report.results.length).toBeGreaterThanOrEqual(20);
  });

  it("formats Western tabular numerals via ar-EG-u-nu-latn inside dir=ltr isolated spans and normalizes Arabic search", () => {
    expect(formatNumber(42)).toBe("42");
    expect(formatNumber(75.5)).toBe("75.5");
    expect(formatTimer(270)).toBe("04:30");
    expect(normalizeArabicSearch("أَرز بِالدّجاج وَالشاورمة")).toBe("ارز بالدجاج والشاورمه");

    render(<NumericStat value={42} unit="g" kind="stat" data-testid="protein-stat" />);
    const stat = screen.getByTestId("protein-stat");
    expect(stat.getAttribute("dir")).toBe("ltr");
    expect(stat.textContent).toBe("42 g");
    expect(stat.className).toContain("stat-num");
  });

  it("renders 3-layer GPU-composited 3D pushable primary Button and <Icon rtl> contract", () => {
    const { container } = render(
      <div>
        <Button variant="primary" size="lg">
          Start 8-Min Assembly
        </Button>
        <Icon name="chevron-right" rtl="mirror" aria-label="Next step" />
        <Icon name="granite_pan" rtl="never" filled aria-label="Deep granite pan" />
      </div>,
    );

    const btn = screen.getByRole("button", { name: "Start 8-Min Assembly" });
    expect(btn.getAttribute("data-pushable")).toBe("3d");
    expect(btn.querySelectorAll("span").length).toBe(3);

    const mirrorIcon = container.querySelector('[data-icon="chevron-right"]');
    const panIcon = container.querySelector('[data-icon="granite_pan"]');
    expect(mirrorIcon?.getAttribute("data-rtl")).toBe("mirror");
    expect(panIcon?.getAttribute("data-rtl")).toBe("never");
  });

  it("caches a 200x200 <=2% SVG paper grain data URI and enforces gesture-unlocked <500ms Web Audio", () => {
    const uriA = getPaperGrainDataUri();
    const uriB = getPaperGrainDataUri();
    expect(uriA).toBe(uriB);
    expect(uriA).toContain("feTurbulence");
    expect(PAPER_GRAIN_TILE_SIZE).toBe(200);
    expect(PAPER_GRAIN_MAX_OPACITY).toBeLessThanOrEqual(0.02);

    for (const ms of Object.values(TACTILE_CUE_MAX_DURATION_MS)) {
      expect(ms).toBeLessThan(500);
    }

    const ctorSpy = vi.fn();
    class FakeAudioContext {
      state = "running";
      currentTime = 0;
      destination = {};
      constructor() {
        ctorSpy();
      }
      resume = vi.fn(async () => {});
      createOscillator = vi.fn(() => ({
        type: "triangle",
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }));
      createBiquadFilter = vi.fn(() => ({
        type: "lowpass",
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      }));
      createGain = vi.fn(() => ({
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      }));
    }

    Object.defineProperty(window, "AudioContext", {
      value: FakeAudioContext,
      configurable: true,
      writable: true,
    });

    render(<AudioHarness />);
    // Must NEVER construct AudioContext before user tap
    expect(ctorSpy).toHaveBeenCalledTimes(0);

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Play Gear" }));
    });
    expect(ctorSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("audio-unlocked").textContent).toBe("true");

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Toggle Mute" }));
    });
    expect(screen.getByTestId("audio-muted").textContent).toBe("true");
  });

  it("blocks cold SaaS chrome, physical horizontal CSS, Arabic tracking/italics, proportional numeric fonts, and layout-thrashing button transitions", () => {
    const { css } = loadAndCompileTokens();
    const vars = extractDefinedCssVars(css);
    const issues = lintUiSources(
      [
        {
          path: "src/components/BadSample.module.css",
          content: [
            ".card {",
            "  color: #3B82F6;",
            "  margin-left: var(--space-4);",
            "  text-align: left;",
            "}",
            ":lang(ar) .title {",
            "  letter-spacing: var(--font-tracking-wide);",
            "  font-style: italic;",
            "  text-transform: uppercase;",
            "  line-height: normal;",
            "}",
            ".stat-num {",
            "  font-family: Tajawal, sans-serif;",
            "}",
            ".button {",
            "  transition: box-shadow var(--duration-fast);",
            "}",
          ].join("\n"),
        },
        {
          path: "src/components/BadAudio.tsx",
          content: `export function Bad() { const c = new AudioContext(); return c ? "https://i.ytimg.com/vi/abc/maxresdefault.jpg" : ""; }`,
        },
      ],
      vars,
    );

    const rules = new Set(issues.map((i) => i.rule));
    expect(rules.has("cold-saas-chrome")).toBe(true);
    expect(rules.has("physical-horizontal-css")).toBe(true);
    expect(rules.has("arabic-typography")).toBe(true);
    expect(rules.has("proportional-numeric-font")).toBe(true);
    expect(rules.has("layout-thrashing-button")).toBe(true);
    expect(rules.has("fragile-pwa-lifecycle")).toBe(true);
  });
});
