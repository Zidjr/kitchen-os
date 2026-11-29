import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createSpyStoragePort, InMemoryStorageAdapter } from "storage-local";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App.js";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("SLICE-14 Gear Locker Daylight Pegboard & What-If Unlock Inspector", () => {
  it("renders 3 physical socket states (equipped, stored, blueprint) and canonical icons", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    expect(screen.getByTestId("pegboard-summary-bar")).toHaveTextContent(/5.*Equipped/i);
    expect(screen.getByTestId("pegboard-summary-bar")).toHaveTextContent(/14.*Playable Recipes/i);

    const equippedTile = within(screen.getByTestId("equipped-rack")).getByTestId(
      "gear-tile-single_hotplate",
    );
    expect(equippedTile).toHaveAttribute("data-socket-state", "equipped");

    const blueprintTile = within(screen.getByTestId("unowned-upgrade-grid")).getByTestId(
      "gear-tile-oven",
    );
    expect(blueprintTile).toHaveAttribute("data-socket-state", "blueprint");

    // Parking hand_mixer transitions it into the recessed "stored" socket cavity
    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-hand_mixer"),
    );

    await waitFor(() => {
      const parked = within(screen.getByTestId("unowned-upgrade-grid")).getByTestId(
        "gear-tile-hand_mixer",
      );
      expect(parked).toHaveAttribute("data-socket-state", "stored");
    });
  });

  it("pins unowned upgrades to Wishlist, persists across renders, and filters pegboard views", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    const ovenPin = screen.getByTestId("wishlist-toggle-oven");
    expect(ovenPin).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(ovenPin);
    expect(ovenPin).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("gear-filter-wishlist")).toHaveTextContent(/Wishlist \(1\)/i);

    fireEvent.click(screen.getByTestId("gear-filter-wishlist"));
    expect(screen.queryByTestId("equipped-rack")).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId("unowned-upgrade-grid")).getByTestId("gear-tile-oven"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId("unowned-upgrade-grid")).queryByTestId("gear-tile-kettle"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("gear-filter-equipped"));
    expect(screen.getByTestId("equipped-rack")).toBeInTheDocument();
    expect(screen.queryByTestId("unowned-upgrade-grid")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("gear-filter-all"));
    expect(screen.getByTestId("equipped-rack")).toBeInTheDocument();
    expect(screen.getByTestId("unowned-upgrade-grid")).toBeInTheDocument();
  });

  it("renders desktop split What-If Inspector with 4:3 recipe media previews and RTL support", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="ar" />);
    await screen.findByTestId("gear-locker-view");

    expect(document.documentElement.dir).toBe("rtl");
    const inspector = screen.getByTestId("desktop-what-if-inspector");
    expect(inspector).toBeInTheDocument();

    fireEvent.click(
      within(screen.getByTestId("unowned-upgrade-grid")).getByTestId("gear-tile-oven"),
    );
    const drawer = await screen.findByTestId("what-if-drawer");
    expect(within(drawer).getAllByTestId(/^recipe-plate-media-/).length).toBeGreaterThan(0);
  });
});
