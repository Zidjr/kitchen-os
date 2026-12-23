import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryKitchenStore } from "storage-local";
import { App } from "./App.js";

afterEach(() => {
  cleanup();
});

describe("Kitchen OS V2 end-to-end UI flow", () => {
  it("completes 30-second onboarding in Arabic RTL, switches to English, logs meals, stamps batch, shops, and builds a custom multi-ingredient recipe", async () => {
    const store = new MemoryKitchenStore();
    render(<App store={store} />);

    // 1. Starts on Arabic RTL Onboarding
    await waitFor(() => {
      expect(screen.getByTestId("onboarding-view")).toBeTruthy();
    });
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");

    // Step 1 -> Step 2 -> Step 3 -> Pick Budget Shred Pack
    fireEvent.click(screen.getByTestId("goal-opt-lean_bulk"));
    fireEvent.click(screen.getByTestId("onboarding-next-1"));
    fireEvent.click(screen.getByTestId("onboarding-next-2"));
    fireEvent.click(screen.getByTestId("pick-pack-pack_budget_shred"));

    // 2. Lands on Today view with forced game-style interactive tutorial active
    await waitFor(() => {
      expect(screen.getByTestId("today-view")).toBeTruthy();
      expect(screen.getByTestId("interactive-tutorial")).toBeTruthy();
    });
    expect(screen.getByTestId("tutorial-exit-btn")).toBeTruthy();

    // Advance info step -> exit tutorial via prominent corner button
    fireEvent.click(screen.getByTestId("tutorial-next-btn"));
    fireEvent.click(screen.getByTestId("tutorial-exit-btn"));
    await waitFor(() => {
      expect(screen.queryByTestId("interactive-tutorial")).toBeNull();
    });

    // Toggle Ate It + 5-min rescue
    fireEvent.click(screen.getByTestId("ate-btn-breakfast"));
    fireEvent.click(screen.getByTestId("five-min-rescue-btn"));

    // Toggle language to English LTR
    fireEvent.click(screen.getByTestId("lang-toggle"));
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");

    // 3. Navigate to Plan & stamp a batch meal across 3 days
    fireEvent.click(screen.getByTestId("nav-plan"));
    await waitFor(() => {
      expect(screen.getByTestId("plan-view")).toBeTruthy();
    });
    fireEvent.click(screen.getByTestId("batch-stamp-lunch"));

    // 4. Navigate to Shop, verify human egg units, test price-sheet import & Hide Prices, inspect Prep List
    fireEvent.click(screen.getByTestId("nav-shop"));
    await waitFor(() => {
      expect(screen.getByTestId("shop-view")).toBeTruthy();
    });
    expect(screen.getByTestId("shop-item-eggs").textContent).toMatch(/egg|carton/i);
    fireEvent.click(screen.getByTestId("open-price-import-btn"));
    fireEvent.change(screen.getByTestId("price-import-textarea"), {
      target: { value: "eggs,160\nchicken_breast,250" },
    });
    fireEvent.click(screen.getByTestId("price-import-apply-btn"));
    fireEvent.click(screen.getByTestId("modal-close-btn"));
    fireEvent.click(screen.getByTestId("price-mode-hidden"));
    fireEvent.click(screen.getByTestId("price-mode-supermarket"));
    fireEvent.click(screen.getByTestId("shop-tab-prep"));

    // 5. Navigate to Recipes & build a custom multi-ingredient recipe
    fireEvent.click(screen.getByTestId("nav-recipes"));
    await waitFor(() => {
      expect(screen.getByTestId("recipes-view")).toBeTruthy();
    });
    fireEvent.click(screen.getByTestId("open-recipe-builder-btn"));
    fireEvent.change(screen.getByTestId("builder-name-input"), {
      target: { value: "Gym Shawarma Bowl" },
    });
    fireEvent.click(screen.getByTestId("builder-add-ingredient"));
    fireEvent.click(screen.getByTestId("builder-save-btn"));

    await waitFor(() => {
      expect(screen.getByText("Gym Shawarma Bowl")).toBeTruthy();
    });
  });
});
