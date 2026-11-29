import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  createDefaultWorkspaceSeed,
  createSpyStoragePort,
  InMemoryStorageAdapter,
} from "storage-local";
import type { RecipeBundle } from "food-core";
import starterBundleJson from "../../../ingest-tools/bundles/egypt-starter-bundle.json";
import lightTokensJson from "../../design/tokens/theme-light.tokens.json";
import darkTokensJson from "../../design/tokens/theme-evening-dark.tokens.json";
import { App } from "../App.js";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("Surgical Upgrade: Full Recipe Instructions, Clickable RecipeDetailDrawer, Dark Mode Tokens", () => {
  it("provides bilingual tool-explicit instructions for every component and meal in default seed and egypt-starter-bundle.json", () => {
    const seed = createDefaultWorkspaceSeed();
    expect(seed.components.length).toBeGreaterThanOrEqual(7);
    expect(seed.meals.length).toBeGreaterThanOrEqual(14);

    for (const component of seed.components) {
      expect(
        component.instructions?.length ?? 0,
        `seed component ${component.id}`,
      ).toBeGreaterThanOrEqual(2);
      for (const step of component.instructions ?? []) {
        expect(step.title_en.trim().length).toBeGreaterThan(2);
        expect(step.title_ar.trim().length).toBeGreaterThan(2);
        expect(step.text_en.trim().length).toBeGreaterThan(10);
        expect(step.text_ar.trim().length).toBeGreaterThan(10);
        expect(step.tool_used.trim().length).toBeGreaterThan(2);
      }
    }

    for (const meal of seed.meals) {
      expect(meal.instructions?.length ?? 0, `seed meal ${meal.id}`).toBeGreaterThanOrEqual(2);
      for (const step of meal.instructions ?? []) {
        expect(step.title_en.trim().length).toBeGreaterThan(2);
        expect(step.title_ar.trim().length).toBeGreaterThan(2);
        expect(step.text_en.trim().length).toBeGreaterThan(10);
        expect(step.text_ar.trim().length).toBeGreaterThan(10);
        expect(step.tool_used.trim().length).toBeGreaterThan(2);
      }
    }

    const bundle = starterBundleJson as unknown as RecipeBundle;
    expect(bundle.components.length).toBeGreaterThanOrEqual(8);
    expect(bundle.meals.length).toBeGreaterThanOrEqual(18);

    for (const component of bundle.components) {
      expect(
        component.instructions?.length ?? 0,
        `bundle component ${component.id}`,
      ).toBeGreaterThanOrEqual(2);
      for (const step of component.instructions ?? []) {
        expect(step.tool_used.trim().length).toBeGreaterThan(2);
        expect(step.text_en.trim().length).toBeGreaterThan(10);
        expect(step.text_ar.trim().length).toBeGreaterThan(10);
      }
    }

    for (const meal of bundle.meals) {
      expect(meal.instructions?.length ?? 0, `bundle meal ${meal.id}`).toBeGreaterThanOrEqual(2);
      for (const step of meal.instructions ?? []) {
        expect(step.tool_used.trim().length).toBeGreaterThan(2);
        expect(step.text_en.trim().length).toBeGreaterThan(10);
        expect(step.text_ar.trim().length).toBeGreaterThan(10);
      }
    }
  });

  it("opens full RecipeDetailDrawer from Today hero dish card with tools, scalable ingredients, step instructions, and live timer toggle", async () => {
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={port} initialView="today" initialLocale="en" />);

    await screen.findByTestId("today-command-view");

    const heroCard = screen.getByTestId("today-next-assembly-card");
    const openBtn = heroCard.querySelector<HTMLButtonElement>('[data-testid^="dish-card-open-title-"]');
    expect(openBtn).not.toBeNull();
    fireEvent.click(openBtn!);

    const drawer = await screen.findByTestId("today-recipe-detail-drawer");
    expect(within(drawer).getByTestId("recipe-tools-section")).toBeInTheDocument();
    expect(within(drawer).getByTestId("recipe-ingredients-section")).toBeInTheDocument();
    expect(within(drawer).getByTestId("today-detail-guided-list")).toBeInTheDocument();

    const beforeIngredients = within(drawer).getByTestId("recipe-ingredients-section").textContent ?? "";
    fireEvent.click(within(drawer).getByTestId("today-detail-scale-2x"));
    const afterIngredients = within(drawer).getByTestId("recipe-ingredients-section").textContent ?? "";
    expect(afterIngredients).not.toEqual(beforeIngredients);

    const timerBtn = drawer.querySelector<HTMLButtonElement>('[data-testid^="step-timer-btn-"]');
    if (timerBtn) {
      expect(timerBtn).toHaveAttribute("aria-pressed", "false");
      fireEvent.click(timerBtn);
      expect(timerBtn).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(timerBtn);
      expect(timerBtn).toHaveAttribute("aria-pressed", "false");
    }

    fireEvent.click(within(drawer).getByTestId("today-detail-close"));
    expect(screen.queryByTestId("today-recipe-detail-drawer")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("today-dessert-open-recipe"));
    const dessertDrawer = await screen.findByTestId("today-recipe-detail-drawer");
    expect(within(dessertDrawer).getByTestId("recipe-tools-section")).toBeInTheDocument();
  });

  it("opens full RecipeDetailDrawer when clicking any meal slot in Plan & Shop", async () => {
    const port = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={port} initialView="planner" initialLocale="en" />);

    await screen.findByTestId("weekly-planner-view");

    const inspectBtn = screen.getByTestId("inspect-slot-0-LUNCH");
    fireEvent.click(inspectBtn);

    const drawer = await screen.findByTestId("planner-recipe-detail-drawer");
    expect(within(drawer).getByTestId("recipe-tools-section")).toBeInTheDocument();
    expect(within(drawer).getByTestId("recipe-ingredients-section")).toBeInTheDocument();
    expect(within(drawer).getByTestId("planner-detail-guided-list")).toBeInTheDocument();
  });

  it("preserves Daylight stoneware tokens while upgrading Evening Stovetop dark tokens to distinct cast-iron charcoal", () => {
    expect(lightTokensJson.color.surface.canvas.$value.hex).not.toBe(
      darkTokensJson.color.surface.canvas.$value.hex,
    );
    expect(darkTokensJson.color.surface.canvas.$value.hex).not.toBe(
      darkTokensJson.color.surface.card.$value.hex,
    );
    expect(darkTokensJson.color.surface.card.$value.hex).not.toBe(
      darkTokensJson.color.surface.inset.$value.hex,
    );
    expect(darkTokensJson.color.ink.primary.$value.hex).not.toBe(
      darkTokensJson.color.ink.secondary.$value.hex,
    );
  });
});
