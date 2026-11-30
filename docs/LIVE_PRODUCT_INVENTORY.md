# Kitchen OS — Live Product & Feature Inventory

> **Audit Scope:** Ground-truth inventory of what is implemented and runnable in the current codebase (`packages/food-core/src/`, `packages/storage-local/src/`, `packages/ingest-tools/`, and `packages/ui-app/`). Unimplemented roadmap items and out-of-scope features are explicitly excluded from Sections 1–5 and documented honestly in Section 6.

---

## 1. Live Navigation & Screens

Kitchen OS is a single-page React + Vite PWA routed via URL query parameters (`?view=today|planner|codex|gear|batch|specimen`, `?lang=en|ar`, `?theme=daylight|evening` [also accepts `light|dark`], and `?day=0..6` on the Today view) defined in `packages/ui-app/src/App.tsx`.

### Primary Navigation Tabs (Top Desktop Bar + Fixed Mobile Bottom Bar)

| # | Route / Query | Desktop Nav Label (EN / AR) | Mobile Bottom Nav Label (EN / AR) | Page Heading (EN / AR) | Sub-Views / Tabs Inside | Source File |
|---|---|---|---|---|---|---|
| 1 | `/` or `/?view=today` (optional `&day=0..6`) | `Today` / `اليوم` | `Today` / `اليوم` | `Today in the Kitchen` / `وجبات النهاردة` | Day Strip (`Day 1`–`Day 7` / `يوم 1`–`يوم 7`, Wave A & Wave B), Next Meal hero, Prep Base & Sauce shelf, Later Today list, Daily Protein Trough, Daily Sweet Treat Reward Card, Fridge Prepped Bases card | `packages/ui-app/src/views/TodayCommandView.tsx` |
| 2 | `/?view=planner` | `Plan & Shop` / `الخطة والمشتريات` | `Plan` / `الخطة` | `Weekly Plan & Grocery List` / `الخطة الأسبوعية والمشتريات` | 2 internal sub-tabs: **`Weekly Plan & Grocery List`** / **`الخطة وقائمة المشتريات`** (`plan_shop`) and **`Quick Inventory`** / **`المخزون السريع`** (`inventory`) | `packages/ui-app/src/views/WeeklyPlannerView.tsx`, `GroceryChecklistSection.tsx`, `QuickInventorySection.tsx` |
| 3 | `/?view=codex` | `Recipes` / `الوصفات` | `Recipes` / `الوصفات` | `Recipes & Prep Ahead` / `الوصفات والتحضير المسبق` | 6 filter pills: `All` / `الكل`, `Ready with Your Gear` / `جاهزة بمعداتك`, `Stovetop Workaround` / `بديل على البوتاجاز`, `Locked` / `مقفولة`, `Prep Ahead` / `تحضير مسبق`, `Sweet Treats` / `حلويات صحية` | `packages/ui-app/src/views/RecipeCodexView.tsx` |
| 4 | `/?view=gear` | `My Kitchen Gear` / `معدات المطبخ` | `Gear` / `المعدات` | `My Kitchen Gear` / `معدات المطبخ المتاحة` | 4 pegboard filter pills: `All Gear` / `كل المعدات`, `Equipped` / `موجودة عندي`, `+1 Upgrades` / `ترقيات +١`, `Wishlist` / `قائمة الرغبات`; collapsible inline **`Pan Specifications (Optional)`** / **`مواصفات الطاسة (اختياري)`** panel | `packages/ui-app/src/views/GearLockerView.tsx` |

### Dedicated Full-Screen & Utility Routes

| # | Route / Query | Entry Points | Page Heading (EN / AR) | Purpose | Source File |
|---|---|---|---|---|---|
| 5 | `/?view=batch` | Today (`Cook Mode` / `وضع الطبخ`, `Start Cooking` / `ابدأ الطبخ`), Wave cards (`Cook` / `ابدأ الطبخ`), or Recipe Detail Drawer (`Start Cook Mode` / `ابدأ الطبخ خطوة بخطوة`). Includes top-bar `Back to Today` / `رجوع لليوم` link. | `Cook & Batch Mode` / `وضع الطبخ (الشاشة تفضل منورة)` | Wake-locked hands-free cooking cockpit for single-hotplate Wave A / Wave B batch prep, concurrent burner timers, mastery tracking, streak/Zen Mode settings, and workspace backup/export. | `packages/ui-app/src/views/BatchModeView.tsx` |
| 6 | `/?view=specimen` | Direct URL navigation (`/?view=specimen`) | `Tactile Culinary Workbench` / `طاولة العمل للمطبخ العملي` | Internal design-system specimen rendering live primitive variants (`Button`, `Card`, `MetricPill`, `ProgressBar`, `GearTile`, `Icon`) for visual and token regression audits. | `packages/ui-app/src/App.tsx` |

### Global Header Controls (Always Visible Across Views)

- **Settings & Profile Button:** `Settings & Kitchen Profile` / `الإعدادات والملف الشخصي` (opens `SettingsProfileDrawer`).
- **Theme Toggle Button:** `Switch to Evening Dark Mode` / `التبديل لوضع المساء الداكن` ↔ `Switch to Daylight Kitchen` / `التبديل لوضع النهار`.
- **Audio Toggle Button:** `Mute kitchen audio` / `كتم أصوات المطبخ` ↔ `Unmute kitchen audio` / `تشغيل أصوات المطبخ`.
- **Language Toggle Button:** `العربية` ↔ `English` (switches `document.documentElement.lang` and `dir="rtl"` / `dir="ltr"` live).

### Modals, Drawers & Split Panels

| Surface | Trigger | Title (EN / AR) | Behavior | Source File |
|---|---|---|---|---|
| **First-Visit Onboarding Modal** | Auto-opens on first visit to `/` when `localStorage["kitchen-os:onboarding-done"] !== "1"` | `Set Up Your Kitchen in 60 Seconds` / `جهّز مطبخك في ٦٠ ثانية` | Viewport-centered modal (LTR & RTL) collecting language, currency, protein floor, fat cap, weekly budget, prep days, owned gear, Zen Mode, and 1-click starter preset. | `packages/ui-app/src/views/SettingsProfileDrawer.tsx` (`isOnboarding=true`) |
| **Kitchen Profile & Settings Drawer** | Header settings gear button | `Kitchen Profile & Settings` / `إعدادات المطبخ والملف الشخصي` | Side drawer with full profile editing plus Export JSON Backup, Export Markdown Plan, and Restore JSON Backup. | `packages/ui-app/src/views/SettingsProfileDrawer.tsx` (`isOnboarding=false`) |
| **Recipe Detail Drawer** | Clicking any DishCard, Prep Base/Sauce tile, Fridge Prepped Base tile, Later Today meal, Dessert card, or Recipe Codex entry | Dish or batch component title (EN / AR) | Slide-over sheet showing 4:3 photo/blueprint + camera upload, `1×`/`2×` serving scaler, required kitchen tools, `Step-by-Step` vs `Quick Card` toggle, heat/tool badges, inline scaled grams + household measures, sensory doneness cues, per-step live countdown timers, and `Start Cook Mode` / `Eat / Swap` actions. | `packages/ui-app/src/views/RecipeDetailDrawer.tsx` |
| **Meal Swap Drawer** | `Swap Meal` / `تبديل الوجبة` button on Today or slot swap button in Weekly Planner | `Swap {Slot} · Day {N}` / `تبديل {Slot} · اليوم {N}` | Ranked same-slot replacement picker displaying marginal grocery delta, package waste delta, boredom delta, and stovetop workaround badges, plus a `More Compatible Options` / `بدائل إضافية متاحة` fallback section when strict boredom cooldowns filter candidates. | `packages/ui-app/src/views/MealSwapDrawer.tsx` |
| **What-If Upgrade Inspector / Drawer** | Inspecting/selecting any unowned appliance in My Kitchen Gear | `Upgrade Preview (+1 Gear)` / `معاينة لو أضفت الجهاز ده` | Renders as a sticky side inspector (`WhatIfSplitInspector`) on desktop and a slide-up drawer (`WhatIfUnlockDrawer`) on mobile; simulates adding 1 appliance without mutating the active plan. | `packages/ui-app/src/views/WhatIfUnlockDrawer.tsx` |
| **Add Recipe Modal** | `+ Add Recipe` / `إضافة وصفة` button in Recipes Codex | `Add a Recipe` / `إضافة وصفة جديدة` | Two-tab modal: **`Manual Entry`** / **`إضافة يدوية`** (create custom `AssemblyMeal` or `BatchComponent` with ingredients, tools, and steps) and **`Import JSON / YouTube`** / **`استيراد JSON / يوتيوب`** (import validated `RecipeBundle` JSON or save a YouTube URL bookmark recipe). | `packages/ui-app/src/views/AddRecipeModal.tsx` |

---

## 2. Complete Feature Catalog (Grouped by User Value)

### A. First-Time Setup, Kitchen Profile & Constraints
- **60-Second Onboarding & Profile Editor (`SettingsProfileDrawer.tsx`):** Configure UI language (`en`/`ar`), currency (`EGP`, `USD`, `EUR` with explicit FX defaults `EGP: 1`, `USD: 50`, `EUR: 54` in `food-core/src/economics.ts`), daily protein floor (`40–300g`, starter default `120g`), daily fat cap (`20–200g`, starter default `55g`), weekly grocery budget (starter default `1000 EGP`), Wave A & Wave B prep days (`prep_days`, default `[0, 3]`), owned equipment loadout, and Zen Mode.
- **1-Click Starter Preset:** `Apply Egypt High-Protein Starter Preset` / `تفعيل إعداد مصر عالي البروتين` restores the Egypt Nov-2026 baseline profile (`120g` protein floor, `55g` fat cap, `1000 EGP` weekly cap, 5 starter appliances).
- **Preloaded Live Catalog (`storage-local/src/seed.ts` + `cookbookCatalog.ts`):** Fresh browser workspaces seed 9 kitchen appliances (5 equipped by default: `Single Electric Hotplate`, `Skillet & Pan`, `Food Chopper`, `Hand Mixer`, `Fridge & Freezer`; 4 unowned upgrades: `Electric Kettle`, `Air Fryer`, `Standard Oven`, `Microwave`) and automatically sync built-in cookbook recipes on boot to provide **18 ingredients**, **10 batch components**, and **21 assembly meals** (including **3** no-bake high-protein desserts), all bilingual (EN + Egyptian AR) with step-by-step instructions and verified `.webp` dish photography.

### B. Equipment Capability Engine & Customizable Kitchen Gear
- **Capability-Driven Playability (`food-core/src/equipment.ts`):** Recipes never hardcode appliance brand names; instead they declare `required_caps`, `accelerator_caps`, and explicit `workarounds` (`replaces_cap`, `alt_caps`, `method_note`, `method_note_ar`, `time_delta_min`). Every component and meal evaluates deterministically to `PLAYABLE_NATIVE`, `PLAYABLE_WORKAROUND`, or `LOCKED`.
- **Daylight Gear Pegboard (`GearLockerView.tsx`):** 3-state hardware tiles (`equipped`, `stored`, `blueprint`), live filter tabs (`All Gear`, `Equipped`, `+1 Upgrades`, `Wishlist`), wishlist bookmarking persisted in `localStorage["kitchen-os:gear-wishlist"]`, `Verify Weekly Pool (0% Locked)` safety audit, and `Restore Starter Loadout`.
- **Generic `Skillet & Pan` + Collapsible Pan Specifications (`panSpecs.ts` & `GearLockerView.tsx`):** Users who equip `Skillet & Pan` (`طاسة طهي`) can optionally specify:
  - **Depth & Lid (`depthLid`):** `Deep with Lid` / `غويطة بغطاء` (provides `DEEP_PAN` + `COVERED_SKILLET`), `Deep Open (No Lid)` / `غويطة بدون غطاء` (`DEEP_PAN` only), or `Flat / Tawa / Crepe` / `مسطحة / طاوة / كريب` (neither deep nor covered capability).
  - **Material / Surface (`material`):** `Granite`, `Nonstick`, `Stainless Steel`, `Cast Iron`, or `Carbon Steel`.
  - **Diameter / Size (`size`):** `Small (~20 cm)`, `Medium (24–26 cm)`, or `Large (28–30+ cm)`.
  - Persisted in `localStorage["kitchen-os:pan-specs"]`; changing Depth & Lid dynamically recalculates effective capabilities (`applyPanSpecsToCatalog`) and live playability across Today, Planner, Codex, and Gear Locker.
- **What-If `+1` Appliance Upgrade Simulator (`WhatIfUnlockDrawer.tsx` & `food-core/src/equipment.ts`):** Previewing any unowned appliance (e.g., Kettle, Air Fryer, Oven, Microwave) shows newly unlocked meals, meals upgraded from workaround to native, accelerated prep bases, and estimated EGP hardware price before equipping.

### C. Deterministic Weekly Planning, Boredom Control & Meal Swapping
- **7-Day Two-Wave Solver (`food-core/src/scheduler.ts`):** Deterministically generates a 7-day plan split into **Wave A** (Days 1–3) and **Wave B** (Days 4–7) using a seeded PRNG (`createMulberry32`) and multi-objective weights (`cost: 0.35`, `waste: 0.25`, `boredom: 0.20`, `macro: 0.20`). Enforces hard gates:
  - Zero `LOCKED` recipes (`0%` uncookable schedules).
  - Fridge-life safety (`consume_day - prep_day < fridge_life_days`).
  - Weekday ergonomics (`assembly_min <= 10 min`, `dish_count <= 2`).
  - Daily dessert compliance (`no-bake`, `prep <= 5 min`, `150–300 kcal`, `>= 20g protein`, `<= 6g fat`).
- **14-Day Sensory Boredom Decay Engine (`food-core/src/boredom.ts`):** Evaluates exponential decay across `recipe_id` (`w=1.0, τ=5.0d`), `flavor_profile` (`w=0.75, τ=2.5d`), `texture_class` (`w=0.35, τ=1.5d`), `primary_protein` (`w=0.25, τ=1.5d`), and `temp_class` (`w=0.20, τ=1.0d`) with circadian slot multipliers (`BREAKFAST: 0.35`, `DESSERT: 0.50`, `LUNCH: 0.85`, `DINNER: 1.00`), `-0.15` sensory contrast bonus for `>= 3` contrasts, a 10-day exact dinner repeat cooldown, and a 2-day savory consecutive flavor repeat block.
- **Lock & Shuffle Planner (`WeeklyPlannerView.tsx` & `weeklyPlannerModel.ts`):** Neutral 4-metric weekly summary strip (`Weekly Cost`, `Avg Protein`, `Package Waste`, `Active Prep`), per-slot `Lock`/`Locked` toggles + `Unlock All`, `Shuffle Unlocked` deterministic re-solve preserving locked slots, and a `Rebuild Safe Schedule` warning banner if removing kitchen gear locks currently scheduled dishes.
- **End-to-End Meal Swap (`MealSwapDrawer.tsx`):** Accessible from Today (hero meal and Later Today items) and Weekly Planner slots. Ranks compatible same-slot candidates by marginal grocery cost delta, package waste delta, and boredom delta, persists swaps to Dexie `weekly_plans`, and exposes `More Compatible Options` if strict cooldown rules filter out alternatives.

### D. Daily Execution, Protein Trough, Dessert Unlock & Low-Energy Rescue
- **Today Command Workbench (`TodayCommandView.tsx` & `todayBatchModel.ts`):**
  - Day switcher (`Day 1`–`Day 7`) with Wave A/B indicators and quick `Cook Mode` entry.
  - Hero `DishCard` with linked dish photo/blueprint, `Change Photo` action, Prep Base & Sauce chips featuring square dish thumbnails (clickable to open base instructions), stovetop workaround callouts, 1-tap `Ate This` / `أكلت دي` meal logging, `Swap Meal`, and `Start Cooking`.
  - `Later Today` clickable list with quick `Swap` and detail sheet trigger.
- **Daily Protein Trough & 3D Flip Sweet Treat Unlock (`TodayCommandView.tsx`):**
  - Sunken 4-segment protein progress bar (`--color-surface-inset`) with a visible `80%` threshold notch (`thresholdPct: 80`).
  - Logging meals via `Ate This` fills the trough and triggers tactile audio cues. At `>= 80%` of the daily protein floor, the **Daily Sweet Treat** card flips via 3D perspective animation, transitioning its linked dessert photo background from muted grayscale to warm color and revealing `Ate This` + `View Recipe` controls.
- **Low-Energy Rescue (`Low Energy? 5-Min Meals` / `طاقة قليلة؟ وجبات ٥ دقايق`):** One-tap rescue button invoking `shiftPlanForLowBattery` (`food-core/src/scheduler.ts`) that filters to `<= 5 min` assembly / `no_chop_eligible` meals, shifts batch-dependent components by `+24h` without punitive scoring, and surfaces explicit `Freeze` / `Expiry` prompts for any fridge base pushed past `fridge_life_days`.

### E. Smart Grocery List, Package Waste Math & Quick Inventory
- **Package-Aware Grocery List (`GroceryChecklistSection.tsx` & `food-core/src/economics.ts`):**
  - Consolidates all weekly ingredients into 5 aisles (`PRODUCE`, `DAIRY_AND_EGGS`, `MEAT_POULTRY_FISH`, `PANTRY_DRY_GOODS`, `SPICES_AND_OILS`), computes whole retail packs (`std_pack_g`) with two-sided `+/-10g` per-use realism snapping to minimize perishable package waste, and flags single-use perishables.
  - **Pre-Shop Cross-Off:** Check off items already at home (`Already at home` progress bar), immediately subtracting their pack cost from checkout spend (`StoragePort.setShoppingItemChecked`).
  - **Inline Local Price Overrides:** Edit any ingredient's `EGP/kg` price inline to reflect current neighborhood market prices, with a `Reset` button to revert to Egypt Nov-2026 baseline rates.
- **Quick Inventory Sub-Tab (`QuickInventorySection.tsx`):**
  - **Fridge Prepped Bases:** Syncs active-week batch components with lightweight portion counters (`-1 portion`, `+1`, `Freeze`/`Unfreeze` toggle) persisted per week in `localStorage["kitchen-os:fridge-bases:<weekKey>"]`. Also mirrored as a clickable summary card with tilted dish thumbnails on the Today view.
  - **Quick Staples:** Binary `Have it` / `Need it` toggles (zero gram logging) bidirectionally synced with the grocery list's Pre-Shop Cross-Off set.

### F. Clickable Recipes, Full Tool-Aware Instructions & Custom Recipe Creation
- **Bilingual Recipe Codex (`RecipeCodexView.tsx`):** Instant search across EN & AR names/ingredients using `normalizeArabicSearch` (normalizes hamza `أإآ -> ا`, `ى -> ي`, `ة -> ه`, strips tatweel and tashkeel diacritics) + 6 playability/category filter pills.
- **Unified Recipe Detail Drawer (`RecipeDetailDrawer.tsx`):**
  - `1×` / `2×` serving scaler that live-scales protein, fat, kcal, cost, ingredient grams, and approximate household measures (`eggs`, `cans`, `tubs`, `cups`, `tbsp`, `tsp`).
  - `Tools Required for This Dish` summary strip.
  - `Step-by-Step` vs `Quick Card` toggle displaying explicit `tool_used` badges, `heat_level` badges (`NO_HEAT`, `LOW`, `MED`, `MED_HIGH`, `COVERED_LOW`), inline scaled ingredient gram pills, sensory doneness cues (`doneness_cue_en` / `doneness_cue_ar`), and clickable per-step countdown timers with completion chime.
- **Add / Import Recipes (`AddRecipeModal.tsx`):**
  - **Manual Entry:** Create a custom `AssemblyMeal` or `BatchComponent` with EN/AR title, slot/role, ingredient picker, required tools, and multi-step instructions saved directly to Dexie IndexedDB.
  - **Import JSON / YouTube:** Validate and merge a `RecipeBundle` JSON payload into the local catalog, or save a YouTube URL as a structured recipe card bookmark.

### G. Hands-Free Wake-Locked Cook & Batch Mode, Timers & Mastery
- **Single-Hotplate Interleaved Batch Timeline (`food-core/src/scheduler.ts` -> `buildBatchPrepTimeline`):** Serializes Wave A/B heated components across `heat_lanes` (default `1` burner) in Worst-Task-First order while interleaving zero-heat prep tasks (e.g., Food Chopper sauces, Hand Mixer creams) into open `PASSIVE_SIMMER` windows to cut wall-clock prep time with zero heat-lane collisions.
- **Cook & Batch Cockpit (`BatchModeView.tsx` & `cookCockpitModel.ts`):**
  - **Screen Wake Lock (`pwa/useWakeLock.ts`):** Requests `navigator.wakeLock.request("screen")`, re-acquires automatically on `visibilitychange`, and shows a clear fallback notice on unsupported browsers.
  - **Sticky Scaled Ingredient Strike-Off Rail:** `1×`, `2×`, `4×` batch scaling with tap-to-strike ingredient checkboxes.
  - **Guided vs. Pro Card Mode:** Full large-type step stage with inline scaled grams and expandable `What to Look For (Sensory Doneness)` cue; automatically condenses into **`Mastered Pro Card · Quick Ticket`** once a recipe reaches Level 3 (`>= 3` cooks), with a manual toggle between Guided and Pro Card.
  - **Concurrent Floating Burner Timers:** Multiple simultaneous SVG clockwise countdown timers (`play`, `pause`, `reset`, `dismiss`) with procedural `timerBell` chime on completion.
  - **Thumb-Zone Controls & Mastery/Streak Retention (`storage-local/src/retention.ts`):** Completing a wave increments recipe mastery counts (`Level I`: 0–1, `Level II`: 2, `Level III`: 3+), advances a forgiving weekly prep streak with `1` free monthly Streak Freeze (zero punitive HP loss), supports `Zen Mode` (hides streak/freeze UI cleanly), and toggles `Dessert Timing` (`Morning` / `Evening`).

### H. Offline Photo Capture, Procedural Audio, Portability & CLI Tooling
- **Offline Photo Capture & Blueprint Fallback (`RecipePlateMedia.tsx`, `BlueprintPlate.tsx`, `storage-local/src/media-store.ts`):**
  - Ships with **42 bundled `4:3` `.webp` dish photos** in `packages/ui-app/public/recipes/` (`9` `comp_*.webp`, `33` `meal_*.webp`).
  - Users can snap or upload their own dish photo (`Cook & Snap` / `Change Photo`), which is cropped/encoded client-side via Canvas/OffscreenCanvas (`encodeImageTo4x3Webp`, max `960×720`, WebP quality `0.82`) and persisted locally in Dexie's `recipe_media` IndexedDB blob table.
  - Recipes without photos (or on image load error) render one of 10 deterministic warm-ink SVG `BlueprintPlate` vessels (`skillet`, `pot`, `bowl`, `jar`, `dessert_cup`, `chopper`, `plate`, `pan_lid`, `mixer`, `thermos`).
- **Procedural Web Audio Feedback (`design/useTactileAudio.ts`):** Zero external audio files; synthesizes 4 short gesture-unlocked Web Audio cues under 500ms (`gearToggle` 65ms, `stepComplete` 180ms, `timerBell` 420ms, `dessertUnlock` 480ms), with persisted mute toggle in `localStorage["kitchen-os:audio-muted"]`.
- **Lossless JSON & Markdown Portability (`storage-local/src/portability.ts`):** Available in both Settings Drawer and Cook & Batch Mode: download a full `WorkspaceExportSnapshot` JSON backup, download a readable Markdown weekly meal/grocery plan, or restore a workspace from a JSON backup file.
- **CLI Recipe Bundle Validator (`packages/ingest-tools/src/cli.ts`):** Node CLI (`validate-bundle`) validating `RecipeBundle` JSON files (such as `bundles/egypt-starter-bundle.json` and `bundles/egypt-cookbook-additions.json`) against schema, bilingual rules, anti-feature bans, constrained-kitchen workarounds, dessert limits, and optional `--check-weekly-plan` 7-day feasibility.

---

## 3. Real User Journeys / Use Cases Supported Today

1. **First-Time 60-Second Constrained-Kitchen Setup:**
   Open `/` -> centered onboarding modal (`Set Up Your Kitchen in 60 Seconds`) appears automatically -> choose English or Arabic (`RTL`), currency (`EGP`), daily protein floor (`120g`), fat cap (`55g`), weekly budget (`1000 EGP`), and owned gear (or click `Egypt High-Protein Starter Preset`) -> save -> app generates a 7-day Wave A / Wave B schedule and lands on `Today` with zero locked meals.
2. **Daily Eating, Protein Tracking & Unlocking the Sweet Treat:**
   On `Today`, inspect the hero meal and its clickable Prep Base & Sauce chips -> tap `Ate This` on meals throughout the day -> watch the 4-segment sunken clay Protein Trough fill with tabular Latin numerals and subtle audio feedback -> cross the `80%` threshold notch -> the Daily Sweet Treat card performs a 3D flip unlock, illuminates its dessert photo, and lets the user open full no-bake instructions (`Food Chopper` + `Hand Mixer`) and log it.
3. **One-Burner Wave A / Wave B Batch Prep (Hands-Free):**
   From `Today` or `Plan & Shop`, tap `Start Cooking` / `Cook Mode` -> enters `/?view=batch` with Screen Wake Lock active -> select `Wave A` or `Wave B` -> scale ingredients (`1×`/`2×`/`4×`) and strike off prepped items in the sticky rail -> follow interleaved steps that run Food Chopper sauces while the single Electric Hotplate simmers covered lentils or chicken -> run concurrent floating burner timers -> tap `Complete Wave Session` to increment recipe mastery (unlocking condensed `Pro Card` tickets at Level III) and update the forgiving weekly streak.
4. **Swapping a Meal & Adjusting Grocery Costs Without Blowing the Budget:**
   From `Today` or `Plan & Shop`, tap `Swap Meal` on any lunch, dinner, breakfast, or dessert -> compare same-slot candidates ranked by marginal EGP delta, package waste delta, and boredom score (plus `More Compatible Options` if needed) -> apply swap -> switch to the Grocery List below -> cross off items already in the kitchen (`Pre-Shop Cross-Off`) and edit local neighborhood `EGP/kg` prices inline -> verify updated weekly checkout spend.
5. **Managing Fridge Prepped Bases & Low-Energy Rescue:**
   When tired on a weekday, tap `Low Energy? 5-Min Meals` on `Today` -> scheduler shifts batch-dependent slots by `+24h`, recommends `<= 5 min` no-chop rescues (like `Open-Face Shredded Tuna & Whipped Quraish Rice Cakes`), and warns if any prepped fridge base needs freezing -> manage live portions (`-1 portion`, `+1`, `Freeze`) in `Plan & Shop -> Quick Inventory` or tap the `Fridge Prepped Bases` tiles on `Today` to review reheating/prep instructions.
6. **Customizing Pan Hardware & Testing "+1" Kitchen Upgrades:**
   Open `My Kitchen Gear` -> expand `Pan Specifications (Optional)` under `Skillet & Pan` to switch between `Deep with Lid`, `Deep Open`, or `Flat / Tawa` (and set material/diameter) -> see playability adapt immediately -> click an unowned upgrade tile such as `Air Fryer` or `Electric Kettle` -> review the `Upgrade Preview (+1 Gear)` inspector showing newly unlocked recipes, native upgrades from stovetop workarounds, and estimated EGP price -> bookmark to `Wishlist` or toggle equipped.
7. **Adding a Custom Dish & Snapping a Real Photo to Unlock a Blueprint Card:**
   Open `Recipes` -> click `+ Add Recipe` -> enter a custom dish (or paste a `RecipeBundle` JSON) and save -> open the new recipe card (rendered initially with a deterministic warm-ink `BlueprintPlate` vessel) -> tap `Cook & Snap` / `Change Photo` to upload or capture a photo -> client-side WebP encoder compresses to `4:3` (`<=960×720`) and stores it offline in IndexedDB, permanently replacing the blueprint with the user's photo.

---

## 4. Reusable Live UI Components for Showcase

### Core Tactile Primitives (`packages/ui-app/src/components/`)

| Component | Exact Path | TypeScript Prop Signature | Visual Role |
|---|---|---|---|
| `Button` | `packages/ui-app/src/components/Button.tsx` | `ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: "primary" \| "secondary" \| "quiet" \| "escape"; size?: "md" \| "lg"; fullWidth?: boolean; }` | `primary` renders a 3-layer GPU-composited 3D terracotta pushable CTA (`.shadow`, `.edge`, `.front`) with 34ms press detent and `>=48px` touch floor. |
| `Card` | `packages/ui-app/src/components/Card.tsx` | `CardProps { as?: "section" \| "article" \| "div"; surface?: "default" \| "elevated" \| "inset" \| "reward" \| "warning"; padding?: "sm" \| "md" \| "lg"; title?: string; subtitle?: string; headerAction?: ReactNode; children: ReactNode; className?: string; "data-testid"?: string; }` | Stoneware container card with tactile bottom contact bevel shadow (`--dtcg-shadow-stoneware-card`) and semantic surface variants. |
| `GearTile` | `packages/ui-app/src/components/GearTile.tsx` | `GearTileProps { item: EquipmentItem; equipped: boolean; socketState?: "equipped" \| "stored" \| "blueprint"; locale?: "en" \| "ar"; unlockPreviewText?: string; equippedBadgeText?: string; lanesLabel?: string; wishlisted?: boolean; selected?: boolean; onToggle: (equipmentId: string) => void; onInspect?: (equipmentId: string) => void; onToggleWishlist?: (equipmentId: string) => void; "data-testid"?: string; }` | 3-state hardware pegboard tile (`equipped` raised Herb Sage bevel, `stored` recessed clay socket, `blueprint` dashed drafting slot + `+1` upgrade badge). |
| `MetricPill` | `packages/ui-app/src/components/MetricPill.tsx` | `MetricPillProps { label: string; value: string; unit?: string; tone?: "neutral" \| "sage" \| "amber" \| "terracotta" \| "dessert" \| "cobalt"; compact?: boolean; className?: string; "data-testid"?: string; }` | Neutral tabular telemetry chip used for weekly cost, protein average, waste grams, and prep duration. |
| `ProgressBar` | `packages/ui-app/src/components/ProgressBar.tsx` | `ProgressBarProps { label: string; value: number; max: number; valueText: string; tone?: "primary" \| "sage" \| "dessert"; thresholdPct?: number; helperText?: string; }` | Non-shaming recessed progress track with optional vertical threshold marker (e.g., `80%` dessert unlock notch). |
| `Icon` | `packages/ui-app/src/components/Icon.tsx` | `IconProps { name: LucideIconName \| KitchenGlyphName; rtl: "mirror" \| "never" \| "localise"; size?: "sm" \| "md"; filled?: boolean; className?: string; "aria-label"?: string; }` | Unified icon wrapper combining 29 Lucide UI icons and 10 bespoke 24×24 kitchen hardware SVG glyphs (`hotplate`, `granite_pan`, `chopper`, `hand_mixer`, `fridge`, `kettle`, `air_fryer`, `oven`, `microwave`, `no_bake_cup`) with explicit RTL mirroring policy. |

### Media & Typography Showcase Components (`packages/ui-app/src/views/media/` & `packages/ui-app/src/design/`)

| Component | Exact Path | TypeScript Prop Signature | Visual Role |
|---|---|---|---|
| `DishCard` | `packages/ui-app/src/views/media/DishCard.tsx` | `DishCardProps { recipeId: string; title: string; prepMin: number; proteinG: number; fatG: number; costEgp: number; currency?: string; masteryLevel?: MasteryLevel; playabilityStatus?: PlayabilityStatus; requiredCaps?: readonly Capability[]; slot?: string; role?: string; media?: RecipeMedia; storage?: StoragePort; lang?: "en" \| "ar"; showCaptureControls?: boolean; onPhotoUnlocked?: (media: RecipeMedia) => void; onOpenDetails?: () => void; onUnlockGear?: () => void; children?: ReactNode; testId?: string; }` | Signature Kitchen OS recipe card: `4:3` dish photo or blueprint, circular Roman `I`/`II`/`III` mastery seal, bottom Warm Espresso scrim with prep pill + `<=3` monochrome gear glyphs, title below photo (`line-clamp: 2`), and 3-stat tabular readout (`Protein \| Fat \| Cost`). |
| `RecipePlateMedia` | `packages/ui-app/src/views/media/RecipePlateMedia.tsx` | `RecipePlateMediaProps { recipeId: string; title: string; media?: RecipeMedia; storage?: StoragePort; lang?: "en" \| "ar"; slot?: string; role?: string; requiredCaps?: readonly string[]; flavorLabel?: string; tone?: "terracotta" \| "sage" \| "honey" \| "berry"; showCaptureControls?: boolean; hideBlueprintStamp?: boolean; variant?: "default" \| "square" \| "ambient"; onPhotoUnlocked?: (media: RecipeMedia) => void; onSkipCapture?: () => void; overlay?: ReactNode; }` | Offline-first dish media loader supporting bundled `.webp` assets, IndexedDB user-captured WebP blobs, `default` (`4:3`), `square` (prep-base/fridge thumbnail), and `ambient` (dessert card background) layouts, plus client-side camera/file capture. |
| `BlueprintPlate` | `packages/ui-app/src/views/media/BlueprintPlate.tsx` | `BlueprintPlateProps { vessel: BlueprintVessel; lang?: "en" \| "ar"; flavorLabel?: string; tone?: "terracotta" \| "sage" \| "honey" \| "berry"; hideStamp?: boolean; fillContainer?: boolean; testId?: string; }` | Deterministic Fog-of-War monochrome warm-ink SVG vessel blueprint on drafted parchment grid (`10` vessel shapes). |
| `NumericStat` | `packages/ui-app/src/design/NumericStat.tsx` | `NumericStatProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> { value: number \| string; unit?: string; kind?: "stat" \| "timer" \| "price"; formatOptions?: FormatNumberOptions; prefix?: string; }` | Bidi-isolated (`dir="ltr"`, `unicode-bidi: isolate`) tabular numeric readout formatted via `Intl.NumberFormat("ar-EG-u-nu-latn")`. |

### Additional Live Showcase Patterns (Composed in Views)
- **4-Segment Sunken Clay Protein Trough & 3D Flip Dessert Reward Card:** Implemented directly in `packages/ui-app/src/views/TodayCommandView.tsx` (`TodayCommandView.module.css`), showcasing recessed clay fill segments, an `80%` threshold notch, and a `perspective: 900px` flip transition revealing a warm dessert photo.
- **Tilted Prep-Base Fridge Thumbnails:** Implemented in `TodayCommandView.tsx` (inline-end `RecipePlateMedia variant="square"` rotated slightly with RTL mirror support).
- **Floating Clockwise Burner Timers:** Implemented in `packages/ui-app/src/views/BatchModeView.tsx` (`BatchModeView.module.css`) with SVG circular progress rings and tabular `MM:SS` counters.

---

## 5. Current Design System & Constraints

### Token Architecture (W3C DTCG 2025.10)
- **Source Token Files:**
  - `packages/ui-app/design/kitchenos.resolver.json` (theme & script resolver)
  - `packages/ui-app/design/tokens.json` (root manifest)
  - `packages/ui-app/design/tokens/base.tokens.json` (spacing, radii, layout sizes, motion springs)
  - `packages/ui-app/design/tokens/theme-light.tokens.json` (Daylight Kitchen palette)
  - `packages/ui-app/design/tokens/theme-evening-dark.tokens.json` (Evening Stovetop Dark palette)
  - `packages/ui-app/design/tokens/typography-latin.tokens.json` & `typography-arabic.tokens.json`
- **Compiled Output:** `packages/ui-app/src/styles/tokens.css` (generated via `packages/ui-app/scripts/compile-tokens.mjs`; drift checked at build and lint time).
- **Active Color Palettes (`src/styles/tokens.css`):**
  - **Daylight Kitchen (`:root`):** Warm linen canvas `#F7F3EB`, stoneware card `#FFFDF8`, recessed clay `#ECE4D6`, blueprint parchment `#EFE9DC`, primary terracotta `#B84723` (3D edge `#873015` / `#62210D`), Herb Sage `#2E6A4E`, Cocoa-Berry Dessert `#8C2D46`, warm honey `#955D00`, amber warn `#9A4A0A`, primary ink `#261E1A`, secondary ink `#5E5047`.
  - **Evening Stovetop Dark (`[data-theme="evening"]`):** Espresso canvas `#141210`, stoneware card `#211D1A`, recessed clay `#181512`, blueprint surface `#1C1815`, terracotta `#E87A54` (edge `#A54424` / `#7D3018`), Herb Sage `#68C294`, Cocoa-Berry `#E5859E`, warm honey `#F2B649`, amber warn `#F0A254`, primary ink `#F7F2EA`, secondary ink `#C0B2A3`.
- **Tactile Paper Grain & Motion:** Subtle procedural SVG noise overlay (`packages/ui-app/src/design/paperGrain.ts`) and spring/detent motion curves (`linear(...)` easing tokens for `cozy-drawer`, `tactile-pop`, `stamp-unlock`; `34ms` active CTA press using GPU `transform: translateY()` only).

### Self-Hosted Typography, Bilingual EN/AR & RTL Rules
- **Bundled Self-Hosted Fonts (`packages/ui-app/src/main.tsx`):**
  - Latin Display: `@fontsource-variable/fraunces` (`Fraunces Variable`)
  - Arabic Display: `@fontsource-variable/el-messiri` (`El Messiri Variable`)
  - Body & Tabular Stats (Latin + Arabic): `@fontsource/ibm-plex-sans` (400/500/600/700), `@fontsource/ibm-plex-sans-arabic` (400/500/600/700), `@fontsource-variable/cairo`, and `@fontsource-variable/jetbrains-mono`
- **RTL & Arabic Readability (`src/styles/tokens.css` & `formatNumber.ts`):**
  - Arabic selectors (`html[lang="ar"], :dir(rtl)`) enforce `0px` letter-spacing (preserving cursive joining), increased leading (`1.75` body/cook-step, `1.35` display), `22px` cook-step readability, `--slide-dir: -1`, and forbid synthetic italics or `text-transform: uppercase`.
  - All numeric values use Western Latin tabular digits via `Intl.NumberFormat("ar-EG-u-nu-latn")` inside `dir="ltr"` isolated `NumericStat` spans.

### Automated Design & Contrast Gates (`npm run lint`)
- **10-Rule Token Linter (`packages/ui-app/scripts/lint-tokens.mjs`):** Fails CI/lint on raw hex/rgb/oklch literals outside token files, cold SaaS chrome hexes (`#3B82F6`, `#F8FAFC`, `#64748B`, `#6366F1`, `#000000`), magic `px`/`rem`/`em` dimensions, undefined CSS variables, physical horizontal CSS properties (`margin-left`, `padding-right`, `text-align: left/right`, etc.), Arabic typography violations, proportional-only numeric fonts, layout-thrashing button transitions (`box-shadow`/`height`/`margin-top`), prose UI adjectives (`sleek`, `modern`, `vibrant`, `stunning`, `seamless`, `elevate`), forbidden anti-feature copy, and unguarded `AudioContext` / fragile YouTube thumbnail hotlinks.
- **Stylelint:** Validates CSS modules across `packages/ui-app/src/**/*.css` (excluding generated `tokens.css`).
- **WCAG 2.2 AA/AAA Contrast Gate (`packages/ui-app/scripts/check-contrast.mjs`):** Audits **23 foreground/background pairings** across Daylight, Evening Dark, and worst-case Warm Espresso photo scrim (`0.72` & `0.85` opacity composited over `#FFFFFF`).

### Offline-First PWA & Local Persistence
- **Service Worker (`packages/ui-app/vite.config.ts` -> `kitchenOsOfflinePwaPlugin` & `src/pwa/registerSw.ts`):** Generates `/sw.js` on build with an FNV-1a version hash precaching all `dist/` assets (JS, CSS, fonts, icons, and all 42 `.webp` recipe photos), cache-first asset serving, and offline navigation fallback to `index.html`.
- **Web App Manifest (`packages/ui-app/public/manifest.webmanifest`):** Standalone PWA (`start_url: "/?view=today"`, `theme_color: "#B84723"`, `background_color: "#F7F3EB"`, `icon.svg`).
- **Screen Wake Lock (`packages/ui-app/src/pwa/useWakeLock.ts`):** Active in Cook & Batch Mode with automatic re-acquisition on tab visibility restore.
- **Local IndexedDB Storage (`packages/storage-local/src/dexie-adapter.ts`):** Dexie v2 database `kitchen_os_food` with 9 object stores: `meta`, `equipment`, `ingredients`, `components`, `meals`, `weekly_plans`, `batch_sessions`, `meal_history`, and `recipe_media` (user-captured WebP blobs). Auxiliary UI preferences (`onboarding-done`, `audio-muted`, `gear-wishlist`, `pan-specs`, `fridge-bases:<weekKey>`, `theme`) live in `localStorage`.

---

## 6. Known Limitations / Honest Scope

### Intentionally Excluded Anti-Features (Enforced by Domain Code & Linter)
- **No manual calorie/macro diary or barcode scanner:** Macros are calculated automatically from planned recipes; users never type daily food logs or scan barcodes.
- **No gram-level pantry inventory tracking:** Pantry/fridge state is intentionally coarse (`Have it`/`Need it` staples and portion counters for prepped batch bases).
- **No moralized Health Scores or food shaming:** Telemetry uses neutral, factual readouts (`g protein`, `g fat`, `EGP`, `min`).
- **No punitive HP loss, streak shaming, or public leaderboards:** Streaks are forgiving (weekly prep rhythm + 1 free monthly Streak Freeze), fully solo, and hideable via `Zen Mode`.
- **No retailer checkout or grocery delivery API integrations:** The grocery list is an offline checklist with editable local prices, not an e-commerce cart.
- **No AI chatbot, LLM calls, or automated external API calls at runtime:** The application is 100% deterministic, offline-capable, and zero-backend.

### Current Technical & Product Boundaries
- **100% Local Browser Storage (No Cloud Sync or Multi-Device Accounts):** All plans, history, custom recipes, and captured photos live strictly in the current browser's IndexedDB and `localStorage`. Cross-device transfer requires manual JSON Backup export/restore.
- **Export Snapshot Coverage Gap for `localStorage` Preferences:** `WorkspaceExportSnapshot` (`storage-local/src/portability.ts`) exports all Dexie tables (profile, equipment, ingredients, components, meals, active plan, batch sessions, meal history, streak state), whereas `localStorage`-backed UI preferences (`pan-specs`, `gear-wishlist`, `fridge-bases:<weekKey>`, `audio-muted`, `theme`) and binary `recipe_media` IndexedDB blobs are not embedded inside the JSON backup file.
- **YouTube URL Import Is a Bookmark Card, Not Live Video Ingestion:** Pasting a YouTube URL in `AddRecipeModal` saves a structured recipe bookmark card with the source link; in-browser video downloading, transcript scraping, and automatic macro extraction are not performed at runtime (source ingestion scripts live offline under `packages/ingest-tools/` and `.agents/plugins/kitchen-os-food/`).
- **Recipe Detail Tool Label vs. Custom Pan Specs:** `GearLockerView` and active capability gating dynamically reflect the user's `Pan Specifications` (`Deep with Lid` / `Deep Open` / `Flat / Tawa`, material, and diameter), while `RecipeDetailDrawer`'s static `TOOL_CATALOG` display badge still labels the `deep_nonstick_pan` tool chip as `Deep Granite Pan + Lid` / `طاسة جرانيت غويطة بالغطاء`.
- **Regional Pricing & Catalog Defaults:** Baseline prices (`EGP/kg`) and starter staples are calibrated to Egypt Nov-2026 (`EGYPT_NOV_2026_STAPLE_CATALOG`), with USD/EUR conversion using static offline FX constants (`USD: 50 EGP`, `EUR: 54 EGP`) rather than live exchange rates.
- **Single-User Profile:** Only one active `UserProfile` and one active 7-day `WeeklyPlan` are stored per browser workspace at a time (no multi-person household profiles or simultaneous meal plans).
