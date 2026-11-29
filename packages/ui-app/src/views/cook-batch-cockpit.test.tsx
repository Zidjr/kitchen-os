import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createSpyStoragePort, InMemoryStorageAdapter } from "storage-local";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App.js";
import {
  computeClockwiseRingOffset,
  formatCountdownClock,
  TIMER_RING_CIRCUMFERENCE,
} from "../state/cookCockpitModel.js";

afterEach(() => {
  cleanup();
});

describe("SLICE-15 Wake-Locked Cook & Batch Mode Cockpit", () => {
  it("computes clockwise timer formatting and SVG radial offsets accurately", () => {
    expect(formatCountdownClock(0)).toBe("00:00");
    expect(formatCountdownClock(75)).toBe("01:15");
    expect(formatCountdownClock(720)).toBe("12:00");
    expect(computeClockwiseRingOffset(600, 600)).toBeCloseTo(0, 4);
    expect(computeClockwiseRingOffset(300, 600)).toBeCloseTo(TIMER_RING_CIRCUMFERENCE / 2, 4);
    expect(computeClockwiseRingOffset(0, 600)).toBeCloseTo(TIMER_RING_CIRCUMFERENCE, 4);
  });

  it("scales inline gram pills, spawns clockwise burner timer HUD, and toggles sensory doneness drawer", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="batch" initialLocale="en" />);
    await screen.findByTestId("cockpit-active-stage");

    // Inline scaled grams react to 2x multiplier
    const gramsBefore = screen.getByTestId("inline-grams-row").textContent ?? "";
    fireEvent.click(screen.getByTestId("servings-scale-2"));
    const gramsAfter = screen.getByTestId("inline-grams-row").textContent ?? "";
    expect(gramsAfter).not.toBe(gramsBefore);

    // Tap-to-start inline timer chip spawns Floating Burner Timer HUD
    const timerChip = within(screen.getByTestId("cockpit-active-stage")).getByTestId(
      /^inline-timer-chip-/,
    );
    fireEvent.click(timerChip);
    const hud = await screen.findByTestId("floating-burner-hud");
    expect(hud).toBeInTheDocument();
    expect(hud).toHaveTextContent(/\d{2}:\d{2}/);

    // Collapsible sensory doneness drawer opens & closes
    const sensoryBtn = screen.getByTestId("sensory-doneness-toggle");
    expect(sensoryBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(sensoryBtn);
    expect(sensoryBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("sensory-doneness-panel")).toHaveTextContent(/Visual:/i);

    // Tap-to-strike rail ingredient toggles aria-pressed
    const railItems = within(screen.getByTestId("cockpit-ingredient-rail")).getAllByTestId(
      /^rail-ingredient-/,
    );
    expect(railItems.length).toBeGreaterThan(0);
    expect(railItems[0]).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(railItems[0]!);
    expect(railItems[0]).toHaveAttribute("aria-pressed", "true");
  });

  it("switches between Guided Focus Mode and Mastered Pro Card Chef's Ticket in AR RTL", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="batch" initialLocale="ar" />);
    await screen.findByTestId("cockpit-active-stage");

    expect(document.documentElement.dir).toBe("rtl");
    expect(screen.getByTestId("heat-dial-pill")).toBeInTheDocument();
    expect(screen.getByTestId("cockpit-thumb-footer")).toBeInTheDocument();

    // Switch to Pro Card Chef's Ticket
    fireEvent.click(screen.getByTestId("cockpit-density-toggle"));
    expect(screen.getByTestId("pro-card-chefs-ticket")).toBeInTheDocument();
    expect(screen.queryByTestId("cockpit-active-stage")).not.toBeInTheDocument();

    // Switch back to Guided
    fireEvent.click(screen.getByTestId("cockpit-density-toggle"));
    expect(screen.getByTestId("cockpit-active-stage")).toBeInTheDocument();
  });
});
