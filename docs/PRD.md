# PRD: Kitchen OS (Module 01 — Gamified, Equipment-Aware Food System)

## 1. Product Objective & Market Opportunity

Build an offline-first, gamified meal-planning PWA designed for solo, budget-conscious, high-protein home cooks operating in constrained kitchens (e.g., single electric hotplate, deep non-stick pan, electric chopper, hand mixer—no oven, no microwave).

Following the 2025–2026 shutdowns of PlateJoy, Mealime, and Ollie—and Paprika's shift to annual subscriptions—no cross-platform web app unifies strict equipment gating, two-wave component batching, emerging-market protein economics, sensory anti-boredom scheduling, and planned daily protein desserts.

## 2. Target User & Baseline Constraints

- **Primary Persona:** Solo cook targeting 120–140g protein/day with low dietary fat on a tight local budget (Egypt/MENA default in EGP, configurable to USD/EUR), willing to cook 1–2 batch sessions/week (45–90 min each) but requiring <=10 min assembly on weekdays.
- **Economic Reality (Egypt Baseline):** Hitting 130g protein/day on boneless chicken breast (baneh, ~215 EGP/kg midpoint) alone costs ~3,727 EGP/month. The planner must natively compose a blended low-fat protein portfolio combining loose/packaged Quraish cheese (~85–160 EGP/kg vs. 188–213 EGP/kg Greek yogurt), dry fava beans (foul, ~7.24 EGP/30g protein), dry lentils (adas, ~8.17 EGP/30g protein), value shredded tuna (18–24 EGP/140g), eggs, and chicken breast as anchor dinners.
- **Hardware Reality:** Single heat lane (`single_hotplate`), `deep_nonstick_pan`, `electric_chopper`, `hand_mixer`; strict exclusion of oven and microwave steps unless a verified covered-pan or no-bake workaround exists.

## 3. Core MVP Features & Falsifiable Acceptance Criteria

### F1. Interactive Kitchen Loadout & Upgrade Previewer ("Gear Locker")

- 60-second onboarding grid across Heat Sources, Cookware, and Prep Tools.
- Every component/recipe evaluates to `UNLOCKED` (100% owned capabilities), `WORKAROUND_UNLOCKED` (auto-applies tested covered-skillet or no-bake workaround), or `LOCKED (+1 Gear)`.
- Tapping any unowned appliance opens a What-If Unlock Drawer displaying exact unlocked recipe counts.
- **AC:** 0% uncookable recipes may ever enter an active weekly plan.

### F2. Two-Wave Component Batch Scheduler (Anti-Boredom Engine)

- Splits the week into **Wave A (Days 1–3)** and **Wave B (Days 4–7)** so no refrigerated cooked protein exceeds its `fridge_life_days` (3 days poultry/fish; 4 days legumes/grains/hard-boiled eggs; 5 days sealed sauces).
- Generates 14 main meals + 7 daily desserts from 2 prep sessions/week (1–2 neutral cooked proteins, 1 grain, 3 distinct sauces per wave + 1 no-cook plate + 1 Flex Meal).
- Enforces circadian variety (1–2 repeatable breakfasts; high variety on dinners/weekends), >=3 within-meal sensory contrasts per assembled plate, and a hard >=10-day cooldown on exact dinner repeats plus zero consecutive-day flavor repeats.
- Includes a **Low Battery Today** one-tap escape hatch swapping tonight's dinner to a <=5-min No-Chop plate (or Flex/Takeout) and shifting unused prepped components +24h (flagging freeze prompts if nearing expiry).
- **AC:** End-to-end weekly plan confirmation completes in <3 minutes; simulated dinner boredom penalty stays <0.50 across Days 1–7; weekday assembly stays <=10 min and <=1 pan + 1 bowl (`dish_count <= 2`).

### F3. Budget-First Protein Optimizer & Package-Overlap Shopping List

- Minimizes composite score across weekly cost, perishable retail package waste (with +/-10g realism tolerance), boredom penalty, and macro deviation in <200ms.
- Outputs a single aisle-grouped checklist with Pre-Shop Cross-Off and a Waste-Avoided / Budget Delta header.
- Swapping a meal ranks replacements by minimal marginal grocery delta.
- **AC:** 100% of perishable produce and dairy items on the shopping list map to >=2 meal uses (or 1 exact retail pack size).

### F4. First-Class Daily Protein Dessert Slot

- Pre-schedules a daily high-protein, low-fat, no-bake dessert (default: 150–300 kcal, >=20g protein, <=6g fat, <=5 min prep; e.g., whipped Quraish/yogurt protein tiramisu) inside daily macro targets (configurable morning or evening).
- Visually highlights as main meals are checked off to reinforce planned hedonic reward without diet guilt.

### F5. Mastery Progression, Forgiving Weekly Streaks & Full Data Export

- **Weekly Prep Streaks:** Triggered by >=1 batch session/week, with 1 free monthly Streak Freeze and a **Zen Mode** toggle hiding all streaks.
- **Base & Sauce Mastery (Levels 1–3):** Cooking a base 3 times promotes it to "Mastered," unlocking condensed Pro Card instructions and calibrated prep times.
- **Zero Lock-In:** One-click JSON and Markdown export of recipes, plans, and profile from Day 1.

## 4. Explicit Anti-Features (Hard Non-Goals)

1. **No Manual Calorie/Barcode Journaling:** Tapping "Ate This" auto-logs planned macros; zero manual food diary typing.
2. **No Exact Gram-Level Pantry Tracking:** Only fast Pre-Shop Cross-Off and binary spice/oil toggles.
3. **No Moralized "Health Scores" or Food Shaming:** Display neutral numbers (g protein, g fat, EGP, active minutes) only.
4. **No Retailer-Locked Cart APIs in MVP:** Store-agnostic offline checklists with editable local EGP unit prices.
5. **No Punitive RPG Mechanics or Competitive Leaderboards:** Zero HP damage, avatar penalties, noisy badges, or public calorie/streak leaderboards.

## 5. Non-Functional & UX Requirements

- **Offline-First PWA:** Active week plan, step-by-step batch mode, and shopping list cached in IndexedDB.
- **Wake-Locked Batch Mode:** Uses the Screen Wake Lock Web API (with `visibilitychange` reacquisition and graceful fallback) to display sequential single-burner tasks (interleaving zero-heat chopping/whipping during passive simmer windows, ordered "Worst Task First").
- **Tactile Culinary Workbench Aesthetic:** Warm, adult-friendly interface governed strictly by W3C 2025.10 semantic design tokens (`design/tokens.json`), hiding dense charts from the default Today Command View.
- **Language:** Code/specs in concise English; UI copy, recipe cards, and grocery lists support clear Arabic (Egyptian-friendly) with EGP defaults alongside English.

## 6. Milestone Roadmap

- **M1 (Core Engine):** `food-core` pure TypeScript domain solvers + external numerical/scheduling oracles (`SLICE-01` to `SLICE-04`).
- **M2 (Persistence & Content):** IndexedDB storage adapter, JSON/MD export, and local cookbook/YouTube/Deep Research ingestion pipeline (`SLICE-05`, `SLICE-06`).
- **M3 (Tactile Workbench PWA):** Design token system + Today View, Gear Locker, Lock & Shuffle Planner, Wake-Locked Batch Mode, and Grocery Checklist (`SLICE-07` to `SLICE-10`).
