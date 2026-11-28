---
trigger: model_decision
description: "Apply whenever authoring, auditing, or importing recipes, ingredients, batch components, or weekly meal schedules for Kitchen OS."
---

# Kitchen OS Domain & Culinary Invariants

- **Default Hardware Loadout (Strict Gating):** Target kitchen owns `single_hotplate` (`heat_lanes: 1`), `deep_nonstick_pan`, `electric_chopper`, `hand_mixer`, and `fridge_freezer` — **NO oven** and **NO microwave**.
  - **Why:** Guarantees `0%` uncookable recipes enter an active weekly plan (`docs/PRD.md` F1).
- **Mandatory Workaround Contract:** Never permit an `OVEN_BAKE`, `DRY_CONVECTION`, `BROIL`, or `MICROWAVE_REHEAT` step unless the component/meal declares an explicit `Workaround` (`replaces_cap`, `alt_caps` subset of owned caps, `method_note`, `method_note_ar`, `time_delta_min`) tested for covered-pan stovetop or no-bake execution.
  - **Why:** Unverified oven/microwave instructions break real-world execution in constrained kitchens.
- **Fridge Shelf-Life & Two-Wave Partitioning:** Enforce `fridge_life_days` caps (poultry/fish `<=3` days, legumes/grains/hard-boiled eggs `<=4` days, sealed sauces `<=5` days) by splitting weeks into **Wave A (Days 1–3)** and **Wave B (Days 4–7)**.
  - **Why:** Eliminates Day 3–4 leftover spoilage and texture decay (`docs/PRD.md` F2).
- **Sensory Anti-Boredom & Assembly Caps:** Ensure `>=3` within-meal sensory contrasts (`sensory_contrasts_count >= 3`), hard `>=10`-day dinner exact-repeat cooldown, zero consecutive-day savory flavor repeats, weekday `assembly_min <= 10`, and `dish_count <= 2`.
  - **Why:** Prevents flavor fatigue and cleanup friction on weeknights (`docs/PRD.md` F2).
- **Egypt Nov-2026 Blended Protein Economics:** Meet `120–140g` daily protein floor with low dietary fat and budget discipline by blending Quraish cheese (`85–130 EGP/kg`), dry foul (`63 EGP/kg`), dry lentils (`67 EGP/kg`), value shredded tuna (`150 EGP/kg`), eggs (`~88.34 EGP/kg`), and chicken breast baneh anchors (`215 EGP/kg`). Pair produce/dairy across `>=2` uses or `1` exact pack (`±10g` tolerance).
  - **Why:** Cuts monthly cost sharply vs chicken-only plans (`~3,727 EGP/mo`) while minimizing package waste (`docs/PRD.md` F3).
- **First-Class Daily Protein Dessert Slot:** Include a scheduled daily no-bake protein dessert (`150–300 kcal`, `>=20g` protein, `<=6g` fat, `<=5` min prep, e.g., chopper/mixer Quraish+yogurt protein tiramisu) within daily targets.
  - **Why:** Channels daily sweet cravings productively inside macro targets without guilt (`docs/PRD.md` F4).
