import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createSpyStoragePort, DEFAULT_EQUIPMENT_CATALOG, InMemoryStorageAdapter } from "storage-local";
import { App } from "../App.js";
import {
  applyPanSpecsToCatalog,
  DEFAULT_PAN_SPECIFICATIONS,
  derivePanCapabilities,
  describePanCapabilityImpact,
  formatPanSpecSummary,
  PAN_SPECS_STORAGE_KEY,
  PRIMARY_PAN_EQUIPMENT_ID,
} from "../state/panSpecs.js";
import { ONBOARDING_DONE_KEY, SettingsProfileDrawer } from "./SettingsProfileDrawer.js";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("Pure panSpecs capability derivation & catalog mapping", () => {
  it("derives accurate capabilities for deep_lid, deep_open, and flat_open", () => {
    expect(derivePanCapabilities({ geometry: "deep_lid", material: "granite", diameterCm: 26 })).toEqual([
      "DEEP_PAN",
      "COVERED_SKILLET",
    ]);
    expect(derivePanCapabilities({ geometry: "deep_open", material: "stainless", diameterCm: 26 })).toEqual([
      "DEEP_PAN",
    ]);
    expect(derivePanCapabilities({ geometry: "flat_open", material: "cast_iron", diameterCm: 20 })).toEqual([]);
  });

  it("formats bilingual pan summaries and capability impacts cleanly", () => {
    const enSummary = formatPanSpecSummary(DEFAULT_PAN_SPECIFICATIONS, "en");
    const arSummary = formatPanSpecSummary(DEFAULT_PAN_SPECIFICATIONS, "ar");
    expect(enSummary).toContain("Deep with Lid");
    expect(enSummary).toContain("Granite");
    expect(arSummary).toContain("غويطة بغطاء");

    const flatImpactEn = describePanCapabilityImpact(
      { geometry: "flat_open", material: "nonstick", diameterCm: 20 },
      "en",
    );
    expect(flatImpactEn.tone).toBe("amber");
    expect(flatImpactEn.text).toMatch(/20 cm/i);

    const deepImpactAr = describePanCapabilityImpact(
      { geometry: "deep_lid", material: "granite", diameterCm: 30 },
      "ar",
    );
    expect(deepImpactAr.tone).toBe("sage");
    expect(deepImpactAr.text).toContain("طهي عميق");
  });

  it("maps DEFAULT_EQUIPMENT_CATALOG to generic Skillet & Pan with derived capabilities", () => {
    const updated = applyPanSpecsToCatalog(DEFAULT_EQUIPMENT_CATALOG, {
      geometry: "deep_open",
      material: "stainless",
      diameterCm: 30,
    });
    const pan = updated.find((item) => item.id === PRIMARY_PAN_EQUIPMENT_ID);
    expect(pan).toBeDefined();
    expect(pan?.name).toBe("Skillet & Pan");
    expect(pan?.name_ar).toBe("طاسة طهي");
    expect(pan?.capabilities).toEqual(["DEEP_PAN"]);
  });
});

describe("Today Linked Imagery, Generic Pan Specs UI & Centered Onboarding Modal", () => {
  it("renders linked dish thumbnails in Prep Base/Sauce shelf, ambient dessert media, and tilted fridge cards on Today", async () => {
    window.localStorage.setItem(ONBOARDING_DONE_KEY, "1");
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={port} initialLocale="en" />);

    expect(await screen.findByTestId("today-command-view")).toBeInTheDocument();

    const batchShelf = screen.getByTestId("today-batch-base-shelf");
    const batchThumbs = batchShelf.querySelectorAll<HTMLElement>('[data-testid^="today-batch-thumb-"]');
    expect(batchThumbs.length).toBeGreaterThan(0);
    const batchImgs = batchShelf.querySelectorAll<HTMLImageElement>('img[src^="/recipes/"]');
    expect(batchImgs.length).toBeGreaterThan(0);

    const dessertCard = screen.getByTestId("today-dessert-reward-card");
    const dessertAmbient = within(dessertCard).getByTestId("today-dessert-ambient-media");
    expect(dessertAmbient).toBeInTheDocument();
    expect(dessertAmbient.querySelector('img[src^="/recipes/"]')).not.toBeNull();

    const fridgeCard = screen.getByTestId("today-fridge-summary");
    const fridgeThumbs = fridgeCard.querySelectorAll<HTMLElement>('[data-testid^="today-fridge-thumb-"]');
    expect(fridgeThumbs.length).toBeGreaterThan(0);
    const fridgeImgs = fridgeCard.querySelectorAll<HTMLImageElement>('img[src^="/recipes/"]');
    expect(fridgeImgs.length).toBeGreaterThan(0);
  });

  it("displays generic Skillet & Pan in Gear Locker, customizes pan specs live, and persists across reload", async () => {
    window.localStorage.setItem(ONBOARDING_DONE_KEY, "1");
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    const { unmount } = render(<App storagePort={port} initialView="gear" initialLocale="en" />);

    expect(await screen.findByTestId("gear-locker-view")).toBeInTheDocument();

    const panTile = screen.getByTestId(`gear-tile-${PRIMARY_PAN_EQUIPMENT_ID}`);
    expect(panTile.textContent).toContain("Skillet & Pan");
    expect(panTile.textContent).not.toMatch(/Deep Granite Pan with Lid/i);

    const initialPlayable = screen.getByTestId("playable-meals-count").textContent ?? "";

    const toggleBtn = screen.getByTestId("pan-specs-toggle");
    fireEvent.click(toggleBtn);
    expect(await screen.findByTestId("pan-specs-controls")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("pan-geo-flat_open"));
    fireEvent.click(screen.getByTestId("pan-mat-cast_iron"));
    fireEvent.click(screen.getByTestId("pan-size-30"));

    await waitFor(() => {
      const nextPlayable = screen.getByTestId("playable-meals-count").textContent ?? "";
      expect(nextPlayable).not.toEqual(initialPlayable);
    });

    expect(screen.getByTestId("pan-specs-impact").textContent).toMatch(/Flat pans/i);
    expect(window.localStorage.getItem(PAN_SPECS_STORAGE_KEY)).toContain("flat_open");

    unmount();
    render(<App storagePort={port} initialView="gear" initialLocale="en" />);
    expect(await screen.findByTestId("gear-locker-view")).toBeInTheDocument();
    expect(screen.getByTestId("pan-specs-panel").textContent).toContain("Flat / Tawa / Crepe");
    expect(screen.getByTestId("pan-specs-panel").textContent).toContain("Cast Iron");
  });

  it("centers the first-visit onboarding modal regardless of locale (EN & AR)", async () => {
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    const { rerender } = render(
      <SettingsProfileDrawer
        open={true}
        isOnboarding={true}
        storagePort={port}
        locale="ar"
        onChangeLocale={() => undefined}
        onProfileSaved={() => undefined}
        onClose={() => undefined}
      />,
    );

    const backdrop = await screen.findByTestId("settings-drawer-backdrop");
    expect(backdrop).toHaveAttribute("data-modal-centered", "true");
    expect(screen.getByTestId("settings-profile-drawer")).toBeInTheDocument();

    rerender(
      <SettingsProfileDrawer
        open={true}
        isOnboarding={false}
        storagePort={port}
        locale="en"
        onChangeLocale={() => undefined}
        onProfileSaved={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(screen.getByTestId("settings-drawer-backdrop")).toHaveAttribute(
      "data-modal-centered",
      "false",
    );
  });
});
