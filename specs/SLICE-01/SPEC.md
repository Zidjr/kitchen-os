# SPEC: SLICE-01 Capability-Based Equipment Loadout, Workarounds & Single-Upgrade Graph

- **Status:** Approved
- **Target Packages:** `packages/food-core`
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "SLICE-01"`

## 1. Outcome & Rationale

Deterministically evaluates what batch components and assembled meals are `UNLOCKED`, `WORKAROUND_UNLOCKED`, or `LOCKED` for a constrained kitchen loadout (default Egypt solo baseline: `single_hotplate`, `deep_nonstick_pan`, `electric_chopper`, `hand_mixer`, `fridge_freezer` — no oven, no microwave), guaranteeing 0% uncookable recipes enter an active plan and powering `+1 Gear` upgrade previews.

## 2. Data Contracts & DTOs (`packages/food-core/src/types.ts`)

- `Capability`: `'SEAR_SAUTE' | 'BOIL_SIMMER' | 'DEEP_PAN' | 'COVERED_SKILLET' | 'CHOP_MINCE' | 'PUREE_SOFT' | 'WHIP_EMULSIFY' | 'SMOOTH_EMULSIFY' | 'REFRIGERATION' | 'FREEZER' | 'OVEN_BAKE' | 'DRY_CONVECTION' | 'CRISP_AIR_FRY' | 'BROIL' | 'MICROWAVE_REHEAT' | 'BOIL_WATER_FAST' | 'PRESSURE_COOK'`
- `EquipmentItem`: `{ id, name, name_ar?, category: 'HEAT' | 'VESSEL' | 'PREP' | 'COLD', capabilities: readonly Capability[], heat_lanes: number, est_price_egp?: number }`
- `Workaround`: `{ replaces_cap: Capability, alt_caps: readonly Capability[], method_note: string, method_note_ar?: string, time_delta_min: number }`
- `BatchComponent` / `AssemblyMeal`: exact fields from `docs/ARCHITECTURE.md` §2 (`AssemblyMeal` supports optional `required_caps`, `accelerator_caps`, `workarounds` defaulting to `[]`).
- `PlayabilityStatus`: `'UNLOCKED' | 'WORKAROUND_UNLOCKED' | 'LOCKED'`
- `PlayabilityEvaluation`: `{ target_id, status, missing_caps, applied_workarounds, matched_accelerators, workaround_time_delta_min }`
- `SingleUpgradePreview`: `{ missing_cap, recommended_equipment, candidate_equipment_ids, unlocked_target_ids, workaround_upgrade_ids }`
- `EquipmentUnlockSimulation`: `{ equipment, newly_unlocked_component_ids, newly_unlocked_meal_ids, upgraded_component_ids, upgraded_meal_ids, accelerated_component_ids }`
- `Result<T, DomainError>`: typed discriminated union (`{ ok: true, value } | { ok: false, error }`).

## 3. Hard Invariants

- **Purity:** `packages/food-core` is 100% pure, deterministic TypeScript (zero DOM, I/O, DB, or `Math.random()`).
- **Zero Uncookable Leak:** `filterPlayableMealIds()` never returns any meal whose status is `'LOCKED'`.
- **Capability Subset Rule:** `no_oven` / `no_microwave` are modeled strictly by absence of `OVEN_BAKE` / `MICROWAVE_REHEAT` from `user_caps`. `UNLOCKED` iff `missing_caps.length === 0`; `WORKAROUND_UNLOCKED` iff `missing_caps.length > 0` and every cap in `missing_caps` has a workaround in `workarounds` whose `alt_caps ⊆ user_caps` (first valid declaration-order match); else `LOCKED`.
- **Meal Composition Rule:** An `AssemblyMeal` is `LOCKED` if any referenced component, optional `sauce_id`, or meal-level requirement is `LOCKED`; `WORKAROUND_UNLOCKED` if none is `LOCKED` and >=1 uses a workaround; else `UNLOCKED`. `missing_caps` is the sorted deduplicated union of `required_caps \ user_caps` across the meal and its components.
- **Upgrade Graph Rule:** `computeSingleUpgradePreviews()` groups items where `missing_caps.length === 1` into `unlocked_target_ids` (if `LOCKED`) or `workaround_upgrade_ids` (if `WORKAROUND_UNLOCKED`), mapping each `missing_cap` to the lowest-cost unowned `EquipmentItem` (`est_price_egp` asc, tie-break `id` asc), and sorts previews by `unlocked_target_ids.length` desc, then `recommended_equipment.est_price_egp` asc (null last), then `missing_cap` asc.

## 4. Explicit Non-Goals & Do-Not-Touch Boundaries

- Do NOT implement boredom decay (`SLICE-02`), macro/EGP economics (`SLICE-03`), two-wave scheduling or single-burner timelines (`SLICE-04`), or UI/storage code.
- Do NOT edit `fixtures/**`.

## 5. Edge Cases & Failure Modes

| Case                 | Input Condition                                        | Required Behavior                                                    |
| :------------------- | :----------------------------------------------------- | :------------------------------------------------------------------- |
| Unknown Equipment    | `owned_equipment_ids` contains unknown ID              | Return `Err('UNKNOWN_EQUIPMENT_ID')`                                 |
| Duplicate Catalog ID | Two `EquipmentItem`s share `id`                        | Return `Err('DUPLICATE_CATALOG_ID')`                                 |
| Unknown Component    | Meal references missing `component_id` or `sauce_id`   | Return `Err('UNKNOWN_COMPONENT_ID')`                                 |
| Invalid Workaround   | `alt_caps.length === 0` or non-finite `time_delta_min` | Return `Err('EMPTY_ALT_CAPS' / 'NON_FINITE_NUMBER')`                 |
| Invalid Numerics     | Negative/non-finite `heat_lanes` or `est_price_egp`    | Return `Err('INVALID_HEAT_LANES' / 'INVALID_PRICE')`                 |
| Duplicate Owned IDs  | Same owned ID listed twice                             | Idempotent `capabilities` and deduplicated `total_heat_lanes`        |
| Empty Loadout        | `owned_equipment_ids: []`                              | `capabilities: []`, `total_heat_lanes: 0`, only 0-cap targets unlock |

## 6. Testable Acceptance Criteria

- **AC-1:** Given `fixtures/SLICE-01/oracle.json`, `deriveLoadout`, `evaluateComponentPlayability`, `evaluateMealPlayability`, `filterPlayableMealIds`, `computeSingleUpgradePreviews`, and `previewEquipmentUnlock` match every golden expectation exactly.
- **AC-2:** All malformed/degenerate inputs in Section 5 return typed `Err(...)` without throwing.
- **AC-3:** Perturbing the oven-absence gate in a fault-injection check turns the test suite red.

## 7. Verification Commands

- `pnpm --filter food-core test src/equipment.test.ts`
- `pnpm -r typecheck && pnpm -r lint`
