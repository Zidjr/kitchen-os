import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-01/oracle.json" with { type: "json" };
import {
  computeSingleUpgradePreviews,
  deriveLoadout,
  evaluateComponentPlayability,
  evaluateMealPlayability,
  filterPlayableMealIds,
  previewEquipmentUnlock,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
  type EquipmentItem,
  type PlayabilityEvaluation,
} from "./index.js";

const catalog = oracle.equipment_catalog as readonly EquipmentItem[];
const components = oracle.components as readonly BatchComponent[];
const meals = oracle.meals as readonly AssemblyMeal[];
const baselineOwnedIds = oracle.egypt_baseline_owned_ids as readonly string[];

const componentsById = new Map<string, BatchComponent>(components.map((c) => [c.id, c]));

describe("SLICE-01: Equipment Loadout, Workarounds & Single-Upgrade Graph", () => {
  describe("deriveLoadout", () => {
    it("computes the Egypt single-hotplate no-oven baseline loadout deterministically", () => {
      const res = deriveLoadout(baselineOwnedIds, catalog);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.total_heat_lanes).toBe(oracle.expected.loadout.total_heat_lanes);
      expect(res.value.capabilities).toEqual(oracle.expected.loadout.capabilities);
      expect(res.value.owned_equipment_ids).toEqual(baselineOwnedIds);
    });

    it("deduplicates repeated owned equipment IDs without double-counting heat_lanes", () => {
      const res = deriveLoadout(
        [...baselineOwnedIds, "single_hotplate", "hand_mixer", "single_hotplate"],
        catalog,
      );
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.total_heat_lanes).toBe(1);
      expect(res.value.owned_equipment_ids).toEqual(baselineOwnedIds);
      expect(res.value.capabilities).toEqual(oracle.expected.loadout.capabilities);
    });

    it("supports an empty equipment loadout with zero heat lanes and zero capabilities", () => {
      const res = deriveLoadout([], catalog);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.total_heat_lanes).toBe(0);
      expect(res.value.capabilities).toEqual([]);
      expect(res.value.owned_equipment_ids).toEqual([]);
    });

    it("returns UNKNOWN_EQUIPMENT_ID when owned_equipment_ids contains an unknown ID", () => {
      const res = deriveLoadout([...baselineOwnedIds, "nonexistent_sous_vide"], catalog);
      expect(res.ok).toBe(false);
      if (res.ok) return;
      expect(res.error.code).toBe("UNKNOWN_EQUIPMENT_ID");
    });

    it("returns DUPLICATE_CATALOG_ID when equipment catalog has duplicate IDs", () => {
      const dupCatalog = [...catalog, catalog[0]!];
      const res = deriveLoadout(["single_hotplate"], dupCatalog);
      expect(res.ok).toBe(false);
      if (res.ok) return;
      expect(res.error.code).toBe("DUPLICATE_CATALOG_ID");
    });

    it("returns INVALID_HEAT_LANES for negative or non-finite heat_lanes", () => {
      const badNeg: EquipmentItem[] = [{ ...catalog[0]!, heat_lanes: -1 }];
      const negRes = deriveLoadout(["single_hotplate"], badNeg);
      expect(negRes.ok).toBe(false);
      if (!negRes.ok) expect(negRes.error.code).toBe("INVALID_HEAT_LANES");

      const badNaN: EquipmentItem[] = [{ ...catalog[0]!, heat_lanes: Number.NaN }];
      const nanRes = deriveLoadout(["single_hotplate"], badNaN);
      expect(nanRes.ok).toBe(false);
      if (!nanRes.ok) expect(nanRes.error.code).toBe("INVALID_HEAT_LANES");
    });

    it("returns INVALID_PRICE for negative or non-finite est_price_egp", () => {
      const badPrice: EquipmentItem[] = [{ ...catalog[0]!, est_price_egp: -50 }];
      const negRes = deriveLoadout(["single_hotplate"], badPrice);
      expect(negRes.ok).toBe(false);
      if (!negRes.ok) expect(negRes.error.code).toBe("INVALID_PRICE");

      const badInf: EquipmentItem[] = [{ ...catalog[0]!, est_price_egp: Number.POSITIVE_INFINITY }];
      const infRes = deriveLoadout(["single_hotplate"], badInf);
      expect(infRes.ok).toBe(false);
      if (!infRes.ok) expect(infRes.error.code).toBe("INVALID_PRICE");
    });
  });

  describe("evaluateComponentPlayability", () => {
    const baselineCaps = new Set<Capability>(
      oracle.expected.loadout.capabilities as readonly Capability[],
    );

    it("evaluates every oracle component status, workaround delta, and matched accelerators", () => {
      const evalById = new Map<string, PlayabilityEvaluation>();

      for (const comp of components) {
        const res = evaluateComponentPlayability(comp, baselineCaps);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;

        evalById.set(comp.id, res.value);
        const expectedStatus =
          oracle.expected.component_statuses[
            comp.id as keyof typeof oracle.expected.component_statuses
          ];
        expect(res.value.status).toBe(expectedStatus);
      }

      const baneh = evalById.get("comp_baneh_seared")!;
      expect(baneh.missing_caps).toEqual([]);
      expect(baneh.matched_accelerators).toEqual(["CHOP_MINCE"]);
      expect(baneh.applied_workarounds).toEqual([]);
      expect(baneh.workaround_time_delta_min).toBe(0);

      const kofta = evalById.get("comp_skillet_kofta")!;
      expect(kofta.missing_caps).toEqual(["OVEN_BAKE"]);
      expect(kofta.applied_workarounds).toHaveLength(1);
      expect(kofta.applied_workarounds[0]?.replaces_cap).toBe("OVEN_BAKE");
      expect(kofta.applied_workarounds[0]?.alt_caps).toEqual(["SEAR_SAUTE", "COVERED_SKILLET"]);
      expect(kofta.workaround_time_delta_min).toBe(
        oracle.expected.component_time_deltas.comp_skillet_kofta,
      );
      expect(kofta.matched_accelerators).toEqual(["CHOP_MINCE"]);

      const custard = evalById.get("comp_baked_yogurt_custard")!;
      expect(custard.missing_caps).toEqual(["OVEN_BAKE"]);
      expect(custard.workaround_time_delta_min).toBe(
        oracle.expected.component_time_deltas.comp_baked_yogurt_custard,
      );

      const partial = evalById.get("comp_partial_workaround_grill")!;
      expect(partial.status).toBe("LOCKED");
      expect(partial.missing_caps).toEqual(["BROIL", "OVEN_BAKE"]);
      expect(partial.applied_workarounds).toEqual([]);
      expect(partial.workaround_time_delta_min).toBe(
        oracle.expected.component_time_deltas.comp_partial_workaround_grill,
      );

      const unmet = evalById.get("comp_unmet_workaround_alt")!;
      expect(unmet.status).toBe("LOCKED");
      expect(unmet.missing_caps).toEqual(["OVEN_BAKE"]);
      expect(unmet.applied_workarounds).toEqual([]);

      const tenders = evalById.get("comp_airfry_chicken_tenders")!;
      expect(tenders.status).toBe("LOCKED");
      expect(tenders.missing_caps).toEqual(["CRISP_AIR_FRY", "DRY_CONVECTION"]);
    });

    it("enforces strict no-oven/no-microwave exclusion when workarounds are absent", () => {
      const strictOvenOnly: BatchComponent = {
        id: "comp_strict_oven_roast",
        role: "PROTEIN",
        required_caps: ["OVEN_BAKE"],
        accelerator_caps: [],
        workarounds: [],
        active_prep_min: 10,
        passive_cook_min: 30,
        fridge_life_days: 3,
        freezer_safe: true,
        dish_count: 1,
      };
      const res = evaluateComponentPlayability(strictOvenOnly, baselineCaps);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.value.status).toBe("LOCKED");
      expect(res.value.missing_caps).toEqual(["OVEN_BAKE"]);
    });

    it("picks the first valid declaration-order workaround when multiple match", () => {
      const multiWorkaround: BatchComponent = {
        id: "comp_multi_wa",
        role: "PROTEIN",
        required_caps: ["OVEN_BAKE"],
        accelerator_caps: [],
        workarounds: [
          {
            replaces_cap: "OVEN_BAKE",
            alt_caps: ["SEAR_SAUTE", "COVERED_SKILLET"],
            method_note: "First covered skillet option",
            time_delta_min: 5,
          },
          {
            replaces_cap: "OVEN_BAKE",
            alt_caps: ["BOIL_SIMMER", "DEEP_PAN"],
            method_note: "Second simmer option",
            time_delta_min: 3,
          },
        ],
        active_prep_min: 5,
        passive_cook_min: 10,
        fridge_life_days: 3,
        freezer_safe: true,
        dish_count: 1,
      };
      const res = evaluateComponentPlayability(multiWorkaround, baselineCaps);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.value.status).toBe("WORKAROUND_UNLOCKED");
      expect(res.value.applied_workarounds[0]?.method_note).toBe("First covered skillet option");
      expect(res.value.workaround_time_delta_min).toBe(5);
    });

    it("unlocks zero-capability components even with an empty capability set", () => {
      const zeroCapComp: BatchComponent = {
        id: "comp_no_cook_salad",
        role: "GRAIN",
        required_caps: [],
        accelerator_caps: ["CHOP_MINCE"],
        workarounds: [],
        active_prep_min: 5,
        passive_cook_min: 0,
        fridge_life_days: 3,
        freezer_safe: false,
        dish_count: 1,
      };
      const res = evaluateComponentPlayability(zeroCapComp, new Set());
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.value.status).toBe("UNLOCKED");
      expect(res.value.missing_caps).toEqual([]);
      expect(res.value.matched_accelerators).toEqual([]);
    });

    it("rejects empty workaround alt_caps and non-finite time_delta_min", () => {
      const emptyAlt: BatchComponent = {
        ...components[1]!,
        workarounds: [
          {
            replaces_cap: "OVEN_BAKE",
            alt_caps: [],
            method_note: "Invalid empty alt_caps",
            time_delta_min: 0,
          },
        ],
      };
      const emptyRes = evaluateComponentPlayability(emptyAlt, baselineCaps);
      expect(emptyRes.ok).toBe(false);
      if (!emptyRes.ok) expect(emptyRes.error.code).toBe("EMPTY_ALT_CAPS");

      const badDelta: BatchComponent = {
        ...components[1]!,
        workarounds: [
          {
            replaces_cap: "OVEN_BAKE",
            alt_caps: ["SEAR_SAUTE"],
            method_note: "NaN delta",
            time_delta_min: Number.NaN,
          },
        ],
      };
      const deltaRes = evaluateComponentPlayability(badDelta, baselineCaps);
      expect(deltaRes.ok).toBe(false);
      if (!deltaRes.ok) expect(deltaRes.error.code).toBe("NON_FINITE_NUMBER");
    });
  });

  describe("evaluateMealPlayability & filterPlayableMealIds", () => {
    const baselineCaps = new Set<Capability>(
      oracle.expected.loadout.capabilities as readonly Capability[],
    );

    it("evaluates every oracle meal and guarantees 0% LOCKED meals pass filterPlayableMealIds", () => {
      const mealEvals: PlayabilityEvaluation[] = [];

      for (const meal of meals) {
        const res = evaluateMealPlayability(meal, componentsById, baselineCaps);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;

        mealEvals.push(res.value);
        const expectedStatus =
          oracle.expected.meal_statuses[meal.id as keyof typeof oracle.expected.meal_statuses];
        expect(res.value.status).toBe(expectedStatus);
      }

      const koftaMeal = mealEvals.find((m) => m.target_id === "meal_skillet_kofta_plate")!;
      expect(koftaMeal.workaround_time_delta_min).toBe(6);
      expect(koftaMeal.applied_workarounds).toHaveLength(1);

      const mixedMeal = mealEvals.find((m) => m.target_id === "meal_mixed_skillet_and_hash")!;
      expect(mixedMeal.status).toBe("LOCKED");
      expect(mixedMeal.missing_caps).toEqual(["DRY_CONVECTION", "OVEN_BAKE"]);
      expect(mixedMeal.applied_workarounds).toEqual([]);
      expect(mixedMeal.workaround_time_delta_min).toBe(0);

      expect(filterPlayableMealIds(mealEvals)).toEqual(oracle.expected.playable_meal_ids);
    });

    it("evaluates optional sauce_id and meal-level required_caps", () => {
      const mealWithUnlockedSauce: AssemblyMeal = {
        ...meals[0]!,
        id: "meal_baneh_with_cream_sauce",
        sauce_id: "comp_quraish_tiramisu_cream",
      };
      const okRes = evaluateMealPlayability(mealWithUnlockedSauce, componentsById, baselineCaps);
      expect(okRes.ok).toBe(true);
      if (okRes.ok) expect(okRes.value.status).toBe("UNLOCKED");

      const mealNeedingMicrowave: AssemblyMeal = {
        ...meals[0]!,
        id: "meal_microwave_reheat_bowl",
        required_caps: ["MICROWAVE_REHEAT"],
      };
      const lockedRes = evaluateMealPlayability(mealNeedingMicrowave, componentsById, baselineCaps);
      expect(lockedRes.ok).toBe(true);
      if (lockedRes.ok) {
        expect(lockedRes.value.status).toBe("LOCKED");
        expect(lockedRes.value.missing_caps).toEqual(["MICROWAVE_REHEAT"]);
      }
    });

    it("returns UNKNOWN_COMPONENT_ID when meal references missing component_id or sauce_id", () => {
      const badCompMeal: AssemblyMeal = {
        ...meals[0]!,
        id: "meal_bad_comp",
        component_ids: ["comp_does_not_exist"],
      };
      const res1 = evaluateMealPlayability(badCompMeal, componentsById, baselineCaps);
      expect(res1.ok).toBe(false);
      if (!res1.ok) expect(res1.error.code).toBe("UNKNOWN_COMPONENT_ID");

      const badSauceMeal: AssemblyMeal = {
        ...meals[0]!,
        id: "meal_bad_sauce",
        sauce_id: "sauce_does_not_exist",
      };
      const res2 = evaluateMealPlayability(badSauceMeal, componentsById, baselineCaps);
      expect(res2.ok).toBe(false);
      if (!res2.ok) expect(res2.error.code).toBe("UNKNOWN_COMPONENT_ID");
    });
  });

  describe("computeSingleUpgradePreviews & previewEquipmentUnlock", () => {
    const baselineCaps = new Set<Capability>(
      oracle.expected.loadout.capabilities as readonly Capability[],
    );

    it("groups single-missing-capability LOCKED and WORKAROUND_UNLOCKED components matching oracle", () => {
      const compEvals: PlayabilityEvaluation[] = [];
      for (const comp of components) {
        const res = evaluateComponentPlayability(comp, baselineCaps);
        expect(res.ok).toBe(true);
        if (res.ok) compEvals.push(res.value);
      }

      const previewRes = computeSingleUpgradePreviews(compEvals, catalog, baselineOwnedIds);
      expect(previewRes.ok).toBe(true);
      if (!previewRes.ok) return;

      const actualSummary = previewRes.value.map((p) => ({
        missing_cap: p.missing_cap,
        recommended_equipment_id: p.recommended_equipment?.id ?? null,
        unlocked_target_ids: [...p.unlocked_target_ids],
        workaround_upgrade_ids: [...p.workaround_upgrade_ids],
      }));
      expect(actualSummary).toEqual(oracle.expected.single_upgrade_previews_components);

      const dryConv = previewRes.value.find((p) => p.missing_cap === "DRY_CONVECTION")!;
      expect(dryConv.candidate_equipment_ids).toEqual(["air_fryer", "builtin_oven"]);
    });

    it("tie-breaks same-price unowned equipment by id ascending and handles unprovidable caps", () => {
      const customCatalog: EquipmentItem[] = [
        ...catalog,
        {
          id: "toaster_oven_alpha",
          name: "Toaster Oven Alpha",
          category: "HEAT",
          capabilities: ["DRY_CONVECTION"],
          heat_lanes: 1,
          est_price_egp: 3200,
        },
      ];
      const evals: PlayabilityEvaluation[] = [
        {
          target_id: "comp_crispy_hash_browns",
          status: "LOCKED",
          missing_caps: ["DRY_CONVECTION"],
          applied_workarounds: [],
          matched_accelerators: [],
          workaround_time_delta_min: 0,
        },
        {
          target_id: "comp_pressure_beans",
          status: "LOCKED",
          missing_caps: ["PRESSURE_COOK"],
          applied_workarounds: [],
          matched_accelerators: [],
          workaround_time_delta_min: 0,
        },
      ];
      const res = computeSingleUpgradePreviews(evals, customCatalog, baselineOwnedIds);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      const dryConv = res.value.find((p) => p.missing_cap === "DRY_CONVECTION")!;
      expect(dryConv.recommended_equipment?.id).toBe("air_fryer");

      const pressure = res.value.find((p) => p.missing_cap === "PRESSURE_COOK")!;
      expect(pressure.recommended_equipment).toBeNull();
      expect(pressure.candidate_equipment_ids).toEqual([]);
    });

    it("simulates exact What-If unlocks for air_fryer and builtin_oven", () => {
      const airFryerRes = previewEquipmentUnlock(
        "air_fryer",
        components,
        meals,
        catalog,
        baselineOwnedIds,
      );
      expect(airFryerRes.ok).toBe(true);
      if (airFryerRes.ok) {
        expect(airFryerRes.value.equipment.id).toBe("air_fryer");
        expect(airFryerRes.value.newly_unlocked_component_ids).toEqual(
          oracle.expected.what_if_unlocks.air_fryer.newly_unlocked_component_ids,
        );
        expect(airFryerRes.value.newly_unlocked_meal_ids).toEqual(
          oracle.expected.what_if_unlocks.air_fryer.newly_unlocked_meal_ids,
        );
        expect(airFryerRes.value.upgraded_component_ids).toEqual(
          oracle.expected.what_if_unlocks.air_fryer.upgraded_component_ids,
        );
        expect(airFryerRes.value.upgraded_meal_ids).toEqual(
          oracle.expected.what_if_unlocks.air_fryer.upgraded_meal_ids,
        );
      }

      const ovenRes = previewEquipmentUnlock(
        "builtin_oven",
        components,
        meals,
        catalog,
        baselineOwnedIds,
      );
      expect(ovenRes.ok).toBe(true);
      if (ovenRes.ok) {
        expect(ovenRes.value.equipment.id).toBe("builtin_oven");
        expect(ovenRes.value.newly_unlocked_component_ids).toEqual(
          oracle.expected.what_if_unlocks.builtin_oven.newly_unlocked_component_ids,
        );
        expect(ovenRes.value.newly_unlocked_meal_ids).toEqual(
          oracle.expected.what_if_unlocks.builtin_oven.newly_unlocked_meal_ids,
        );
        expect(ovenRes.value.upgraded_component_ids).toEqual(
          oracle.expected.what_if_unlocks.builtin_oven.upgraded_component_ids,
        );
        expect(ovenRes.value.upgraded_meal_ids).toEqual(
          oracle.expected.what_if_unlocks.builtin_oven.upgraded_meal_ids,
        );
      }
    });

    it("returns empty deltas for already-owned equipment and UNKNOWN_EQUIPMENT_ID for missing IDs", () => {
      const ownedRes = previewEquipmentUnlock(
        "single_hotplate",
        components,
        meals,
        catalog,
        baselineOwnedIds,
      );
      expect(ownedRes.ok).toBe(true);
      if (ownedRes.ok) {
        expect(ownedRes.value.newly_unlocked_component_ids).toEqual([]);
        expect(ownedRes.value.newly_unlocked_meal_ids).toEqual([]);
        expect(ownedRes.value.upgraded_component_ids).toEqual([]);
        expect(ownedRes.value.upgraded_meal_ids).toEqual([]);
        expect(ownedRes.value.accelerated_component_ids).toEqual([]);
      }

      const unknownRes = previewEquipmentUnlock(
        "sous_vide_wand",
        components,
        meals,
        catalog,
        baselineOwnedIds,
      );
      expect(unknownRes.ok).toBe(false);
      if (!unknownRes.ok) expect(unknownRes.error.code).toBe("UNKNOWN_EQUIPMENT_ID");
    });

    it("rejects partial multi-capability workaround alt_caps when only a subset is owned", () => {
      const twoCapAltComponent: BatchComponent = {
        id: "comp_two_cap_alt_wa",
        role: "PROTEIN",
        required_caps: ["OVEN_BAKE"],
        accelerator_caps: [],
        workarounds: [
          {
            replaces_cap: "OVEN_BAKE",
            alt_caps: ["SEAR_SAUTE", "BOIL_WATER_FAST"],
            method_note: "Needs both sear and fast boil",
            time_delta_min: 3,
          },
        ],
        active_prep_min: 5,
        passive_cook_min: 10,
        fridge_life_days: 3,
        freezer_safe: true,
        dish_count: 1,
      };
      const res = evaluateComponentPlayability(twoCapAltComponent, baselineCaps);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.value.status).toBe("LOCKED");
      expect(res.value.applied_workarounds).toEqual([]);
    });

    it("evaluates LOCKED/WORKAROUND_UNLOCKED sauce_id, meal-level workarounds, and matched_accelerators", () => {
      const banehMealRes = evaluateMealPlayability(meals[0]!, componentsById, baselineCaps);
      expect(banehMealRes.ok).toBe(true);
      if (banehMealRes.ok) {
        expect(banehMealRes.value.matched_accelerators).toEqual(["CHOP_MINCE"]);
      }

      const lockedSauceMeal: AssemblyMeal = {
        ...meals[0]!,
        id: "meal_locked_sauce",
        sauce_id: "comp_crispy_hash_browns",
      };
      const lockedSauceRes = evaluateMealPlayability(lockedSauceMeal, componentsById, baselineCaps);
      expect(lockedSauceRes.ok).toBe(true);
      if (lockedSauceRes.ok) {
        expect(lockedSauceRes.value.status).toBe("LOCKED");
        expect(lockedSauceRes.value.missing_caps).toEqual(["DRY_CONVECTION"]);
        expect(lockedSauceRes.value.applied_workarounds).toEqual([]);
      }

      const waSauceComp: BatchComponent = {
        id: "comp_wa_sauce",
        role: "SAUCE",
        required_caps: ["OVEN_BAKE"],
        accelerator_caps: [],
        workarounds: [
          {
            replaces_cap: "OVEN_BAKE",
            alt_caps: ["SEAR_SAUTE", "COVERED_SKILLET"],
            method_note: "Stovetop roasted garlic sauce",
            time_delta_min: 4,
          },
        ],
        active_prep_min: 3,
        passive_cook_min: 5,
        fridge_life_days: 5,
        freezer_safe: false,
        dish_count: 1,
      };
      const extendedMap = new Map(componentsById);
      extendedMap.set(waSauceComp.id, waSauceComp);

      const waSauceMeal: AssemblyMeal = {
        ...meals[0]!,
        id: "meal_wa_sauce",
        sauce_id: waSauceComp.id,
      };
      const waSauceRes = evaluateMealPlayability(waSauceMeal, extendedMap, baselineCaps);
      expect(waSauceRes.ok).toBe(true);
      if (waSauceRes.ok) {
        expect(waSauceRes.value.status).toBe("WORKAROUND_UNLOCKED");
        expect(waSauceRes.value.applied_workarounds).toHaveLength(1);
        expect(waSauceRes.value.workaround_time_delta_min).toBe(4);
      }

      const mealLevelWa: AssemblyMeal = {
        ...meals[0]!,
        id: "meal_level_wa_and_accel",
        required_caps: ["OVEN_BAKE"],
        accelerator_caps: ["WHIP_EMULSIFY"],
        workarounds: [
          {
            replaces_cap: "OVEN_BAKE",
            alt_caps: ["SEAR_SAUTE", "COVERED_SKILLET"],
            method_note: "Covered skillet broil finish",
            time_delta_min: 3,
          },
        ],
      };
      const mealWaRes = evaluateMealPlayability(mealLevelWa, componentsById, baselineCaps);
      expect(mealWaRes.ok).toBe(true);
      if (mealWaRes.ok) {
        expect(mealWaRes.value.status).toBe("WORKAROUND_UNLOCKED");
        expect(mealWaRes.value.applied_workarounds).toHaveLength(1);
        expect(mealWaRes.value.workaround_time_delta_min).toBe(3);
        expect(mealWaRes.value.matched_accelerators).toEqual(["CHOP_MINCE", "WHIP_EMULSIFY"]);
      }
    });

    it("sorts computeSingleUpgradePreviews by count desc, price asc (null last), cap asc, and candidate id asc", () => {
      const reversedCatalog: EquipmentItem[] = [
        ...catalog.filter((c) => baselineOwnedIds.includes(c.id)),
        {
          id: "priceless_pressure",
          name: "Priceless Pressure Pot",
          category: "HEAT",
          capabilities: ["PRESSURE_COOK"],
          heat_lanes: 1,
        },
        {
          id: "zebra_boil_unit",
          name: "Zebra Boil Unit",
          category: "HEAT",
          capabilities: ["BOIL_WATER_FAST"],
          heat_lanes: 1,
          est_price_egp: 650,
        },
        {
          id: "alpha_boil_unit",
          name: "Alpha Boil Unit",
          category: "HEAT",
          capabilities: ["BOIL_WATER_FAST"],
          heat_lanes: 1,
          est_price_egp: 650,
        },
        {
          id: "builtin_oven",
          name: "Full Baking Oven",
          category: "HEAT",
          capabilities: ["OVEN_BAKE", "DRY_CONVECTION"],
          heat_lanes: 1,
          est_price_egp: 14000,
        },
        {
          id: "air_fryer",
          name: "Air Fryer",
          category: "HEAT",
          capabilities: ["DRY_CONVECTION"],
          heat_lanes: 1,
          est_price_egp: 3200,
        },
        {
          id: "microwave",
          name: "Microwave",
          category: "HEAT",
          capabilities: ["MICROWAVE_REHEAT"],
          heat_lanes: 1,
          est_price_egp: 650,
        },
      ];

      const evals: PlayabilityEvaluation[] = [
        {
          target_id: "t_pressure",
          status: "LOCKED",
          missing_caps: ["PRESSURE_COOK"],
          applied_workarounds: [],
          matched_accelerators: [],
          workaround_time_delta_min: 0,
        },
        {
          target_id: "t_dry_1",
          status: "LOCKED",
          missing_caps: ["DRY_CONVECTION"],
          applied_workarounds: [],
          matched_accelerators: [],
          workaround_time_delta_min: 0,
        },
        {
          target_id: "t_dry_2",
          status: "LOCKED",
          missing_caps: ["DRY_CONVECTION"],
          applied_workarounds: [],
          matched_accelerators: [],
          workaround_time_delta_min: 0,
        },
        {
          target_id: "t_micro",
          status: "LOCKED",
          missing_caps: ["MICROWAVE_REHEAT"],
          applied_workarounds: [],
          matched_accelerators: [],
          workaround_time_delta_min: 0,
        },
        {
          target_id: "t_boil",
          status: "LOCKED",
          missing_caps: ["BOIL_WATER_FAST"],
          applied_workarounds: [],
          matched_accelerators: [],
          workaround_time_delta_min: 0,
        },
      ];

      const res = computeSingleUpgradePreviews(evals, reversedCatalog, baselineOwnedIds);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.map((p) => p.missing_cap)).toEqual([
        "DRY_CONVECTION",
        "BOIL_WATER_FAST",
        "MICROWAVE_REHEAT",
        "PRESSURE_COOK",
      ]);
      expect(res.value[0]?.recommended_equipment?.id).toBe("air_fryer");
      expect(res.value[0]?.candidate_equipment_ids).toEqual(["air_fryer", "builtin_oven"]);
      expect(res.value[1]?.recommended_equipment?.id).toBe("alpha_boil_unit");
      expect(res.value[1]?.candidate_equipment_ids).toEqual(["alpha_boil_unit", "zebra_boil_unit"]);
    });

    it("detects accelerated_component_ids and validates targets even when targetEquipmentId is already owned", () => {
      const accelComp: BatchComponent = {
        id: "comp_accel_by_kettle",
        role: "GRAIN",
        required_caps: ["BOIL_SIMMER", "DEEP_PAN"],
        accelerator_caps: ["BOIL_WATER_FAST"],
        workarounds: [],
        active_prep_min: 8,
        passive_cook_min: 12,
        fridge_life_days: 4,
        freezer_safe: true,
        dish_count: 1,
      };
      const accelRes = previewEquipmentUnlock(
        "kettle",
        [...components, accelComp],
        meals,
        catalog,
        baselineOwnedIds,
      );
      expect(accelRes.ok).toBe(true);
      if (accelRes.ok) {
        expect(accelRes.value.accelerated_component_ids).toEqual(["comp_accel_by_kettle"]);
      }

      const badMeal: AssemblyMeal = {
        ...meals[0]!,
        id: "meal_bad_for_owned_preview",
        component_ids: ["comp_missing_x"],
      };
      const invalidOwnedRes = previewEquipmentUnlock(
        "single_hotplate",
        components,
        [...meals, badMeal],
        catalog,
        baselineOwnedIds,
      );
      expect(invalidOwnedRes.ok).toBe(false);
      if (!invalidOwnedRes.ok) expect(invalidOwnedRes.error.code).toBe("UNKNOWN_COMPONENT_ID");
    });
  });
});
