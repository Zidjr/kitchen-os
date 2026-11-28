import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { EquipmentItem } from "food-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { compileTokensCss, loadAndCompileTokens } from "../../scripts/compile-tokens.mjs";
import { extractDefinedCssVars, lintUiSources } from "../../scripts/lint-tokens.mjs";
import { GearTile } from "./GearTile.js";
import { ProgressBar } from "./ProgressBar.js";

afterEach(() => {
  cleanup();
});

function makeHex(digits: string): string {
  return ["#", digits].join("");
}

describe("SLICE-07 Boundary, Fallback & Multi-Line Linter Edge Cases", () => {
  it("clamps ProgressBar across 0, negative, overflow, max <= 0, NaN, and Infinity", () => {
    const { rerender } = render(
      <ProgressBar label="Zero" value={0} max={130} valueText="0 / 130 g protein" />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");

    rerender(<ProgressBar label="Negative" value={-25} max={130} valueText="0 / 130 g protein" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");

    rerender(
      <ProgressBar label="Overflow" value={250} max={130} valueText="250 / 130 g protein" />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "130");

    rerender(
      <ProgressBar
        label="InvalidMax"
        value={50}
        max={0}
        valueText="0 / 1 g protein"
        thresholdPct={150}
      />,
    );
    const invalidMaxBar = screen.getByRole("progressbar");
    expect(invalidMaxBar).toHaveAttribute("aria-valuemax", "1");
    expect(invalidMaxBar).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByTestId("progress-threshold-marker")).toHaveStyle({
      insetInlineStart: "100%",
    });

    rerender(
      <ProgressBar label="NaN" value={Number.NaN} max={130} valueText="0 / 130 g protein" />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");

    rerender(
      <ProgressBar
        label="Infinity"
        value={Number.POSITIVE_INFINITY}
        max={130}
        valueText="0 / 130 g protein"
      />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("falls back safely in GearTile when optional EquipmentItem.name_ar is omitted", () => {
    const customGear: EquipmentItem = {
      id: "immersion_blender",
      name: "Immersion Blender",
      category: "PREP",
      capabilities: ["PUREE_SOFT"],
      heat_lanes: 0,
      est_price_egp: 850,
    };

    const { rerender } = render(
      <GearTile item={customGear} equipped={false} locale="ar" onToggle={vi.fn()} />,
    );

    const arButton = screen.getByTestId("gear-tile-immersion_blender");
    expect(arButton).toHaveTextContent("Immersion Blender");
    expect(screen.getAllByText("Immersion Blender")).toHaveLength(1);

    rerender(<GearTile item={customGear} equipped={true} locale="en" onToggle={vi.fn()} />);
    expect(screen.getAllByText("Immersion Blender")).toHaveLength(1);
  });

  it("rejects missing $type tokens and catches multi-line CSS, rgba/hsl/oklch, and compound TSX dimensions", () => {
    expect(() =>
      compileTokensCss({
        primitive: { color: { paper: { $value: makeHex("fffdf9") } } },
        semantic: {
          color: { surface: { canvas: { $type: "color", $value: "{primitive.color.paper}" } } },
        },
      }),
    ).toThrow(/Missing W3C 2025\.10 \$type/);

    const { css } = loadAndCompileTokens();
    const vars = extractDefinedCssVars(css);
    const issues = lintUiSources(
      [
        {
          path: "src/components/MultiLineFault.module.css",
          content: [
            ".wrapped {",
            "  transition:",
            "    color var(--duration-fast) var(--ease-tactile),",
            "    border-color 13px;",
            "  box-shadow:",
            `    0px 2px 6px ${makeHex("123456")};`,
            "  background-image:",
            "    rgba(10, 20, 30, 0.4),",
            "    hsl(20, 40%, 50%),",
            "    oklch(0.6 0.1 20);",
            "  outline-color:",
            "    var(--color-unknown-multiline);",
            "}",
          ].join("\n"),
        },
        {
          path: "src/components/CompoundTsxFault.tsx",
          content: `export function Fault() {\n  return <div style={{ margin: "13px 16px" }} />;\n}\n`,
        },
      ],
      vars,
    );

    expect(issues.some((i) => i.rule === "magic-dimension" && i.line === 4)).toBe(true);
    expect(issues.some((i) => i.rule === "raw-hex" && i.line === 6)).toBe(true);
    expect(issues.filter((i) => i.rule === "raw-color-fn")).toHaveLength(3);
    expect(issues.some((i) => i.rule === "unknown-var" && i.line === 12)).toBe(true);
    expect(
      issues.some((i) => i.file.endsWith("CompoundTsxFault.tsx") && i.rule === "magic-dimension"),
    ).toBe(true);
  });
});
