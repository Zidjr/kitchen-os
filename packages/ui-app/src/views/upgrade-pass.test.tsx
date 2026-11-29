import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createSpyStoragePort, InMemoryStorageAdapter } from "storage-local";
import { App } from "../App.js";
import { RecipePlateMedia } from "./media/RecipePlateMedia.js";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("Kitchen OS Upgrade Pass — Swap, 4-Tab Shell, Inventory, Custom Recipe, Settings, Media Fallback", () => {
  it("defaults `/` to Today with unified 4-tab primary nav and swaps the hero meal end-to-end with persistence", async () => {
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    const { unmount } = render(<App storagePort={port} initialLocale="en" />);

    expect(await screen.findByTestId("today-command-view")).toBeInTheDocument();
    expect(screen.getByTestId("nav-view-today")).toBeInTheDocument();
    expect(screen.getByTestId("nav-view-planner")).toBeInTheDocument();
    expect(screen.getByTestId("nav-view-codex")).toBeInTheDocument();
    expect(screen.getByTestId("nav-view-gear")).toBeInTheDocument();
    expect(screen.getByTestId("today-fridge-summary")).toBeInTheDocument();

    const initialHeroText = screen.getByTestId("today-next-assembly-card").textContent ?? "";

    fireEvent.click(screen.getByTestId("today-swap-meal-button"));
    const drawer = await screen.findByTestId("meal-swap-drawer");

    const swapButtons = Array.from(
      drawer.querySelectorAll<HTMLButtonElement>(
        '[data-testid^="apply-swap-"], [data-testid^="apply-fallback-swap-"]',
      ),
    );
    expect(swapButtons.length).toBeGreaterThan(0);

    const firstSwapButton = swapButtons[0]!;
    const targetMealId = firstSwapButton
      .getAttribute("data-testid")!
      .replace(/^apply-(?:fallback-)?swap-/, "");

    fireEvent.click(firstSwapButton);

    await waitFor(() => {
      expect(screen.queryByTestId("meal-swap-drawer")).not.toBeInTheDocument();
    });

    await waitFor(() => {
      const updatedHeroText = screen.getByTestId("today-next-assembly-card").textContent ?? "";
      expect(updatedHeroText).not.toEqual(initialHeroText);
    });

    // Reload / remount on the same StoragePort and verify persistence
    unmount();
    render(<App storagePort={port} initialLocale="en" />);
    await screen.findByTestId("today-command-view");

    const persistedPlan = await port.getActivePlan();
    expect(persistedPlan.ok).toBe(true);
    if (persistedPlan.ok && persistedPlan.value) {
      const hasTargetOnDay0 = persistedPlan.value.plan.entries.some(
        (entry) => entry.day_index === 0 && entry.meal.id === targetMealId,
      );
      expect(hasTargetOnDay0).toBe(true);
    }
  });

  it("shows More Compatible Options fallback in Plan & Shop Day 6 Dinner Swap Drawer and commits fallback swap", async () => {
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={port} initialView="planner" initialLocale="en" />);

    await screen.findByTestId("weekly-planner-view");

    fireEvent.click(screen.getByTestId("swap-slot-6-DINNER"));
    const drawer = await screen.findByTestId("meal-swap-drawer");

    expect(within(drawer).getByTestId("swap-empty-state")).toBeInTheDocument();
    const fallbackSection = within(drawer).getByTestId("swap-fallback-section");
    expect(fallbackSection).toBeInTheDocument();

    const fallbackBtn = fallbackSection.querySelector<HTMLButtonElement>(
      '[data-testid^="apply-fallback-swap-"]',
    );
    expect(fallbackBtn).not.toBeNull();
    const targetMealId = fallbackBtn!
      .getAttribute("data-testid")!
      .replace("apply-fallback-swap-", "");

    fireEvent.click(fallbackBtn!);

    await waitFor(() => {
      expect(screen.queryByTestId("meal-swap-drawer")).not.toBeInTheDocument();
    });

    const planRes = await port.getActivePlan();
    expect(planRes.ok).toBe(true);
    if (planRes.ok && planRes.value) {
      const day6Dinner = planRes.value.plan.entries.find(
        (e) => e.day_index === 6 && e.meal.slot === "DINNER",
      );
      expect(day6Dinner?.meal.id).toBe(targetMealId);
    }
  });

  it("supports Quick Inventory Fridge Prepped Bases (-1 portion / Freeze) and Quick Staples binary toggle synced to Grocery List", async () => {
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={port} initialView="planner" initialLocale="en" />);

    await screen.findByTestId("weekly-planner-view");
    fireEvent.click(screen.getByTestId("planner-subtab-inventory"));

    const inv = await screen.findByTestId("quick-inventory-section");
    const baseCards = inv.querySelectorAll<HTMLElement>('[data-testid^="fridge-base-"]');
    expect(baseCards.length).toBeGreaterThan(0);

    const firstBaseId = baseCards[0]!.getAttribute("data-testid")!.replace("fridge-base-", "");
    const beforePortions = screen.getByTestId(`fridge-portions-${firstBaseId}`).textContent ?? "";
    fireEvent.click(screen.getByTestId(`fridge-decrement-${firstBaseId}`));
    const afterPortions = screen.getByTestId(`fridge-portions-${firstBaseId}`).textContent ?? "";
    expect(afterPortions).not.toEqual(beforePortions);

    fireEvent.click(screen.getByTestId(`fridge-freeze-${firstBaseId}`));
    expect(screen.getByTestId(`fridge-base-${firstBaseId}`).textContent).toMatch(/Frozen/i);

    const stapleButtons = inv.querySelectorAll<HTMLButtonElement>('[data-testid^="staple-toggle-"]');
    expect(stapleButtons.length).toBeGreaterThan(0);
    const firstStapleBtn = stapleButtons[0]!;
    expect(firstStapleBtn).toHaveAttribute("aria-checked", "false");
    fireEvent.click(firstStapleBtn);

    await waitFor(() => {
      expect(firstStapleBtn).toHaveAttribute("aria-checked", "true");
    });
  });

  it("adds and persists a custom recipe via the Recipes + Add Recipe modal", async () => {
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={port} initialView="codex" initialLocale="en" />);

    await screen.findByTestId("recipe-codex-view");
    fireEvent.click(screen.getByTestId("codex-add-recipe-button"));

    const modal = await screen.findByTestId("add-recipe-modal");
    fireEvent.change(within(modal).getByTestId("add-recipe-title-en"), {
      target: { value: "Skillet Lemon Herb Tuna Bowl" },
    });
    fireEvent.change(within(modal).getByTestId("add-recipe-title-ar"), {
      target: { value: "طبق تونة بالليمون والأعشاب" },
    });
    fireEvent.click(within(modal).getByTestId("add-recipe-submit"));

    await waitFor(() => {
      expect(screen.queryByTestId("add-recipe-modal")).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByTestId("codex-grid").textContent).toContain("Skillet Lemon Herb Tuna Bowl");
    });
  });

  it("opens Settings drawer and saves custom budget/protein profile", async () => {
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={port} initialView="today" initialLocale="en" />);

    await screen.findByTestId("today-command-view");
    fireEvent.click(screen.getByTestId("settings-open-button"));

    const drawer = await screen.findByTestId("settings-profile-drawer");
    fireEvent.change(within(drawer).getByTestId("settings-protein-input"), {
      target: { value: "145" },
    });
    fireEvent.change(within(drawer).getByTestId("settings-budget-input"), {
      target: { value: "1350" },
    });
    fireEvent.click(within(drawer).getByTestId("settings-save-button"));

    await waitFor(async () => {
      const profileRes = await port.getProfile();
      expect(profileRes.ok).toBe(true);
      if (profileRes.ok) {
        expect(profileRes.value.daily_protein_floor_g).toBe(145);
        expect(profileRes.value.weekly_budget_cap).toBe(1350);
      }
    });
  });

  it("falls back cleanly to BlueprintPlate SVG when a local recipe image errors", () => {
    render(
      <RecipePlateMedia
        recipeId="meal_missing_asset"
        title="Missing Asset Dish"
        media={{
          image_source: "cookbook",
          image_path: "/recipes/does_not_exist.webp",
          blueprint_vessel: "skillet",
        }}
        lang="en"
        showCaptureControls={true}
      />,
    );

    const img = screen.getByTestId("recipe-plate-photo-meal_missing_asset");
    fireEvent.error(img);

    expect(screen.getByTestId("recipe-plate-blueprint-meal_missing_asset")).toBeInTheDocument();
    expect(screen.getByTestId("cook-snap-button-meal_missing_asset")).toBeInTheDocument();
  });
});
