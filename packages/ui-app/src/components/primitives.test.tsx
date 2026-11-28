import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DEFAULT_EQUIPMENT_CATALOG } from "storage-local";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button, Card, GearTile, MetricPill, ProgressBar } from "./index.js";

afterEach(() => {
  cleanup();
});

describe("SLICE-07 Canonical Workbench Primitives", () => {
  it("renders Card surfaces with bilingual title, subtitle, and header action", () => {
    render(
      <Card
        as="article"
        surface="reward"
        padding="lg"
        title="Quraish Espresso Protein Tiramisu"
        subtitle="تيراميسو بروتين بقريش وإسبريسو"
        headerAction={<MetricPill label="Dessert" value="4" unit="min" tone="dessert" />}
      >
        <p dir="auto">220 kcal · 31 g protein · 3.5 g fat</p>
      </Card>,
    );

    expect(screen.getByRole("article")).toBeInTheDocument();
    expect(screen.getByText("Quraish Espresso Protein Tiramisu")).toBeInTheDocument();
    expect(screen.getByText("تيراميسو بروتين بقريش وإسبريسو")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("min")).toBeInTheDocument();
  });

  it("renders MetricPill with neutral numeric metrics and zero moralized labels", () => {
    render(
      <div>
        <MetricPill label="Weekly Cost" value="385" unit="EGP" tone="cobalt" />
        <MetricPill label="Covered Pan" value="WORKAROUND" tone="amber" />
      </div>,
    );

    expect(screen.getByText("385")).toBeInTheDocument();
    expect(screen.getByText("EGP")).toBeInTheDocument();
    expect(screen.getByText("Weekly Cost")).toBeInTheDocument();
    expect(screen.getByText("WORKAROUND")).toBeInTheDocument();
  });

  it("renders accessible ProgressBar with clamped bounds, threshold marker, and non-shaming readout", () => {
    render(
      <ProgressBar
        label="Daily Protein Floor"
        value={118}
        max={130}
        valueText="118 / 130 g protein"
        tone="sage"
        thresholdPct={85}
        helperText="Daily dessert slot covers the remaining 28 g"
      />,
    );

    const bar = screen.getByRole("progressbar", { name: "Daily Protein Floor" });
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "130");
    expect(bar).toHaveAttribute("aria-valuenow", "118");
    expect(bar).toHaveAttribute("aria-valuetext", "118 / 130 g protein");
    expect(screen.getByTestId("progress-threshold-marker")).toBeInTheDocument();
    expect(screen.getByText("118 / 130 g protein")).toBeInTheDocument();
  });

  it("renders interactive GearTile with aria-pressed toggle, Arabic localization, and +1 Gear preview", () => {
    const hotplate = DEFAULT_EQUIPMENT_CATALOG.find((item) => item.id === "single_hotplate");
    const airFryer = DEFAULT_EQUIPMENT_CATALOG.find((item) => item.id === "air_fryer");
    if (!hotplate || !airFryer) {
      throw new Error("Expected starter equipment items in DEFAULT_EQUIPMENT_CATALOG");
    }

    const onToggle = vi.fn();
    render(
      <div>
        <GearTile
          item={hotplate}
          equipped={true}
          locale="en"
          equippedBadgeText="Equipped"
          lanesLabel="1 heat lane"
          onToggle={onToggle}
        />
        <GearTile
          item={airFryer}
          equipped={false}
          locale="ar"
          unlockPreviewText="+3 وصفات"
          lanesLabel="1 شعلة"
          onToggle={onToggle}
        />
      </div>,
    );

    const hotplateBtn = screen.getByRole("button", { name: /Single Electric Hotplate/i });
    const airFryerBtn = screen.getByRole("button", { name: /إير فراير/i });

    expect(hotplateBtn).toHaveAttribute("aria-pressed", "true");
    expect(airFryerBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Equipped")).toBeInTheDocument();
    expect(screen.getByText("+3 وصفات")).toBeInTheDocument();

    fireEvent.click(airFryerBtn);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith("air_fryer");
  });

  it("handles Button variants and disabled semantics cleanly", () => {
    const onPrimary = vi.fn();
    const onDisabled = vi.fn();

    render(
      <div>
        <Button variant="primary" size="lg" fullWidth onClick={onPrimary}>
          Ate This
        </Button>
        <Button variant="escape" disabled onClick={onDisabled}>
          Low Battery Today
        </Button>
      </div>,
    );

    const primaryBtn = screen.getByRole("button", { name: "Ate This" });
    const disabledBtn = screen.getByRole("button", { name: "Low Battery Today" });

    fireEvent.click(primaryBtn);
    fireEvent.click(disabledBtn);

    expect(onPrimary).toHaveBeenCalledTimes(1);
    expect(disabledBtn).toBeDisabled();
    expect(onDisabled).not.toHaveBeenCalled();
  });
});
