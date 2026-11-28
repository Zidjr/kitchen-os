# Egypt Nov-2026 Blended Protein Staples & Tiramisu Rules

Synced with canonical `EGYPT_NOV_2026_STAPLE_CATALOG` in `packages/food-core/src/economics.ts` (`tolerance_g = 10` g per-use default, currency `EGP`).

## Canonical Staple Economics Table

| Canonical `id` | English / Arabic | Aisle / Shelf | `std_pack_g` | Price (`EGP/kg`) | Protein / 100g | Fat / 100g | Kcal / 100g | Cost / 30g P (`EGP`) |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `ing_foul_dry` | Dry Fava Beans (Foul) / فول تدميس جاف | `PANTRY_DRY_GOODS` / `STABLE` | 500 | 63.00 | 26.1g | 1.5g | 341 | ~7.24 |
| `ing_lentils_dry` | Dry Red Lentils (Adas) / عدس أصفر جاف | `PANTRY_DRY_GOODS` / `STABLE` | 500 | 67.00 | 24.6g | 1.1g | 352 | ~8.17 |
| `ing_quraish_loose` | Loose Quraish Cheese / جبنة قريش سايبة | `DAIRY_AND_EGGS` / `PERISHABLE` | 250 | 85.00 | 17.0g | 1.5g | 98 | 15.00 |
| `ing_quraish_tub` | Packaged Quraish Cheese (250g tub) / جبنة قريش علبة ٢٥٠ جم | `DAIRY_AND_EGGS` / `PERISHABLE` | 250 | 130.00 | 17.0g | 1.5g | 98 | ~22.94 |
| `ing_tuna_shredded` | Value Shredded Tuna (140g) / تونة مفتتة علبة ١٤٠ جم | `PANTRY_DRY_GOODS` / `STABLE` | 140 | 150.00 | 21.0g | 1.0g | 100 | ~21.43 |
| `ing_eggs_carton` | Eggs (30-Egg Carton) / بيض (طبق ٣٠ بيضة) | `DAIRY_AND_EGGS` / `PERISHABLE` | 1500 | 88.34 | 12.6g | 9.5g | 143 | ~21.03 |
| `ing_chicken_breast_baneh` | Boneless Chicken Breast (Baneh) / صدور دجاج مخلية (بانية) | `MEAT_POULTRY_FISH` / `PERISHABLE` | 500 | 215.00 | 22.5g | 2.6g | 120 | ~28.67 |
| `ing_greek_yogurt` | Branded Greek Yogurt (170g cup) / زبادي يوناني علبة ١٧٠ جم | `DAIRY_AND_EGGS` / `PERISHABLE` | 170 | 200.00 | 9.0g | 2.0g | 75 | ~66.67 |

## Common Pantry Additions (Ingest Reference)

- **Skim / Low-Fat Milk (حليب خالي الدسم):** `DAIRY_AND_EGGS`, `PERISHABLE`, `std_pack_g: 1000`, `45 EGP/kg`, `3.4g P / 0.2g F / 35 kcal` per 100g.
- **Rolled Oats (شوفان كامل):** `PANTRY_DRY_GOODS`, `STABLE`, `std_pack_g: 500`, `90 EGP/kg`, `13.5g P / 6.5g F / 379 kcal` per 100g.
- **Puffed Rice Cakes (كيك أرز مقرمش):** `PANTRY_DRY_GOODS`, `STABLE`, `std_pack_g: 130`, `185 EGP/kg`, `8.0g P / 2.8g F / 387 kcal` per 100g.
- **Unsweetened Cocoa + Instant Espresso:** `PANTRY_DRY_GOODS` / `SPICES_AND_OILS`, `STABLE` — track calorie-bearing cocoa (`5g–8g`) if significant; binary spices/instant coffee excluded from gram bloat.

## Chopper / Hand-Mixer Protein Tiramisu Rules

1. **Zero Mascarpone / Zero Heavy Cream:** Replace mascarpone with blended **Quraish Cheese (`120–150g`) + Greek Yogurt (`70–90g`)** (`>=20g` protein, `<=4g` fat) to capture velvety aeration at <1/3 the EGP cost of yogurt alone.
2. **Smoothness Gate (`electric_chopper` + `hand_mixer`):** Always run a two-step cold mechanical emulsion (`CHOP_MINCE` 45s to dissolve Quraish curds cleanly, then `WHIP_EMULSIFY` 60s with zero-cal sweetener + vanilla + instant espresso) so there is zero grainy mouthfeel.
3. **Cold Assembly & Contrast:** Dip puffed rice cakes (`1–2` cakes, `~9–18g`) or soaked oat base in cold brewed coffee (`>=3` sensory contrasts: crisp dipped base + cool aerated cream + bitter cocoa dust), chill or serve immediately within `<=5 min`, targeting `150–300 kcal`, `>=20g P`, `<=6g F`.
4. **No-Bake Hardware Safety:** Require `CHOP_MINCE`, `WHIP_EMULSIFY`, and `REFRIGERATION` (`heat_lanes: 0`); never require oven sponge baking.
