import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  deriveLoadout,
  evaluateMealPlayability,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
  type WeeklyPlanResult,
} from "food-core";
import {
  createDefaultWorkspaceSeed,
  createSpyStoragePort,
  InMemoryStorageAdapter,
} from "storage-local";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App.js";
import { buildGearLockerViewModel } from "../state/gearLockerModel.js";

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
    expect(screen.getByTestId("playable-meals-count")).toHaveTextContent("12/12");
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
    expect(screen.getByTestId("playable-meals-count")).toHaveTextContent("10/12");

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
    expect(screen.getByTestId("playable-meals-count")).toHaveTextContent("12/12");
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

    // Build a valid baseline plan then swap Day 0 DINNER to require CRISP_AIR_FRY
    const stubWeeklyResult: WeeklyPlanResult = {
      seed: 42,
      dessert_timing: "EVENING",
      entries: [
        {
          day_index: 0,
          wave: "WAVE_A",
          slot: "DINNER",
          meal_id: "meal_airfryer_baneh_potato_plate",
          effective_status: "UNLOCKED",
          applied_workaround_notes: [],
          resolved_primary_protein: "CHICKEN",
          flavor_profile: "ZAATAR_CRISP_AIRFRY",
          texture_class: "CRISP_TENDER",
          temp_class: "WARM",
          sensory_contrasts_count: 3,
          assembly_min: 6,
          dish_count: 2,
        },
      ],
      waves: [],
      wave_timelines: {
        WAVE_A: {
          wave: "WAVE_A",
          total_heat_lanes: 2,
          component_ids: [],
          steps: [],
          total_wall_clock_min: 20,
          uninterleaved_serial_min: 20,
          interleaved_time_saved_min: 0,
          max_concurrent_heat_lanes: 1,
          heat_lane_violations: 0,
        },
        WAVE_B: {
          wave: "WAVE_B",
          total_heat_lanes: 2,
          component_ids: [],
          steps: [],
          total_wall_clock_min: 20,
          uninterleaved_serial_min: 20,
          interleaved_time_saved_min: 0,
          max_concurrent_heat_lanes: 1,
          heat_lane_violations: 0,
        },
      },
      boredom_summary: {
        average_score: 0.1,
        max_day_score: 0.2,
        daily_scores: [],
        cooldown_violations: [],
        sensory_contrast_violations: [],
      },
      economics_summary: {
        currency: "EGP",
        weekly_purchased_grocery_cost: 700,
        weekly_consumed_cost: 650,
        weekly_package_waste_g: 0,
        avg_daily_protein_g: 125,
        avg_daily_fat_g: 42,
        avg_daily_kcal: 1500,
        daily_summaries: [],
        shopping_list: [],
        single_use_warning_ingredients: [],
        budget_cap: 1000,
        budget_utilization: 0.7,
        protein_floor_met_days: 7,
      },
      score_breakdown: {
        total_score: 0.2,
        cost_component: 0.2,
        waste_component: 0,
        boredom_component: 0.1,
        macro_component: 0.1,
      },
    };

    await adapter.saveWeeklyPlan({
      id: "plan_slice08_test",
      week_key: "2026-W48",
      saved_at_iso: "2026-11-28T12:00:00Z",
      plan: stubWeeklyResult,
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
      const meal = mealsMap.get(entry.meal_id);
      if (!meal) throw new Error(`Missing meal ${entry.meal_id}`);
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
});
