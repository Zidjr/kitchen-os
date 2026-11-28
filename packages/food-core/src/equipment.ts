import {
  err,
  ok,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
  type DerivedLoadout,
  type EquipmentItem,
  type EquipmentUnlockSimulation,
  type PlayabilityEvaluation,
  type PlayabilityStatus,
  type Result,
  type SingleUpgradePreview,
  type Workaround,
} from "./types.js";

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function uniqueSortedCaps(caps: Iterable<Capability>): readonly Capability[] {
  return [...new Set(caps)].sort(compareStrings);
}

function validateCatalog(
  catalog: readonly EquipmentItem[],
): Result<ReadonlyMap<string, EquipmentItem>> {
  const byId = new Map<string, EquipmentItem>();

  for (const item of catalog) {
    if (byId.has(item.id)) {
      return err("DUPLICATE_CATALOG_ID", `Duplicate equipment id "${item.id}" in catalog`, {
        equipment_id: item.id,
      });
    }
    if (
      !Number.isFinite(item.heat_lanes) ||
      !Number.isInteger(item.heat_lanes) ||
      item.heat_lanes < 0
    ) {
      return err(
        "INVALID_HEAT_LANES",
        `Equipment "${item.id}" heat_lanes must be a finite integer >= 0`,
        { equipment_id: item.id },
      );
    }
    if (
      item.est_price_egp !== undefined &&
      (!Number.isFinite(item.est_price_egp) || item.est_price_egp < 0)
    ) {
      return err("INVALID_PRICE", `Equipment "${item.id}" est_price_egp must be finite and >= 0`, {
        equipment_id: item.id,
      });
    }
    byId.set(item.id, item);
  }

  return ok(byId);
}

function evaluateRequirements(
  targetId: string,
  requiredCaps: readonly Capability[],
  acceleratorCaps: readonly Capability[],
  workarounds: readonly Workaround[],
  userCaps: ReadonlySet<Capability>,
): Result<PlayabilityEvaluation> {
  for (const wa of workarounds) {
    if (wa.alt_caps.length === 0) {
      return err("EMPTY_ALT_CAPS", `Workaround for "${targetId}" must specify alt_caps`, {
        target_id: targetId,
        replaces_cap: wa.replaces_cap,
      });
    }
    if (!Number.isFinite(wa.time_delta_min)) {
      return err(
        "NON_FINITE_NUMBER",
        `Workaround time_delta_min for "${targetId}" must be finite`,
        { target_id: targetId, replaces_cap: wa.replaces_cap },
      );
    }
  }

  const missingCaps = uniqueSortedCaps(requiredCaps.filter((cap) => !userCaps.has(cap)));
  const matchedAccelerators = uniqueSortedCaps(acceleratorCaps.filter((cap) => userCaps.has(cap)));

  if (missingCaps.length === 0) {
    return ok({
      target_id: targetId,
      status: "UNLOCKED",
      missing_caps: [],
      applied_workarounds: [],
      matched_accelerators: matchedAccelerators,
      workaround_time_delta_min: 0,
    });
  }

  const appliedWorkarounds: Workaround[] = [];
  let timeDeltaSum = 0;

  for (const missingCap of missingCaps) {
    const match = workarounds.find(
      (wa) => wa.replaces_cap === missingCap && wa.alt_caps.every((ac) => userCaps.has(ac)),
    );
    if (!match) {
      return ok({
        target_id: targetId,
        status: "LOCKED",
        missing_caps: missingCaps,
        applied_workarounds: [],
        matched_accelerators: matchedAccelerators,
        workaround_time_delta_min: 0,
      });
    }
    appliedWorkarounds.push(match);
    timeDeltaSum += match.time_delta_min;
  }

  return ok({
    target_id: targetId,
    status: "WORKAROUND_UNLOCKED",
    missing_caps: missingCaps,
    applied_workarounds: appliedWorkarounds,
    matched_accelerators: matchedAccelerators,
    workaround_time_delta_min: timeDeltaSum,
  });
}

/**
 * Derives deduplicated owned equipment IDs, unioned capabilities, and total heat lanes.
 */
export function deriveLoadout(
  ownedEquipmentIds: readonly string[],
  catalog: readonly EquipmentItem[],
): Result<DerivedLoadout> {
  const catalogRes = validateCatalog(catalog);
  if (!catalogRes.ok) return catalogRes;
  const byId = catalogRes.value;

  const dedupedIds: string[] = [];
  const seen = new Set<string>();
  const capabilities = new Set<Capability>();
  let totalHeatLanes = 0;

  for (const id of ownedEquipmentIds) {
    const item = byId.get(id);
    if (!item) {
      return err("UNKNOWN_EQUIPMENT_ID", `Unknown equipment id "${id}"`, { equipment_id: id });
    }
    if (seen.has(id)) continue;

    seen.add(id);
    dedupedIds.push(id);
    totalHeatLanes += item.heat_lanes;
    for (const cap of item.capabilities) {
      capabilities.add(cap);
    }
  }

  return ok({
    owned_equipment_ids: dedupedIds,
    capabilities: uniqueSortedCaps(capabilities),
    total_heat_lanes: totalHeatLanes,
  });
}

/**
 * Evaluates whether a batch component is UNLOCKED, WORKAROUND_UNLOCKED, or LOCKED.
 */
export function evaluateComponentPlayability(
  component: BatchComponent,
  userCaps: ReadonlySet<Capability>,
): Result<PlayabilityEvaluation> {
  return evaluateRequirements(
    component.id,
    component.required_caps,
    component.accelerator_caps,
    component.workarounds,
    userCaps,
  );
}

/**
 * Evaluates an assembled meal by combining all referenced components, optional sauce, and meal-level requirements.
 */
export function evaluateMealPlayability(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  userCaps: ReadonlySet<Capability>,
): Result<PlayabilityEvaluation> {
  const partEvaluations: PlayabilityEvaluation[] = [];
  const seenComponentIds = new Set<string>();
  const refIds =
    meal.sauce_id !== undefined ? [...meal.component_ids, meal.sauce_id] : meal.component_ids;

  for (const compId of refIds) {
    if (seenComponentIds.has(compId)) continue;
    seenComponentIds.add(compId);

    const comp = componentsById.get(compId);
    if (!comp) {
      return err(
        "UNKNOWN_COMPONENT_ID",
        `Meal "${meal.id}" references unknown component "${compId}"`,
        {
          meal_id: meal.id,
          component_id: compId,
        },
      );
    }
    const compEval = evaluateComponentPlayability(comp, userCaps);
    if (!compEval.ok) return compEval;
    partEvaluations.push(compEval.value);
  }

  const mealOwnEval = evaluateRequirements(
    meal.id,
    meal.required_caps ?? [],
    meal.accelerator_caps ?? [],
    meal.workarounds ?? [],
    userCaps,
  );
  if (!mealOwnEval.ok) return mealOwnEval;
  partEvaluations.push(mealOwnEval.value);

  const missingCaps = uniqueSortedCaps(partEvaluations.flatMap((p) => p.missing_caps));
  const matchedAccelerators = uniqueSortedCaps(
    partEvaluations.flatMap((p) => p.matched_accelerators),
  );

  let status: PlayabilityStatus = "UNLOCKED";
  if (partEvaluations.some((p) => p.status === "LOCKED")) {
    status = "LOCKED";
  } else if (partEvaluations.some((p) => p.status === "WORKAROUND_UNLOCKED")) {
    status = "WORKAROUND_UNLOCKED";
  }

  if (status === "LOCKED") {
    return ok({
      target_id: meal.id,
      status,
      missing_caps: missingCaps,
      applied_workarounds: [],
      matched_accelerators: matchedAccelerators,
      workaround_time_delta_min: 0,
    });
  }

  const appliedWorkarounds = partEvaluations.flatMap((p) => p.applied_workarounds);
  const workaroundTimeDelta = partEvaluations.reduce(
    (sum, p) => sum + p.workaround_time_delta_min,
    0,
  );

  return ok({
    target_id: meal.id,
    status,
    missing_caps: missingCaps,
    applied_workarounds: appliedWorkarounds,
    matched_accelerators: matchedAccelerators,
    workaround_time_delta_min: workaroundTimeDelta,
  });
}

/**
 * Guarantees 0% LOCKED recipes pass into active scheduling pools.
 */
export function filterPlayableMealIds(
  evaluations: readonly PlayabilityEvaluation[],
): readonly string[] {
  return evaluations.filter((e) => e.status !== "LOCKED").map((e) => e.target_id);
}

/**
 * Groups targets with exactly one missing capability into +1 Gear unlock & optional workaround-upgrade previews.
 */
export function computeSingleUpgradePreviews(
  evaluations: readonly PlayabilityEvaluation[],
  catalog: readonly EquipmentItem[],
  ownedEquipmentIds: readonly string[],
): Result<readonly SingleUpgradePreview[]> {
  const loadoutRes = deriveLoadout(ownedEquipmentIds, catalog);
  if (!loadoutRes.ok) return loadoutRes;
  const ownedSet = new Set(loadoutRes.value.owned_equipment_ids);

  const lockedByCap = new Map<Capability, string[]>();
  const workaroundByCap = new Map<Capability, string[]>();

  for (const ev of evaluations) {
    if (ev.missing_caps.length !== 1) continue;
    const cap = ev.missing_caps[0]!;
    if (ev.status === "LOCKED") {
      const list = lockedByCap.get(cap) ?? [];
      list.push(ev.target_id);
      lockedByCap.set(cap, list);
    } else if (ev.status === "WORKAROUND_UNLOCKED") {
      const list = workaroundByCap.get(cap) ?? [];
      list.push(ev.target_id);
      workaroundByCap.set(cap, list);
    }
  }

  const allCaps = uniqueSortedCaps([...lockedByCap.keys(), ...workaroundByCap.keys()]);
  const previews: SingleUpgradePreview[] = [];

  for (const cap of allCaps) {
    const candidates = catalog
      .filter((item) => !ownedSet.has(item.id) && item.capabilities.includes(cap))
      .sort((a, b) => {
        const priceA = a.est_price_egp ?? Number.POSITIVE_INFINITY;
        const priceB = b.est_price_egp ?? Number.POSITIVE_INFINITY;
        if (priceA !== priceB) return priceA - priceB;
        return compareStrings(a.id, b.id);
      });

    previews.push({
      missing_cap: cap,
      recommended_equipment: candidates[0] ?? null,
      candidate_equipment_ids: candidates.map((c) => c.id),
      unlocked_target_ids: [...(lockedByCap.get(cap) ?? [])].sort(compareStrings),
      workaround_upgrade_ids: [...(workaroundByCap.get(cap) ?? [])].sort(compareStrings),
    });
  }

  previews.sort((a, b) => {
    const countDiff = b.unlocked_target_ids.length - a.unlocked_target_ids.length;
    if (countDiff !== 0) return countDiff;
    const priceA = a.recommended_equipment?.est_price_egp ?? Number.POSITIVE_INFINITY;
    const priceB = b.recommended_equipment?.est_price_egp ?? Number.POSITIVE_INFINITY;
    if (priceA !== priceB) return priceA - priceB;
    return compareStrings(a.missing_cap, b.missing_cap);
  });

  return ok(previews);
}

function evaluateCatalogTargets(
  components: readonly BatchComponent[],
  meals: readonly AssemblyMeal[],
  caps: ReadonlySet<Capability>,
): Result<{
  readonly componentEvals: ReadonlyMap<string, PlayabilityEvaluation>;
  readonly mealEvals: ReadonlyMap<string, PlayabilityEvaluation>;
}> {
  const componentsById = new Map<string, BatchComponent>(components.map((c) => [c.id, c]));
  const componentEvals = new Map<string, PlayabilityEvaluation>();
  for (const comp of components) {
    const res = evaluateComponentPlayability(comp, caps);
    if (!res.ok) return res;
    componentEvals.set(comp.id, res.value);
  }

  const mealEvals = new Map<string, PlayabilityEvaluation>();
  for (const meal of meals) {
    const res = evaluateMealPlayability(meal, componentsById, caps);
    if (!res.ok) return res;
    mealEvals.set(meal.id, res.value);
  }

  return ok({ componentEvals, mealEvals });
}

/**
 * Simulates equipping a candidate appliance for the What-If Unlock Drawer.
 */
export function previewEquipmentUnlock(
  targetEquipmentId: string,
  components: readonly BatchComponent[],
  meals: readonly AssemblyMeal[],
  catalog: readonly EquipmentItem[],
  ownedEquipmentIds: readonly string[],
): Result<EquipmentUnlockSimulation> {
  const catalogRes = validateCatalog(catalog);
  if (!catalogRes.ok) return catalogRes;
  const targetEquipment = catalogRes.value.get(targetEquipmentId);
  if (!targetEquipment) {
    return err("UNKNOWN_EQUIPMENT_ID", `Unknown equipment id "${targetEquipmentId}"`, {
      equipment_id: targetEquipmentId,
    });
  }

  const loadoutRes = deriveLoadout(ownedEquipmentIds, catalog);
  if (!loadoutRes.ok) return loadoutRes;

  const baseCaps = new Set<Capability>(loadoutRes.value.capabilities);
  const beforeRes = evaluateCatalogTargets(components, meals, baseCaps);
  if (!beforeRes.ok) return beforeRes;

  if (loadoutRes.value.owned_equipment_ids.includes(targetEquipmentId)) {
    return ok({
      equipment: targetEquipment,
      newly_unlocked_component_ids: [],
      newly_unlocked_meal_ids: [],
      upgraded_component_ids: [],
      upgraded_meal_ids: [],
      accelerated_component_ids: [],
    });
  }

  const nextCaps = new Set<Capability>([...baseCaps, ...targetEquipment.capabilities]);
  const afterRes = evaluateCatalogTargets(components, meals, nextCaps);
  if (!afterRes.ok) return afterRes;

  const newlyUnlockedComponents: string[] = [];
  const upgradedComponents: string[] = [];
  const acceleratedComponents: string[] = [];

  for (const [id, before] of beforeRes.value.componentEvals) {
    const after = afterRes.value.componentEvals.get(id)!;
    if (before.status === "LOCKED" && after.status !== "LOCKED") {
      newlyUnlockedComponents.push(id);
    } else if (before.status === "WORKAROUND_UNLOCKED" && after.status === "UNLOCKED") {
      upgradedComponents.push(id);
    }
    if (
      before.status !== "LOCKED" &&
      after.matched_accelerators.length > before.matched_accelerators.length
    ) {
      acceleratedComponents.push(id);
    }
  }

  const newlyUnlockedMeals: string[] = [];
  const upgradedMeals: string[] = [];

  for (const [id, before] of beforeRes.value.mealEvals) {
    const after = afterRes.value.mealEvals.get(id)!;
    if (before.status === "LOCKED" && after.status !== "LOCKED") {
      newlyUnlockedMeals.push(id);
    } else if (before.status === "WORKAROUND_UNLOCKED" && after.status === "UNLOCKED") {
      upgradedMeals.push(id);
    }
  }

  return ok({
    equipment: targetEquipment,
    newly_unlocked_component_ids: newlyUnlockedComponents.sort(compareStrings),
    newly_unlocked_meal_ids: newlyUnlockedMeals.sort(compareStrings),
    upgraded_component_ids: upgradedComponents.sort(compareStrings),
    upgraded_meal_ids: upgradedMeals.sort(compareStrings),
    accelerated_component_ids: acceleratedComponents.sort(compareStrings),
  });
}
