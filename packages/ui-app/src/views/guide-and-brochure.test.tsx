import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { InMemoryStorageAdapter } from "storage-local";
import { App } from "../App.js";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("Interactive Field Manual (Guide) & 4-Page Commercial Brochure", () => {
  it("opens Field Manual from the header Help (?) button and navigates to Commercial Brochure", async () => {
    const port = new InMemoryStorageAdapter();
    render(<App storagePort={port} initialView="today" initialLocale="en" />);

    const helpBtn = await screen.findByTestId("help-guide-button");
    fireEvent.click(helpBtn);

    expect(await screen.findByTestId("guide-view")).toBeTruthy();
    expect(screen.getByTestId("guide-zone-quickstart")).toBeTruthy();
    expect(screen.getByTestId("guide-zone-playbooks")).toBeTruthy();
    expect(screen.getByTestId("guide-zone-mental-models")).toBeTruthy();
    expect(screen.getByTestId("guide-zone-reference")).toBeTruthy();

    // Endowed Progress: Step 1 is pre-checked
    expect(screen.getByTestId("quickstart-step-ready").getAttribute("data-checked")).toBe("true");

    // Open Brochure from Guide header
    fireEvent.click(screen.getByTestId("guide-open-brochure"));
    expect(await screen.findByTestId("brochure-view")).toBeTruthy();
    expect(screen.getByTestId("brochure-sheet-1")).toBeTruthy();
    expect(screen.getByTestId("brochure-sheet-2")).toBeTruthy();
    expect(screen.getByTestId("brochure-sheet-3")).toBeTruthy();
    const sheet4 = screen.getByTestId("brochure-sheet-4");
    expect(sheet4).toBeTruthy();
    expect(sheet4.textContent).toContain("https://cook.abdullahzidan.me/?view=today");
    expect(sheet4.textContent).not.toContain("run.app");
    expect(sheet4.textContent).not.toContain("kitchen-os.app");
  });

  it("operates the APG Command Palette with Ctrl+K, typing, Escape, and Arabic RTL search", async () => {
    const port = new InMemoryStorageAdapter();
    render(<App storagePort={port} initialView="guide" initialLocale="ar" />);

    expect(await screen.findByTestId("guide-view")).toBeTruthy();
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.documentElement.lang).toBe("ar");

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const input = await screen.findByTestId("guide-palette-input");
    expect(input.getAttribute("role")).toBe("combobox");

    fireEvent.change(input, { target: { value: "اوفلاين" } });
    const list = screen.getByTestId("guide-palette-list");
    expect(list.children.length).toBeGreaterThan(0);

    fireEvent.keyDown(input, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByTestId("guide-command-palette")).toBeNull();
    });
  });

  it("keeps Guide & Brochure interactive sandboxes strictly isolated from real StoragePort data", async () => {
    const port = new InMemoryStorageAdapter();
    const saveProfileSpy = vi.spyOn(port, "saveProfile");
    const savePlanSpy = vi.spyOn(port, "saveWeeklyPlan");

    render(<App storagePort={port} initialView="guide" initialLocale="en" />);
    expect(await screen.findByTestId("guide-sandbox-gear")).toBeTruthy();

    // Toggle hand_mixer off inside sandbox -> tiramisu becomes LOCKED
    fireEvent.click(screen.getByTestId("sandbox-gear-toggle-hand_mixer"));
    expect(
      screen.getByTestId("sandbox-dish-meal_quraish_espresso_tiramisu").getAttribute("data-status"),
    ).toBe("LOCKED");

    // Check off dinner + toggle Low Energy inside Protein/Treat sandbox
    fireEvent.click(screen.getByTestId("sandbox-meal-dinner"));
    expect(screen.getByTestId("sandbox-treat-card").getAttribute("data-unlocked")).toBe("true");
    fireEvent.click(screen.getByTestId("sandbox-low-energy-toggle"));

    // Cross off an item in Budget sandbox
    fireEvent.click(screen.getByTestId("sandbox-shop-ing_chicken_breast_baneh"));

    // Confirm ZERO writes ever occurred to StoragePort
    expect(saveProfileSpy).not.toHaveBeenCalled();
    expect(savePlanSpy).not.toHaveBeenCalled();
  });
});
