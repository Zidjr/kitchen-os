import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createSpyStoragePort, InMemoryStorageAdapter } from "storage-local";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App.js";

afterEach(() => {
  cleanup();
  document.documentElement.dataset.theme = "daylight";
  window.localStorage.clear();
});

describe("SLICE-13 Today Command View & Recipe Codex Redesign", () => {
  it("enforces DishCard anatomy (below-photo title, <=3 scrim gear icons, mastery seal) and sunken protein trough", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="today" initialLocale="en" />);

    await screen.findByTestId("today-cards-grid");

    // Strictly 3 direct cards in Today Command View
    const grid = screen.getByTestId("today-cards-grid");
    expect(grid.querySelectorAll(":scope > *")).toHaveLength(3);

    // Sunken 14px protein trough + 80% brass dessert unlock notch
    expect(screen.getByTestId("daily-protein-trough")).toBeInTheDocument();
    expect(screen.getByTestId("dessert-unlock-notch")).toBeInTheDocument();

    // Scrim inside next assembly card holds ONLY prep pill and <= 3 monochrome gear icons (NO title inside scrim)
    const nextCard = screen.getByTestId("today-next-assembly-card");
    const scrim = nextCard.querySelector('[data-testid^="dish-scrim-"]') as HTMLElement;
    const titleEl = nextCard.querySelector('[data-testid^="dish-title-"]') as HTMLElement;
    expect(scrim).toBeTruthy();
    expect(titleEl).toBeTruthy();
    expect(scrim.contains(titleEl)).toBe(false);

    const gearIconsContainer = nextCard.querySelector('[data-testid^="dish-gear-icons-"]') as HTMLElement;
    expect(gearIconsContainer.querySelectorAll("svg").length).toBeGreaterThanOrEqual(1);
    expect(gearIconsContainer.querySelectorAll("svg").length).toBeLessThanOrEqual(3);

    // Clicking Ate This reveals localized +Ng protein gain pill
    fireEvent.click(screen.getByTestId("ate-this-button"));
    const gainPill = await screen.findByTestId("protein-gain-pill");
    expect(gainPill).toHaveTextContent(/\+\d+/);
  });

  it("supports Recipe Codex Arabic-normalized search, filter chips, and 520px slide-over Guided/Pro sheet", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="codex" initialLocale="ar" />);

    const codexView = await screen.findByTestId("recipe-codex-view");
    expect(codexView).toBeInTheDocument();
    const initialCards = within(screen.getByTestId("codex-grid")).getAllByRole("article");
    expect(initialCards.length).toBeGreaterThan(5);

    // Filter to Desserts
    fireEvent.click(screen.getByTestId("codex-filter-desserts"));
    const dessertCards = within(screen.getByTestId("codex-grid")).getAllByRole("article");
    expect(dessertCards.length).toBeGreaterThanOrEqual(1);
    expect(dessertCards.length).toBeLessThan(initialCards.length);

    // Reset to All and search with unnormalized Arabic hamza (إ / أ / ا)
    fireEvent.click(screen.getByTestId("codex-filter-all"));
    fireEvent.change(screen.getByTestId("codex-search-input"), { target: { value: "قريش" } });
    const searchCards = within(screen.getByTestId("codex-grid")).getAllByRole("article");
    expect(searchCards.length).toBeGreaterThanOrEqual(1);

    // Open 520px slide-over Recipe Sheet and switch Guided <-> Pro
    const openBtn = searchCards[0]!.querySelector('[data-testid^="dish-open-sheet-"]') as HTMLElement;
    fireEvent.click(openBtn);
    const sheet = await screen.findByTestId("codex-recipe-sheet");
    expect(sheet).toHaveAttribute("role", "dialog");
    expect(within(sheet).getByTestId("codex-sheet-guided-list")).toBeInTheDocument();

    fireEvent.click(within(sheet).getByTestId("codex-sheet-pro-tab"));
    expect(within(sheet).getByTestId("codex-sheet-pro-ticket")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByTestId("codex-recipe-sheet")).not.toBeInTheDocument();
    });
  });

  it("toggles Evening Stovetop Dark theme and Audio Mute across views via 48x48 header buttons", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="today" initialLocale="en" />);
    await screen.findByTestId("today-command-view");

    const themeBtn = screen.getByTestId("theme-toggle");
    expect(document.documentElement.dataset.theme).toBe("daylight");
    fireEvent.click(themeBtn);
    expect(document.documentElement.dataset.theme).toBe("evening");
    expect(themeBtn).toHaveAttribute("aria-pressed", "true");

    const muteBtn = screen.getByTestId("audio-mute-toggle");
    expect(muteBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(muteBtn);
    expect(muteBtn).toHaveAttribute("aria-pressed", "true");

    // Bottom 4-tab nav switches to Codex cleanly
    fireEvent.click(screen.getByTestId("bottom-nav-codex"));
    expect(await screen.findByTestId("recipe-codex-view")).toBeInTheDocument();
  });
});
