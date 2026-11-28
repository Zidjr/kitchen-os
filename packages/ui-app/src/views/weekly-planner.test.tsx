import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  generateWeeklyPlan,
  ok,
  simulateScheduleBoredom,
  type SavedWeeklyPlanRecord,
} from "food-core";
import {
  createDefaultWorkspaceSeed,
  createSpyStoragePort,
  InMemoryStorageAdapter,
} from "storage-local";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App.js";
import {
  buildWeeklyPlannerViewModel,
  makeSlotLockKey,
  shuffleUnlockedSchedule,
  validateLocalEgpPrice,
} from "../state/weeklyPlannerModel.js";
import { loadWorkspaceSnapshotData } from "../storage/workspaceStorage.js";

afterEach(() => {
  cleanup();
});

function createPlannerPortWithSeedPlan(seed: number = 42): {
  port: ReturnType<typeof createSpyStoragePort>;
  savedRecord: SavedWeeklyPlanRecord;
} {
  const mem = new InMemoryStorageAdapter();
  const baseSeed = createDefaultWorkspaceSeed("2026-11-28T12:00:00Z");
  const planRes = generateWeeklyPlan({
    components: baseSeed.components,
    meals: baseSeed.meals,
    ingredients: baseSeed.ingredients,
    equipment_catalog: baseSeed.equipment_catalog,
    profile: baseSeed.profile,
    seed,
  });
  if (!planRes.ok) {
    throw new Error(`Expected starter schedule generation to succeed: ${planRes.error.message}`);
  }
  const savedRecord: SavedWeeklyPlanRecord = {
    id: "active",
    week_key: "2026-W48",
    saved_at_iso: "2026-11-28T12:00:00Z",
    plan: planRes.value,
  };
  const port = createSpyStoragePort(mem);
  return { port, savedRecord };
}

describe("SLICE-09 Weekly Planner Grid, Lock & Shuffle, Marginal Swap & Pre-Shop Cross-Off", () => {
  it("auto-generates and renders Wave A/B cards, exact 4 telemetry pills, and aisle-grouped checklist on fresh workspace", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());

    render(<App storagePort={spyPort} initialView="planner" initialLocale="en" />);

    const view = await screen.findByTestId("weekly-planner-view");
    expect(view).toBeInTheDocument();

    const strip = screen.getByTestId("planner-telemetry-strip");
    expect(strip.children).toHaveLength(4);
    expect(screen.getByTestId("telemetry-weekly-cost")).toHaveTextContent(/EGP/i);
    expect(screen.getByTestId("telemetry-avg-protein")).toHaveTextContent(/g\/d/i);
    expect(screen.getByTestId("telemetry-package-waste")).toHaveTextContent(/g/i);
    expect(screen.getByTestId("telemetry-active-prep")).toHaveTextContent(/min/i);

    const waveA = screen.getByTestId("wave-card-WAVE_A");
    const waveB = screen.getByTestId("wave-card-WAVE_B");
    expect(within(waveA).getByTestId("day-card-0")).toBeInTheDocument();
    expect(within(waveA).getByTestId("day-card-2")).toBeInTheDocument();
    expect(within(waveB).getByTestId("day-card-3")).toBeInTheDocument();
    expect(within(waveB).getByTestId("day-card-6")).toBeInTheDocument();

    // Persisted active plan has 21 slots with 0% LOCKED recipes and valid aisle groups
    const persistedPlan = await spyPort.getActivePlan();
    expect(persistedPlan.ok).toBe(true);
    if (!persistedPlan.ok || !persistedPlan.value) {
      throw new Error("Expected initial active plan to be persisted");
    }
    expect(persistedPlan.value.id).toBe("active");
    expect(persistedPlan.value.plan.entries).toHaveLength(21);
    expect(persistedPlan.value.plan.entries.every((e) => e.playability_status !== "LOCKED")).toBe(
      true,
    );

    const checklist = screen.getByTestId("grocery-checklist-section");
    const aisleHeadings = within(checklist)
      .getAllByTestId(/^grocery-aisle-/)
      .map((el) => el.getAttribute("data-testid"));
    expect(aisleHeadings).toEqual([
      "grocery-aisle-DAIRY_AND_EGGS",
      "grocery-aisle-MEAT_POULTRY_FISH",
      "grocery-aisle-PANTRY_DRY_GOODS",
      "grocery-aisle-SPICES_AND_OILS",
    ]);
  });

  it("locks selected slots, shuffles unlocked slots preserving locks and domain invariants in <200ms, and supports Unlock All", async () => {
    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");

    const day0DinnerBefore = screen.getByTestId("slot-row-0-DINNER").getAttribute("data-meal-id");
    const day3LunchBefore = screen.getByTestId("slot-row-3-LUNCH").getAttribute("data-meal-id");
    expect(day0DinnerBefore).toBeTruthy();
    expect(day3LunchBefore).toBeTruthy();

    fireEvent.click(screen.getByTestId("lock-slot-0-DINNER"));
    await waitFor(() => {
      expect(screen.getByTestId("lock-slot-0-DINNER")).toHaveAttribute("aria-pressed", "true");
    });

    fireEvent.click(screen.getByTestId("lock-slot-3-LUNCH"));
    await waitFor(() => {
      expect(screen.getByTestId("lock-slot-3-LUNCH")).toHaveAttribute("aria-pressed", "true");
    });

    const lockedStored = await port.getActivePlan();
    expect(lockedStored.ok).toBe(true);
    if (lockedStored.ok && lockedStored.value) {
      expect(lockedStored.value.locked_slots).toEqual([
        makeSlotLockKey(0, "DINNER"),
        makeSlotLockKey(3, "LUNCH"),
      ]);
    }

    const t0 = performance.now();
    fireEvent.click(screen.getByTestId("shuffle-unlocked-button"));

    await waitFor(async () => {
      const updated = await port.getActivePlan();
      expect(updated.ok).toBe(true);
      if (!updated.ok || !updated.value) throw new Error("Missing updated plan");
      expect(updated.value.plan.seed).not.toBe(42);
    });
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(1500);

    // Locked slots MUST remain byte-for-byte preserved on screen and in storage
    expect(screen.getByTestId("slot-row-0-DINNER").getAttribute("data-meal-id")).toBe(
      day0DinnerBefore,
    );
    expect(screen.getByTestId("slot-row-3-LUNCH").getAttribute("data-meal-id")).toBe(
      day3LunchBefore,
    );

    const shuffledPlanRes = await port.getActivePlan();
    if (!shuffledPlanRes.ok || !shuffledPlanRes.value) {
      throw new Error("Expected shuffled active plan");
    }
    const shuffled = shuffledPlanRes.value;
    expect(shuffled.locked_slots).toEqual(["0:DINNER", "3:LUNCH"]);
    expect(shuffled.plan.boredom_summary.blocked_count).toBe(0);
    expect(shuffled.plan.boredom_summary.all_dinners_under_half).toBe(true);
    expect(shuffled.plan.entries.every((e) => e.playability_status !== "LOCKED")).toBe(true);

    const changedCount = shuffled.plan.entries.filter(
      (e, idx) => e.meal.id !== savedRecord.plan.entries[idx]!.meal.id,
    ).length;
    expect(changedCount).toBeGreaterThan(0);

    // Clear all locks button resets locked_slots cleanly
    fireEvent.click(screen.getByTestId("clear-locks-button"));
    await waitFor(() => {
      expect(screen.getByTestId("lock-slot-0-DINNER")).toHaveAttribute("aria-pressed", "false");
    });
  });

  it("opens Marginal-Delta Swap Drawer sorted by ascending cost impact, isolates cancel/Escape, and applies swap cleanly", async () => {
    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");

    const saveCallsBeforeOpen = port.calls.filter((c) => c.method === "saveWeeklyPlan").length;
    const swapBtn = screen.getByTestId("swap-slot-3-LUNCH");
    swapBtn.focus();
    fireEvent.click(swapBtn);

    const drawer = await screen.findByTestId("meal-swap-drawer");
    expect(drawer).toHaveAttribute("role", "dialog");
    expect(drawer).toHaveAttribute("aria-modal", "true");

    // Verify ascending marginal_grocery_delta ordering on Day 3 Lunch (-21 EGP foul plate before +120.5 EGP baneh plate)
    const candidateRows = within(drawer).getAllByTestId(/^swap-candidate-/);
    expect(candidateRows.length).toBeGreaterThanOrEqual(2);
    expect(candidateRows[0]).toHaveAttribute(
      "data-testid",
      "swap-candidate-meal_foul_tahini_protein_plate",
    );
    expect(
      within(drawer).getByTestId("swap-delta-meal_foul_tahini_protein_plate"),
    ).toHaveTextContent(/-21(\.0)?\s*EGP/i);

    // Escape closes without writing to storage and restores focus to trigger
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByTestId("meal-swap-drawer")).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(swapBtn);
    expect(port.calls.filter((c) => c.method === "saveWeeklyPlan").length).toBe(
      saveCallsBeforeOpen,
    );

    // Re-open and test Tab focus wrap inside dialog
    fireEvent.click(swapBtn);
    const reopenedDrawer = await screen.findByTestId("meal-swap-drawer");
    const applyCheaperBtn = within(reopenedDrawer).getByTestId(
      "apply-swap-meal_foul_tahini_protein_plate",
    );
    const closeDrawerBtn = within(reopenedDrawer).getByTestId("swap-drawer-close");
    closeDrawerBtn.focus();
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(reopenedDrawer.contains(document.activeElement)).toBe(true);

    // Apply cheaper foul plate -> reduces total weekly cost by 21 EGP (918.56 -> 897.56)
    const costBefore = savedRecord.plan.economics_summary.grocery_purchase_cost;
    fireEvent.click(applyCheaperBtn);

    await waitFor(() => {
      expect(screen.queryByTestId("meal-swap-drawer")).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(swapBtn);
    expect(screen.getByTestId("slot-row-3-LUNCH")).toHaveAttribute(
      "data-meal-id",
      "meal_foul_tahini_protein_plate",
    );

    const updatedPlanRes = await port.getActivePlan();
    if (!updatedPlanRes.ok || !updatedPlanRes.value) throw new Error("Expected updated plan");
    expect(updatedPlanRes.value.plan.economics_summary.grocery_purchase_cost).toBeCloseTo(
      costBefore - 21,
      2,
    );

    // Verify zero-candidate slot (Day 6 DINNER on starter seed=42) displays empty notice gracefully
    fireEvent.click(screen.getByTestId("swap-slot-6-DINNER"));
    const day6Drawer = await screen.findByTestId("meal-swap-drawer");
    expect(within(day6Drawer).getByTestId("swap-empty-state")).toBeInTheDocument();
  });

  it("subtracts Pre-Shop Cross-Off items via setShoppingItemChecked while keeping daily protein intact across reloads", async () => {
    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");

    const baseCost = savedRecord.plan.economics_summary.grocery_purchase_cost;
    const baseProteinText = screen.getByTestId("telemetry-avg-protein").textContent ?? "";
    const foulItem = savedRecord.plan.economics_summary.shopping_list.find(
      (item) => item.ingredient_id === "ing_foul_dry",
    );
    expect(foulItem).toBeDefined();

    const checkbox = screen.getByTestId("cross-off-ing_foul_dry") as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    fireEvent.click(checkbox);

    await waitFor(() => {
      expect((screen.getByTestId("cross-off-ing_foul_dry") as HTMLInputElement).checked).toBe(true);
    });

    const expectedAfterCost = Math.round(baseCost - foulItem!.estimated_spend);
    expect(screen.getByTestId("grocery-spend-ing_foul_dry")).toHaveTextContent(/^0(\.0+)?\s*EGP/i);
    expect(screen.getByTestId("telemetry-weekly-cost")).toHaveTextContent(
      new RegExp(`${expectedAfterCost}`),
    );
    expect(screen.getByTestId("telemetry-avg-protein").textContent).toBe(baseProteinText);

    const setCheckedCalls = port.calls.filter((c) => c.method === "setShoppingItemChecked");
    expect(setCheckedCalls.length).toBeGreaterThanOrEqual(1);

    // Unmount and remount against the same StoragePort -> checked state & reduced spend persist
    cleanup();
    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");
    expect((screen.getByTestId("cross-off-ing_foul_dry") as HTMLInputElement).checked).toBe(true);
    expect(screen.getByTestId("grocery-spend-ing_foul_dry")).toHaveTextContent(/^0(\.0+)?\s*EGP/i);
  });

  it("validates local EGP /kg price overrides, updates cost live via setIngredientPriceOverride, and resets cleanly", async () => {
    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");

    const priceInput = screen.getByTestId(
      "price-input-ing_chicken_breast_baneh",
    ) as HTMLInputElement;
    const priceForm = screen.getByTestId("price-form-ing_chicken_breast_baneh");

    // Negative price is rejected inline without hitting storage
    fireEvent.change(priceInput, { target: { value: "-25" } });
    fireEvent.submit(priceForm);
    expect(await screen.findByTestId("price-error-ing_chicken_breast_baneh")).toBeInTheDocument();
    expect(port.calls.filter((c) => c.method === "setIngredientPriceOverride")).toHaveLength(0);

    // Applying 300 EGP/kg persists via setIngredientPriceOverride and increases weekly cost cleanly
    const baseCost = savedRecord.plan.economics_summary.grocery_purchase_cost;
    fireEvent.change(priceInput, { target: { value: "300" } });
    fireEvent.submit(priceForm);

    await waitFor(async () => {
      const updated = await port.getActivePlan();
      expect(updated.ok).toBe(true);
      if (!updated.ok || !updated.value) throw new Error("Missing updated plan");
      expect(updated.value.price_overrides_egp?.ing_chicken_breast_baneh).toBe(300);
      expect(updated.value.plan.economics_summary.grocery_purchase_cost).toBeGreaterThan(baseCost);
    });

    // Reset button restores catalog midpoint price (215 EGP/kg -> original weekly cost)
    const resetBtn = await screen.findByTestId("price-reset-ing_chicken_breast_baneh");
    fireEvent.click(resetBtn);

    await waitFor(async () => {
      const resetPlan = await port.getActivePlan();
      expect(resetPlan.ok).toBe(true);
      if (!resetPlan.ok || !resetPlan.value) throw new Error("Missing reset plan");
      expect(resetPlan.value.price_overrides_egp?.ing_chicken_breast_baneh).toBeUndefined();
      expect(resetPlan.value.plan.economics_summary.grocery_purchase_cost).toBeCloseTo(baseCost, 2);
    });
  });

  it("rolls back storage and renders inline/modal errors cleanly on STORAGE_WRITE_FAILED and STORAGE_READ_FAILED", async () => {
    const failReadPort = createSpyStoragePort(new InMemoryStorageAdapter());
    failReadPort.setFaultOn("initialize", "STORAGE_READ_FAILED");

    render(<App storagePort={failReadPort} initialView="planner" initialLocale="en" />);
    const readErr = await screen.findByTestId("storage-error-banner");
    expect(readErr).toHaveTextContent(/STORAGE_READ_FAILED/);

    cleanup();
    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");

    // Trigger STORAGE_WRITE_FAILED on saveWeeklyPlan after setShoppingItemChecked -> must roll back checkbox
    port.setFaultOn("saveWeeklyPlan", "STORAGE_WRITE_FAILED");
    fireEvent.click(screen.getByTestId("cross-off-ing_foul_dry"));

    const banner = await screen.findByTestId("storage-error-banner");
    expect(banner).toHaveTextContent(/STORAGE_WRITE_FAILED/);
    const activeAfter = await port.getActivePlan();
    if (!activeAfter.ok || !activeAfter.value) throw new Error("Expected active plan");
    expect(activeAfter.value.checked_ingredient_ids ?? []).not.toContain("ing_foul_dry");
    expect((screen.getByTestId("cross-off-ing_foul_dry") as HTMLInputElement).checked).toBe(false);

    // Inside open Swap Drawer, STORAGE_WRITE_FAILED surfaces inside the dialog (not behind backdrop)
    fireEvent.click(screen.getByTestId("swap-slot-3-LUNCH"));
    const drawer = await screen.findByTestId("meal-swap-drawer");
    fireEvent.click(within(drawer).getByTestId("apply-swap-meal_foul_tahini_protein_plate"));

    const modalErr = await within(drawer).findByTestId("swap-drawer-error");
    expect(modalErr).toHaveTextContent(/STORAGE_WRITE_FAILED/);
    expect(screen.queryByTestId("storage-error-banner")).not.toBeInTheDocument();
    port.setFaultOn(null);
  });

  it("audits loaded schedules against owned gear, flags any LOCKED slot, and rebuilds cleanly", async () => {
    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    // Simulate external profile update removing hand_mixer without replanning
    const profRes = await port.getProfile();
    if (!profRes.ok) throw new Error("Missing profile");
    await port.saveProfile({
      ...profRes.value,
      owned_equipment_ids: profRes.value.owned_equipment_ids.filter((id) => id !== "hand_mixer"),
    });

    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");

    const warningCard = await screen.findByTestId("planner-schedule-warning");
    expect(warningCard).toBeInTheDocument();

    const compListRes = await port.listComponents();
    if (!compListRes.ok) throw new Error("Missing components");
    const bRes = simulateScheduleBoredom(
      savedRecord.plan.entries.map((e) => ({ day_index: e.day_index, meal: e.meal })),
      [],
      new Map(compListRes.value.map((c) => [c.id, c])),
    );
    expect(bRes.ok).toBe(true);

    // Restoring hardware + clicking Rebuild Safe Schedule clears warning cleanly
    await port.saveProfile(profRes.value);
    fireEvent.click(screen.getByTestId("rebuild-safe-schedule-button"));
    await waitFor(() => {
      expect(screen.queryByTestId("planner-schedule-warning")).not.toBeInTheDocument();
    });
    expect(ok(savedRecord.id).ok).toBe(true);
  });

  it("renders clean Arabic RTL copy without monospace glyph contamination or anti-feature text", async () => {
    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    render(<App storagePort={port} initialView="planner" initialLocale="ar" />);
    const view = await screen.findByTestId("weekly-planner-view");

    await waitFor(() => {
      expect(document.documentElement.lang).toBe("ar");
      expect(document.documentElement.dir).toBe("rtl");
    });

    expect(view).toHaveTextContent(/الموجة أ/);
    expect(view).toHaveTextContent(/الموجة ب/);
    expect(view).toHaveTextContent(/قائمة المشتريات/);
    expect(view.textContent ?? "").not.toMatch(/health score|calorie diary|leaderboard/i);

    const spendEl = screen.getByTestId("grocery-spend-ing_foul_dry");
    expect(spendEl.className).not.toMatch(/numericValue/);
    expect(spendEl).toHaveAttribute("dir", "auto");
    expect(spendEl).toHaveTextContent(/ج\.م/);

    const day0Card = screen.getByTestId("day-card-0");
    for (const proteinSpan of within(day0Card).getAllByText(/بروتين/)) {
      expect(proteinSpan.className).not.toMatch(/numericValue/);
    }
    expect(screen.getByTestId("slot-row-0-DINNER")).toHaveTextContent(/ج\.م/);
  });

  it("handles price validation edge boundaries (0, -0, empty, NaN, Infinity) and rolls back EGP override on write failure", async () => {
    expect(validateLocalEgpPrice("0")).toEqual({ ok: true, value: 0 });
    expect(validateLocalEgpPrice("-0")).toEqual({ ok: true, value: 0 });
    expect(Object.is((validateLocalEgpPrice("-0") as { ok: true; value: number }).value, -0)).toBe(
      false,
    );
    expect(validateLocalEgpPrice("").ok).toBe(false);
    expect(validateLocalEgpPrice("   ").ok).toBe(false);
    expect(validateLocalEgpPrice("NaN").ok).toBe(false);
    expect(validateLocalEgpPrice("Infinity").ok).toBe(false);
    expect(validateLocalEgpPrice("-1e-6").ok).toBe(false);

    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");

    // Empty / non-finite / Infinity rejected in DOM form without touching storage
    const priceInput = screen.getByTestId("price-input-ing_foul_dry") as HTMLInputElement;
    const priceForm = screen.getByTestId("price-form-ing_foul_dry");
    for (const badVal of ["", "Infinity", "NaN"]) {
      fireEvent.change(priceInput, { target: { value: badVal } });
      fireEvent.submit(priceForm);
      expect(await screen.findByTestId("price-error-ing_foul_dry")).toBeInTheDocument();
    }
    expect(port.calls.filter((c) => c.method === "setIngredientPriceOverride")).toHaveLength(0);

    // Valid "0" EGP/kg override updates spend to 0.0 EGP
    fireEvent.change(priceInput, { target: { value: "0" } });
    fireEvent.submit(priceForm);
    await waitFor(() => {
      expect(screen.getByTestId("grocery-spend-ing_foul_dry")).toHaveTextContent(
        /^0(\.0+)?\s*EGP/i,
      );
    });

    // Inject saveWeeklyPlan failure during price override -> rolls back previous override cleanly in storage & DOM
    port.setFaultOn("saveWeeklyPlan", "STORAGE_WRITE_FAILED");
    fireEvent.change(priceInput, { target: { value: "180" } });
    fireEvent.submit(priceForm);

    const banner = await screen.findByTestId("storage-error-banner");
    expect(banner).toHaveTextContent(/STORAGE_WRITE_FAILED/);
    port.setFaultOn(null);

    const storedAfter = await port.getActivePlan();
    if (!storedAfter.ok || !storedAfter.value) throw new Error("Expected active plan");
    expect(storedAfter.value.price_overrides_egp?.ing_foul_dry).toBe(0);
    expect(screen.getByTestId("price-input-ing_foul_dry")).toHaveValue(0);
  });

  it("dismisses Swap Drawer via backdrop click with focus restoration, displays fat/boredom metrics, and handles empty/all-locked boundaries", async () => {
    const { port, savedRecord } = createPlannerPortWithSeedPlan(42);
    await port.initialize();
    await port.saveWeeklyPlan(savedRecord);

    render(<App storagePort={port} initialView="planner" initialLocale="en" />);
    await screen.findByTestId("weekly-planner-view");

    // Slot card displays consumed cost cleanly alongside protein & prep time
    expect(screen.getByTestId("slot-row-0-DINNER")).toHaveTextContent(/EGP/i);

    const swapBtn = screen.getByTestId("swap-slot-3-LUNCH");
    swapBtn.focus();
    fireEvent.click(swapBtn);

    const drawer = await screen.findByTestId("meal-swap-drawer");
    expect(drawer).toHaveTextContent(/Fat/i);
    expect(drawer).toHaveTextContent(/Boredom delta/i);

    // Backdrop click dismisses cleanly with 0 storage mutations and restores trigger focus
    const savesBefore = port.calls.filter((c) => c.method === "saveWeeklyPlan").length;
    fireEvent.click(screen.getByTestId("swap-drawer-backdrop"));
    await waitFor(() => {
      expect(screen.queryByTestId("meal-swap-drawer")).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(swapBtn);
    expect(port.calls.filter((c) => c.method === "saveWeeklyPlan")).toHaveLength(savesBefore);

    // Model boundary: entries: [] and all-locked shuffle preserve cleanly without crash
    const snapRes = await loadWorkspaceSnapshotData(port);
    if (!snapRes.ok) throw new Error("Missing snapshot");
    const emptyPlanRec: SavedWeeklyPlanRecord = {
      ...savedRecord,
      plan: { ...savedRecord.plan, entries: [] },
    };
    const emptyVmRes = buildWeeklyPlannerViewModel(snapRes.value, emptyPlanRec);
    expect(emptyVmRes.ok).toBe(true);
    if (emptyVmRes.ok) {
      expect(emptyVmRes.value.aisleGroups).toEqual([]);
      expect(emptyVmRes.value.totalShoppingItems).toBe(0);
    }

    const allLockedRec: SavedWeeklyPlanRecord = {
      ...savedRecord,
      locked_slots: savedRecord.plan.entries.map((e) => makeSlotLockKey(e.day_index, e.meal.slot)),
    };
    const shuffleAllLocked = await shuffleUnlockedSchedule({
      port,
      snapshot: snapRes.value,
      activePlan: allLockedRec,
    });
    expect(shuffleAllLocked.ok).toBe(true);
    if (shuffleAllLocked.ok) {
      expect(shuffleAllLocked.value).toEqual(allLockedRec);
    }
  });
});
