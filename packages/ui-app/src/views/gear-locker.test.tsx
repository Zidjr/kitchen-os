import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  deriveLoadout,
  evaluateMealPlayability,
  generateWeeklyPlan,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
} from "food-core";
import {
  createDefaultWorkspaceSeed,
  createSpyStoragePort,
  InMemoryStorageAdapter,
  type StoragePort,
} from "storage-local";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App.js";
import { auditActivePlan, buildGearLockerViewModel } from "../state/gearLockerModel.js";
import { loadWorkspaceSnapshotData } from "../storage/workspaceStorage.js";

afterEach(() => {
  cleanup();
});

function createExtendedAirFryerSeed() {
  const seed = createDefaultWorkspaceSeed("2026-11-28T12:00:00Z");
  const extraComponent: BatchComponent = {
    id: "comp_airfryer_zaatar_potatoes",
    name: "Crisp Air-Fryer Zaatar Potatoes",
    name_ar: "بطاطس مقرمشة بالزعتر في الإير فراير",
    role: "GRAIN",
    required_caps: ["CRISP_AIR_FRY"],
    accelerator_caps: [],
    workarounds: [],
    active_prep_min: 6,
    passive_cook_min: 14,
    fridge_life_days: 3,
    freezer_safe: false,
    dish_count: 1,
    ingredient_usages: [{ ingredient_id: "ing_lentils_dry", grams_per_serving: 65 }],
  };
  const extraMeal: AssemblyMeal = {
    id: "meal_airfryer_baneh_potato_plate",
    name: "Crisp Air-Fryer Zaatar Potato & Chicken Plate",
    name_ar: "طبق بانية وبطاطس مقرمشة بالإير فراير",
    slot: "DINNER",
    component_ids: ["comp_airfryer_zaatar_potatoes", "comp_baneh_pan_sear_neutral"],
    sauce_id: "comp_tahini_quraish_sauce",
    primary_protein: "CHICKEN",
    flavor_profile: "ZAATAR_CRISP_AIRFRY",
    texture_class: "CRISP_TENDER",
    temp_class: "WARM",
    sensory_contrasts_count: 3,
    assembly_min: 6,
    dish_count: 2,
    no_chop_eligible: true,
    required_caps: ["CRISP_AIR_FRY"],
    accelerator_caps: [],
    workarounds: [],
    finisher_usages: [],
  };

  const withAirFryerIds = [...seed.profile.owned_equipment_ids, "air_fryer"];
  return {
    ...seed,
    profile: {
      ...seed.profile,
      owned_equipment_ids: withAirFryerIds,
    },
    components: [...seed.components, extraComponent],
    meals: [...seed.meals, extraMeal],
  };
}

describe("SLICE-08 Gear Locker Grid, What-If Unlock Drawer & Live Profile Sync", () => {
  it("loads starter equipped rack and unowned upgrade previews using pure food-core rules", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());

    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);

    const view = await screen.findByTestId("gear-locker-view");
    expect(view).toBeInTheDocument();

    const equippedRack = screen.getByTestId("equipped-rack");
    const unownedGrid = screen.getByTestId("unowned-upgrade-grid");

    expect(within(equippedRack).getByTestId("gear-tile-single_hotplate")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(equippedRack).getByTestId("gear-tile-hand_mixer")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(unownedGrid).getByTestId("gear-tile-oven")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(within(unownedGrid).getByTestId("gear-tile-oven")).toHaveTextContent(/4 native/i);
    expect(within(unownedGrid).getByTestId("gear-tile-kettle")).toHaveTextContent(/\+1 faster/i);

    expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9");
    expect(screen.getByTestId("heat-lanes-count")).toHaveTextContent("1");
    expect(screen.getByTestId("playable-meals-count")).toHaveTextContent("14/14");
    expect(screen.getByTestId("schedule-guard-pill")).toHaveTextContent("0%");
  });

  it("opens What-If Unlock Drawer without premature saveProfile and confirms equip on CTA click", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    // Step 1: Unequip hand_mixer -> moves to unowned grid with +2 recipes preview
    fireEvent.click(screen.getByTestId("gear-tile-hand_mixer"));

    await waitFor(() => {
      expect(screen.getByTestId("equipped-count")).toHaveTextContent("4/9");
    });
    expect(screen.getByTestId("playable-meals-count")).toHaveTextContent("12/14");

    const unownedMixer = within(screen.getByTestId("unowned-upgrade-grid")).getByTestId(
      "gear-tile-hand_mixer",
    );
    expect(unownedMixer).toHaveTextContent(/\+2 recipes/i);

    // Step 2: Open What-If Unlock Drawer -> zero saveProfile calls during preview
    spyPort.clearCalls();
    fireEvent.click(unownedMixer);

    const drawer = await screen.findByTestId("what-if-drawer");
    expect(drawer).toHaveAttribute("role", "dialog");
    expect(drawer).toHaveTextContent("No-Bake Quraish Espresso Protein Tiramisu");
    expect(drawer).toHaveTextContent("No-Bake Whipped Quraish Vanilla Oat Parfait");
    expect(spyPort.calls.filter((c) => c.method === "saveProfile")).toHaveLength(0);

    // Closing via Escape does not mutate storage
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByTestId("what-if-drawer")).not.toBeInTheDocument();
    });
    expect(spyPort.calls.filter((c) => c.method === "saveProfile")).toHaveLength(0);

    // Step 3: Re-open and confirm "Equip in Locker"
    fireEvent.click(
      within(screen.getByTestId("unowned-upgrade-grid")).getByTestId("gear-tile-hand_mixer"),
    );
    const reopenedDrawer = await screen.findByTestId("what-if-drawer");
    fireEvent.click(within(reopenedDrawer).getByTestId("drawer-equip-button"));

    await waitFor(() => {
      expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9");
    });
    expect(screen.getByTestId("playable-meals-count")).toHaveTextContent("14/14");
    expect(spyPort.calls.filter((c) => c.method === "saveProfile" && c.ok)).toHaveLength(1);
  });

  it("re-plans saved active weekly schedules automatically to guarantee 0% uncookable slots when removing hardware", async () => {
    const extendedSeed = createExtendedAirFryerSeed();
    const adapter = new InMemoryStorageAdapter();
    await adapter.initialize(extendedSeed);

    const baseSeedPlan = await adapter.listComponents();
    const mealsRes = await adapter.listMeals();
    const ingsRes = await adapter.listIngredients();
    const eqRes = await adapter.listEquipment();
    const profRes = await adapter.getProfile();
    if (!baseSeedPlan.ok || !mealsRes.ok || !ingsRes.ok || !eqRes.ok || !profRes.ok) {
      throw new Error("Unexpected seed error");
    }

    // Build a valid baseline plan then force Day 0 DINNER to require CRISP_AIR_FRY
    const extraMeal = mealsRes.value.find((m) => m.id === "meal_airfryer_baneh_potato_plate");
    if (!extraMeal) throw new Error("Expected meal_airfryer_baneh_potato_plate");

    const generated = generateWeeklyPlan({
      components: baseSeedPlan.value,
      meals: mealsRes.value,
      ingredients: ingsRes.value,
      equipment_catalog: eqRes.value,
      profile: profRes.value,
      seed: 42,
    });
    if (!generated.ok) throw new Error(generated.error.message);

    const seededWithAirFryer = {
      ...generated.value,
      entries: generated.value.entries.map((entry, idx) =>
        idx === generated.value.entries.findIndex((e) => e.meal.slot === "DINNER")
          ? { ...entry, meal: extraMeal }
          : entry,
      ),
    };

    await adapter.saveWeeklyPlan({
      id: "active",
      week_key: "2026-W48",
      saved_at_iso: "2026-11-28T12:00:00Z",
      plan: seededWithAirFryer,
      checked_ingredient_ids: ["ing_foul_dry"],
      price_overrides_egp: { ing_lentils_dry: 70 },
    });

    const spyPort = createSpyStoragePort(adapter);
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    // Removing air_fryer renders meal_airfryer_baneh_potato_plate LOCKED -> must replan automatically!
    fireEvent.click(within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-air_fryer"));

    await waitFor(() => {
      expect(spyPort.calls.some((c) => c.method === "saveWeeklyPlan" && c.ok)).toBe(true);
    });

    const updatedPlanRes = await adapter.getActivePlan();
    const updatedProfileRes = await adapter.getProfile();
    expect(updatedPlanRes.ok && updatedProfileRes.ok).toBe(true);
    if (!updatedPlanRes.ok || !updatedProfileRes.ok || !updatedPlanRes.value) {
      throw new Error("Expected saved updated plan");
    }

    expect(updatedPlanRes.value.checked_ingredient_ids).toEqual(["ing_foul_dry"]);
    expect(updatedPlanRes.value.price_overrides_egp).toEqual({ ing_lentils_dry: 70 });

    const loadoutRes = deriveLoadout(updatedProfileRes.value.owned_equipment_ids, eqRes.value);
    expect(loadoutRes.ok).toBe(true);
    if (!loadoutRes.ok) throw new Error(loadoutRes.error.message);

    const caps = new Set<Capability>(loadoutRes.value.capabilities);
    const compMap = new Map(baseSeedPlan.value.map((c) => [c.id, c]));
    const mealsMap = new Map(mealsRes.value.map((m) => [m.id, m]));

    for (const entry of updatedPlanRes.value.plan.entries) {
      const meal = mealsMap.get(entry.meal.id);
      if (!meal) throw new Error(`Missing meal ${entry.meal.id}`);
      const playRes = evaluateMealPlayability(meal, compMap, caps);
      expect(playRes.ok).toBe(true);
      if (playRes.ok) {
        expect(playRes.value.status).not.toBe("LOCKED");
      }
    }
    expect(screen.getByTestId("schedule-guard-pill")).toHaveTextContent("0%");
  });

  it("shows explicit recovery warning card on infeasible loadouts and storage errors on faults", async () => {
    const adapter = new InMemoryStorageAdapter();
    await adapter.initialize(createDefaultWorkspaceSeed("2026-11-28T12:00:00Z"));
    const spyPort = createSpyStoragePort(adapter);

    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    // Injected fault surfaces inline error banner cleanly without silent swallow
    spyPort.setFaultOn("saveProfile", "STORAGE_WRITE_FAILED");
    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-hand_mixer"),
    );
    const errorBanner = await screen.findByTestId("storage-error-banner");
    expect(errorBanner).toHaveTextContent(/STORAGE_WRITE_FAILED/i);
    expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9");

    // Clear fault, verify model infeasible detection + UI restore action
    spyPort.setFaultOn(null);
    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-single_hotplate"),
    );
    await waitFor(() => expect(screen.getByTestId("equipped-count")).toHaveTextContent("4/9"));

    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-electric_chopper"),
    );
    await waitFor(() => expect(screen.getByTestId("equipped-count")).toHaveTextContent("3/9"));

    fireEvent.click(screen.getByTestId("verify-weekly-plan-button"));
    const warnCard = await screen.findByTestId("schedule-warning-card");
    expect(warnCard).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("restore-starter-loadout"));
    await waitFor(() => expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9"));
    expect(screen.queryByTestId("schedule-warning-card")).not.toBeInTheDocument();
  });

  it("renders Egyptian Arabic RTL copy and drawer preview accurately", async () => {
    const seed = createDefaultWorkspaceSeed("2026-11-28T12:00:00Z");
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="ar" />);
    await screen.findByTestId("gear-locker-view");

    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");

    const vm = buildGearLockerViewModel({
      catalog: seed.equipment_catalog,
      components: seed.components,
      meals: seed.meals,
      profile: seed.profile,
      activePlan: null,
    });
    expect(vm.upgradePreviewsById.get("oven")?.upgraded_meal_ids).toHaveLength(4);

    fireEvent.click(
      within(screen.getByTestId("unowned-upgrade-grid")).getByTestId("gear-tile-oven"),
    );
    const drawer = await screen.findByTestId("what-if-drawer");
    expect(drawer).toHaveTextContent("فرن تقليدي");
    expect(drawer).toHaveTextContent(/7500/);
  });

  it("renders inline error banner when workspace initialization fails cleanly", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    spyPort.setFaultOn("initialize", "STORAGE_READ_FAILED");

    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    const banner = await screen.findByTestId("storage-error-banner");
    expect(banner).toHaveTextContent(/STORAGE_READ_FAILED/i);
  });

  it("rolls back UserProfile and avoids UI/storage divergence when saveWeeklyPlan faults", async () => {
    const extendedSeed = createExtendedAirFryerSeed();
    const adapter = new InMemoryStorageAdapter();
    await adapter.initialize(extendedSeed);

    const compRes = await adapter.listComponents();
    const mealsRes = await adapter.listMeals();
    const ingsRes = await adapter.listIngredients();
    const eqRes = await adapter.listEquipment();
    const profRes = await adapter.getProfile();
    if (!compRes.ok || !mealsRes.ok || !ingsRes.ok || !eqRes.ok || !profRes.ok) {
      throw new Error("Unexpected seed error");
    }

    const extraMeal = mealsRes.value.find((m) => m.id === "meal_airfryer_baneh_potato_plate");
    if (!extraMeal) throw new Error("Expected meal_airfryer_baneh_potato_plate");

    const generated = generateWeeklyPlan({
      components: compRes.value,
      meals: mealsRes.value,
      ingredients: ingsRes.value,
      equipment_catalog: eqRes.value,
      profile: profRes.value,
      seed: 42,
    });
    if (!generated.ok) throw new Error(generated.error.message);

    await adapter.saveWeeklyPlan({
      id: "active",
      week_key: "2026-W48",
      saved_at_iso: "2026-11-28T12:00:00Z",
      plan: {
        ...generated.value,
        entries: generated.value.entries.map((entry, idx) =>
          idx === generated.value.entries.findIndex((e) => e.meal.slot === "DINNER")
            ? { ...entry, meal: extraMeal }
            : entry,
        ),
      },
    });

    const spyPort = createSpyStoragePort(adapter);
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");
    expect(screen.getByTestId("equipped-count")).toHaveTextContent("6/9");

    spyPort.setFaultOn("saveWeeklyPlan", "STORAGE_WRITE_FAILED");
    fireEvent.click(within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-air_fryer"));

    const errorBanner = await screen.findByTestId("storage-error-banner");
    expect(errorBanner).toHaveTextContent(/STORAGE_WRITE_FAILED/i);

    const persistedProfile = await adapter.getProfile();
    expect(persistedProfile.ok).toBe(true);
    if (persistedProfile.ok) {
      expect(persistedProfile.value.owned_equipment_ids).toContain("air_fryer");
    }
    expect(screen.getByTestId("equipped-count")).toHaveTextContent("6/9");
  });

  it("serializes rapid concurrent tile clicks via in-flight guard without overwriting state", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    spyPort.clearCalls();
    const rack = screen.getByTestId("equipped-rack");
    // Fire two rapid back-to-back clicks without awaiting React state flush
    fireEvent.click(within(rack).getByTestId("gear-tile-hand_mixer"));
    fireEvent.click(within(rack).getByTestId("gear-tile-single_hotplate"));

    await waitFor(() => {
      expect(screen.getByTestId("equipped-count")).toHaveTextContent("4/9");
    });
    expect(spyPort.calls.filter((c) => c.method === "saveProfile" && c.ok)).toHaveLength(1);
    expect(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-single_hotplate"),
    ).toBeInTheDocument();
  });

  it("manages dialog focus trap and dismissal via Keep Unowned button and backdrop scrim", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    const unownedOven = within(screen.getByTestId("unowned-upgrade-grid")).getByTestId(
      "gear-tile-oven",
    );
    unownedOven.focus();
    fireEvent.click(unownedOven);

    await screen.findByTestId("what-if-drawer");
    const equipBtn = screen.getByTestId("drawer-equip-button");
    const closeBtn = screen.getByTestId("drawer-close-button");
    expect(document.activeElement).toBe(equipBtn);

    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(equipBtn);
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.click(closeBtn);
    await waitFor(() => {
      expect(screen.queryByTestId("what-if-drawer")).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(unownedOven);

    // Dismiss via backdrop scrim preserves zero profile writes and restores focus
    unownedOven.focus();
    fireEvent.click(unownedOven);
    await screen.findByTestId("what-if-drawer");
    fireEvent.click(screen.getByTestId("what-if-backdrop"));
    await waitFor(() => {
      expect(screen.queryByTestId("what-if-drawer")).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(unownedOven);
    expect(spyPort.calls.filter((c) => c.method === "saveProfile")).toHaveLength(0);
  });

  it("surfaces INFEASIBLE warning automatically when removing gear with an existing activePlan", async () => {
    const adapter = new InMemoryStorageAdapter();
    await adapter.initialize(createDefaultWorkspaceSeed("2026-11-28T12:00:00Z"));
    const compRes = await adapter.listComponents();
    const mealsRes = await adapter.listMeals();
    const ingsRes = await adapter.listIngredients();
    const eqRes = await adapter.listEquipment();
    const profRes = await adapter.getProfile();
    if (!compRes.ok || !mealsRes.ok || !ingsRes.ok || !eqRes.ok || !profRes.ok) {
      throw new Error("Unexpected seed error");
    }

    const planRes = generateWeeklyPlan({
      components: compRes.value,
      meals: mealsRes.value,
      ingredients: ingsRes.value,
      equipment_catalog: eqRes.value,
      profile: profRes.value,
      seed: 42,
    });
    if (!planRes.ok) throw new Error(planRes.error.message);

    await adapter.saveWeeklyPlan({
      id: "active",
      week_key: "2026-W48",
      saved_at_iso: "2026-11-28T12:00:00Z",
      plan: planRes.value,
    });

    const spyPort = createSpyStoragePort(adapter);
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    // Removing single_hotplate replans around hotplate; also removing electric_chopper turns activePlan INFEASIBLE immediately
    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-single_hotplate"),
    );
    await waitFor(() => expect(screen.getByTestId("equipped-count")).toHaveTextContent("4/9"));

    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-electric_chopper"),
    );
    const warnCard = await screen.findByTestId("schedule-warning-card");
    expect(warnCard).toBeInTheDocument();
    expect(screen.getByTestId("schedule-guard-pill")).not.toHaveTextContent(/^0%/);

    fireEvent.click(screen.getByTestId("restore-starter-loadout"));
    await waitFor(() => expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9"));
    expect(screen.getByTestId("schedule-guard-pill")).toHaveTextContent("0%");
  });

  it("aborts before calling saveProfile if getActivePlan pre-read fails", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    spyPort.clearCalls();
    spyPort.setFaultOn("getActivePlan", "STORAGE_READ_FAILED");
    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-hand_mixer"),
    );

    const banner = await screen.findByTestId("storage-error-banner");
    expect(banner).toHaveTextContent(/STORAGE_READ_FAILED/i);
    expect(spyPort.calls.filter((c) => c.method === "saveProfile")).toHaveLength(0);
    expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9");
  });

  it("shows drawer-equip-button storage faults inside the dialog and succeeds on retry", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-hand_mixer"),
    );
    await waitFor(() => expect(screen.getByTestId("equipped-count")).toHaveTextContent("4/9"));

    fireEvent.click(
      within(screen.getByTestId("unowned-upgrade-grid")).getByTestId("gear-tile-hand_mixer"),
    );
    const drawer = await screen.findByTestId("what-if-drawer");

    spyPort.setFaultOn("saveProfile", "STORAGE_WRITE_FAILED");
    fireEvent.click(within(drawer).getByTestId("drawer-equip-button"));

    const innerBanner = await within(drawer).findByTestId("storage-error-banner");
    expect(innerBanner).toHaveTextContent(/STORAGE_WRITE_FAILED/i);
    expect(screen.getByTestId("what-if-drawer")).toBeInTheDocument();

    spyPort.setFaultOn(null);
    fireEvent.click(within(drawer).getByTestId("drawer-equip-button"));
    await waitFor(() => expect(screen.queryByTestId("what-if-drawer")).not.toBeInTheDocument());
    expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9");
  });

  it("resets stale selection state cleanly when storagePort prop changes", async () => {
    const portA = createSpyStoragePort(new InMemoryStorageAdapter());
    const adapterB = new InMemoryStorageAdapter();
    await adapterB.initialize(createExtendedAirFryerSeed());
    const portB = createSpyStoragePort(adapterB);

    const { rerender } = render(<App storagePort={portA} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");
    expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9");

    fireEvent.click(
      within(screen.getByTestId("unowned-upgrade-grid")).getByTestId("gear-tile-oven"),
    );
    await screen.findByTestId("what-if-drawer");

    rerender(<App storagePort={portB} initialView="gear" initialLocale="en" />);
    await waitFor(() => expect(screen.getByTestId("equipped-count")).toHaveTextContent("6/9"));
    expect(screen.queryByTestId("what-if-drawer")).not.toBeInTheDocument();
  });

  it("filters stale unknown equipment IDs safely during render and Verify Weekly Pool", async () => {
    const adapter = new InMemoryStorageAdapter();
    await adapter.initialize(createDefaultWorkspaceSeed("2026-11-28T12:00:00Z"));
    const profRes = await adapter.getProfile();
    if (!profRes.ok) throw new Error(profRes.error.message);
    await adapter.saveProfile({
      ...profRes.value,
      owned_equipment_ids: [...profRes.value.owned_equipment_ids, "legacy_ghost_appliance"],
    });

    render(
      <App storagePort={createSpyStoragePort(adapter)} initialView="gear" initialLocale="en" />,
    );
    await screen.findByTestId("gear-locker-view");
    expect(screen.getByTestId("equipped-count")).toHaveTextContent("5/9");

    fireEvent.click(screen.getByTestId("verify-weekly-plan-button"));
    await waitFor(() => expect(screen.getByTestId("schedule-guard-pill")).toHaveTextContent("0%"));
    expect(screen.queryByTestId("storage-error-banner")).not.toBeInTheDocument();
  });

  it("restores focus on Escape and handles est_price_egp=0, empty-entry plan, and empty catalog boundaries", async () => {
    const seed = createDefaultWorkspaceSeed("2026-11-28T12:00:00Z");
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="gear" initialLocale="en" />);
    await screen.findByTestId("gear-locker-view");

    // Verify Escape restores focus to trigger element
    const unownedOven = within(screen.getByTestId("unowned-upgrade-grid")).getByTestId(
      "gear-tile-oven",
    );
    unownedOven.focus();
    fireEvent.click(unownedOven);
    await screen.findByTestId("what-if-drawer");
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("what-if-drawer")).not.toBeInTheDocument());
    expect(document.activeElement).toBe(unownedOven);

    // Unequip fridge_freezer (est_price_egp: 0) and confirm "0 EGP" renders cleanly in drawer
    fireEvent.click(
      within(screen.getByTestId("equipped-rack")).getByTestId("gear-tile-fridge_freezer"),
    );
    await waitFor(() => expect(screen.getByTestId("equipped-count")).toHaveTextContent("4/9"));
    fireEvent.click(
      within(screen.getByTestId("unowned-upgrade-grid")).getByTestId("gear-tile-fridge_freezer"),
    );
    const drawer = await screen.findByTestId("what-if-drawer");
    expect(drawer).toHaveTextContent(/0\s*EGP/i);

    // Verify 0-entry activePlan audit returns 0% cleanly
    const planRes = generateWeeklyPlan({
      components: seed.components,
      meals: seed.meals,
      ingredients: seed.ingredients,
      equipment_catalog: seed.equipment_catalog,
      profile: seed.profile,
      seed: 42,
    });
    if (!planRes.ok) throw new Error(planRes.error.message);
    const emptyPlanAudit = auditActivePlan(
      {
        id: "active",
        week_key: "2026-W48",
        saved_at_iso: "2026-11-28T12:00:00Z",
        plan: { ...planRes.value, entries: [] },
      },
      new Map(),
    );
    expect(emptyPlanAudit).toEqual({
      hasActivePlan: true,
      totalScheduledSlots: 0,
      lockedScheduledSlots: 0,
      uncookablePct: 0,
      lockedMealIds: [],
    });

    // Verify empty equipment catalog rejected by loadWorkspaceSnapshotData
    class EmptyCatalogStorageAdapter extends InMemoryStorageAdapter {
      override async listEquipment() {
        return ok([]);
      }
    }
    const emptyCatalogPort: StoragePort = new EmptyCatalogStorageAdapter();
    const emptyRes = await loadWorkspaceSnapshotData(emptyCatalogPort);
    expect(emptyRes.ok).toBe(false);
  });
});
