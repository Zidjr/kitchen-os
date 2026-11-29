<!-- Extracted from Game_Inspired_Cookbook_UI_Blueprint.docx -->

## Tactile Culinary Workbench: Game-Inspired UI/UX and Visual Cookbook Architecture for Kitchen OS

Transforming Kitchen OS from a functional productivity dashboard into a playable, adult-oriented culinary workbench requires replacing flat SaaS chrome with physical surface hierarchy, sub-100 ms tactile feedback, editorial food framing, and script-native Arabic typography. This blueprint synthesizes interface mechanics from eight acclaimed games (The Legend of Zelda: Breath of the Wild / Tears of the Kingdom, Dave the Diver, Genshin Impact, Potion Craft, Monster Hunter, Stardew Valley, Overcooked, and PlateUp!), ten culinary platforms alongside print cookbook benchmarks, and the stable W3C Design Tokens Community Group (DTCG) 2025.10 specifications into falsifiable CSS Grid layouts, verified color tokens, and React component contracts ready for implementation.

Four architectural decisions govern the redesign. First, Kitchen OS adopts a "Tactile Culinary Workbench" material hierarchy: glazed stoneware cards (#FFFDF8) resting on warm linen parchment (#F7F3EB) with recessed clay gear sockets (#ECE4D6), warm roasted-umber contact shadows (#2E2016), and GPU-composited three-layer 3D pushable buttons depressing in 34 ms—delivering immediate tactile responsiveness without WebGL overhead or cartoon gimmicks1. Second, recipe cards standardize on a 4:3 photographic frame (268 px tall on a 390 px phone) paired with a bottom-anchored Warm Espresso scrim (#1E1612, alpha ≥ 0.72 across the text band), ensuring ≥ 6.99:1 text contrast and ≥ 5.12:1 badge contrast even over pure-white yogurt or ceramic plate highlights while preserving above-the-fold room for titles, macros, and actions3. Third, bilingual typography pairs Fraunces (English) and El Messiri (Arabic) display titles with IBM Plex Sans / IBM Plex Sans Arabic UI copy, locking Western numerals (Intl.NumberFormat('ar-EG-u-nu-latn')) so protein grams, Egyptian pound (EGP) costs, and stovetop countdowns align in true tabular columns (tnum)—avoiding the widely overlooked defect where popular Arabic fonts such as Tajawal and Readex Pro ship proportional-only digits4. Fourth, all style primitives conform to the W3C DTCG 2025.10 structured object schema (oklch/srgb colors, object dimensions and durations, composite borders and shadows, and theme/script Resolver modifiers)6.

Three evidence and platform caveats bound execution. First, empirical food-color psychology is considerably more nuanced than pop-UX heuristics claim: peer-reviewed studies show that unnatural food tinting and overly saturated red plateware can suppress eating propensity, meaning low-chroma stoneware surfaces outperform saturated red or cold tech-blue canvases by letting natural dish photography carry appetite appeal10. Second, public pixel-level design-system teardowns are unavailable for several commercial culinary apps (notably Mob Kitchen and Jow); where internal component specs are undocumented, this report relies on observed shipped workflows and independent kitchen HCI research rather than speculation13. Third, offline-first web PWAs face strict mobile runtime pitfalls—iOS Safari's suspended AudioContext gesture lock, Screen Wake Lock auto-release on tab hide, and pdfjs-dist document-level (commonObjs) image caching—each addressed with explicit defensive patterns in Sections 2 and 417.

### 1. Game UI/UX Teardowns: Making Cooking and Loadouts Feel Playable

Games make inventory tracking, gear upgrades, and repetitive crafting gratifying because they present controls as physical objects occupying a coherent workbench rather than rows inside a spreadsheet. Examining both successful mechanics and player-documented UI friction across eight reference titles isolates the exact patterns worth translating into an adult meal-planning web app—and highlights the failure modes to ban.

#### Cross-Game UI Teardown Matrix for Kitchen OS

| Reference Title | Core UI Mechanic to Adopt | Observed UX Friction to Avoid | Direct Translation to Kitchen OS |
| --- | --- | --- | --- |
| Zelda: BotW & TotK | TotK's "Check Recipe" cookbook pairs a finished dish portrait with minimal required ingredient icons20; critical-bonus ingredients (e.g., Golden Apple at 100%, Goat Butter at 10%) reward thoughtful combos with upgraded recovery, duration, or potency22. | Reddit players cited BotW's multi-step inventory shuffle (open menu, switch tabs, manually hold items, exit to cook) as tedious enough to abandon cooking24; BotW armor upgrades and TotK unfusing suffered repetitive multi-box prompts26. | Single-tap launch from Today Command Card directly into Cook/Batch Mode; zero confirmation dialogs when toggling owned gear or checking off a meal. |
| Dave the Diver | Diegetic smartphone hub (iDiver gear upgrades, Cooksta rank, Bancho menu) frames complex upgrades inside familiar adult UI28; Bancho's menu centers on Price, Taste, Enhancement Level, and Portions, and community tooling (such as the Auto Sushi Menu mod) demonstrates how sorting by those four metrics with shared-ingredient tracking removes menu guesswork30. | Early Access reviewers flagged missing in-game ingredient tracking pins and abrupt pacing when too many management systems unlocked simultaneously28. | Recipe Codex cards expose exactly four tabular figures (Prep Time, Protein, Fat, EGP Cost) plus a 1-tap gear wishlist pin. |
| Genshin Impact | Divides kitchen workflows into Process (timed ingredient base refinement such as Milk → Cream or Wheat → Flour) vs. Cook (final dish preparation)33; Proficiency Mastery counts completions (5× per star tier) and unlocks Auto-Cook to bypass manual steps35. | Rainbow rarity frames (grey/green/blue/purple/orange)35 clash visually with realistic food photography and signal gacha monetization. | Structural parallel for Kitchen OS's Two-Wave Batch Prep vs. Daily Assembly split, plus Level 1–3 Mastery transitioning recipes from Guided Steps to a condensed Pro Card. |
| Potion Craft | Adult-cozy parchment-and-ink palette (soft oak, papery cream, dark red, brownish green, muted orange) where status colors harmonize2; 2-tier tooltips (Small vs. Extra Big) keep HUD text minimal2; contextual floating notifications spawn directly at the point of action2; undiscovered effects appear as ? bottle silhouettes that convert to Tier I–III icons on discovery37. | Pure drag-and-drop mortar physics38 violate WCAG 2.2 SC 2.5.7 on mobile touchscreens if no single-pointer tap alternative exists39. | Primary palette benchmark for stoneware/linen surfaces, localized +42g pills anchored beside completed meals, and Fog-of-War drafting blueprints for uncooked dishes. |
| Monster Hunter | Branching Weapon Tree with corner hammer badges distinguishing directly forgeable items40, material/stat previews before forging41, and a Wishlist notifying players when materials are ready42; community mods (WishFinder, KatSmithy) show high player demand for unified Forge/Upgrade screens, owned/needed ratios, and spoiler-safe locked states (hide/???/reveal)45. | World split Forge and Upgrade across duplicate menus40, forced a 6-step workflow to bind a radial slot48, and drew criticism for convoluted mouse/keyboard navigation49. | Powers the "+1 Gear" What-If Unlock Drawer: tapping any unowned appliance previews exact newly unlocked recipes and pins it to a gear wishlist inside one unified screen. |
| Stardew Valley | Instant 3-state recipe tile grammar: (1) black silhouette + "???" tooltip for locked recipes; (2) greyed-out icon + missing ingredients highlighted in red inside tooltip; (3) full-color highlight when all ingredients are ready50. | Late-game inventory bloat drives players toward spreadsheets51 and UI overhaul mods like Farmer's Notebook (tabbed daily journal) and GMCM (8 px rounded cards, soft shadows, modified-item dots)52. | Directly governs Kitchen OS's Unlocked / Workaround / Locked Codex states without forcing users to parse dense filter tables. |
| Overcooked & PlateUp! | Overcooked's top-left HUD order tickets combine dish icon, ingredient stack, and urgency bar, while hand-drawn chalkboards scaffold multi-step recipes54; PlateUp!'s Blueprint Cards color-code border states (staple, unowned staple, upgraded), separate plated mains from non-plated dessert pies, and add a "ping for info panel" toggle for veterans56. | Overcooked's flashing red expiration alarms and stove-fire penalties create time anxiety54—antithetical to relaxed weekday cooking. | Adopt high-contrast step/ingredient iconography, distinct visual framing for Batch Base vs. Plated Meal vs. Dessert, and PlateUp!'s low-clutter veteran view56. |
| Duolingo & Finch | Duolingo's chunky 3D tactile buttons and short celebratory audio chimes reinforce completion57; Finch's non-punitive active-day rewards never penalize missed days and historically boosted rewards on low-energy mood check-ins60. | Duolingo's neon candy palette (#58cc02, #1cb0f6) and cheering owl mascot58 trigger the childish-cartoon trap; Finch's connector lines caused streak anxiety when users mistook them for consecutive-day streaks62. | Borrow 3D button physicality and sub-500 ms chimes in warm terracotta/sage tones, plus Finch's guilt-free Low-Battery Escape Hatch and active-day Dessert Reward slot. |

#### Adapting the RPG Equipment Loadout for a Daylight Web App

Hardcore MMO loadout screens alienate everyday cooks because they pair pitch-black backgrounds with glowing neon rarity beams and microscopic stat spreadsheets. Kitchen OS instead adapts Astroneer's semi-diegetic physical slot clarity—where occupied sockets, capacity, and attached gear are readable directly on the object64—together with PlateUp!'s semantic blueprint borders56 into a Daylight Workbench Pegboard.

Every equipment slot conveys ownership and active status through physical elevation and border geometry rather than checkbox lists or text labels like "Status: Active". Equipped Owned Gear rises forward on a glazed stoneware tile (#FFFDF8) framed by a 2 px solid herb-sage border (#2E6A4E), a 3 px darker bottom edge bevel, and a compact active-burner corner indicator, sitting noticeably proud of the tray like a tool resting on a counter. Unequipped Owned Gear (e.g., an appliance tucked in a cabinet) drops recessed inside a sunken clay socket (#ECE4D6) with a subtle inner top shadow (inset 0 2px 5px rgba(46, 32, 22, 0.12)), 0.65 icon opacity, and a 1.5 px muted stoneware rim. Unowned "+1 Upgrade" Gear renders as a dashed drafting blueprint slot (1.5 px dashed #857665, yielding 3.97:1 contrast against #F7F3EB parchment and satisfying WCAG 2.2 SC 1.4.11 non-text contrast ≥ 3.0:13) displaying a monochrome tool silhouette and a compact unlock connector pill (+14 dishes). Tapping an owned slot toggles equipped status in 34 ms with a soft woodblock click and immediate recipe-count update; tapping a blueprint slot opens the What-If Unlock Drawer directly without multi-menu detours.

#### Game-Style Recipe Cards (The Glancable Item-Tooltip Pattern)

Recipe cards devolve into spreadsheets whenever they stack six rows of labeled metadata (Protein: 42g | Fat: 11g | Cost: 75 EGP | Time: 8 min). Fusing NYT Cooking's strict four-step card reading hierarchy (1. Image → 2. Title → 3. Metadata/Byline → 4. Action)65 with Genshin Impact's iconographic item cards35 and Potion Craft's two-tier tooltip separation2 produces a disciplined five-zone Dish Card alongside the three-state Gear Socket and exploded 3D CTA primitive.

![Figure 1: Tactile Culinary Workbench Card, Gear Sockets & 3D Pushable CTA Anatomy](../design/references/01-component-anatomy.png)

Inside this five-zone Dish Card, visual density stays strictly capped so cooks scan a full row in under two seconds. Zone 1 (4:3 Dish Plate) prioritizes appetite appeal across the upper unobstructed two-thirds of the photograph. Zone 2 (Corner Anchors) permits at most two compact overlays: top-start carries the Level 1–3 Mastery Seal (a restrained circular brass or sage stamp displaying Roman notches I, II, or III rather than bright cartoon stars), while bottom-start inside the Warm Espresso scrim holds the Prep Time Pill (8 min) beside up to three 18×18 px monochrome Required Gear Icons. Zone 3 (Editorial Title) sits immediately under the photo clamped to two lines (line-clamp: 2) so multi-line Arabic or English titles never break card-grid heights65. Zone 4 (Tabular Stat Strip) displays exactly three figures separated by vertical hairlines—Protein (42g), Fat (11g), and Cost (75 EGP)—rendered with font-variant-numeric: tabular-nums and concise unit suffixes rather than redundant key labels. Zone 5 (Progressive Disclosure) follows Potion Craft's Extra Big Tooltip split2: batch-base lineage, ingredient scaling, and flavor-rotation tags live in an expandable detail sheet or desktop popover rather than crowding browse grids.

#### Lightweight Pure-Web "Game Feel" (Tactile Polish Without WebGL)

Game-feel theorist Steve Swink defines responsive virtual physicality around a < 100 ms real-time correction loop paired with spatial cues and sensory polish66, while academic surveys of game feel warn that excessive decorative "juice" (screen shake, nonstop particle bursts) degrades usability by obscuring which elements hold mechanical significance67. Kitchen OS achieves high-craft tactile game feel in under 5 KB of CSS and zero WebGL by coordinating five browser-native mechanisms.

First, implement three-layer GPU-composited 3D pushable buttons rather than animating box-shadow or border-bottom-width (which trigger layout/paint passes). Following Josh Comeau's architecture, wrap three <span> layers (.shadow, .edge, .front) inside a semantic <button> where .front dictates element flow dimensions and .edge carries a horizontal linear-gradient darkening the outer 8% edges to mimic light falling around rounded stoneware1. Animate only transform: translateY() with will-change: transform: at rest .front sits at -4 px and .shadow at +2 px; on :hover .front rises to -6 px (250 ms cubic-bezier(0.3, 0.7, 0.4, 1.5)) with filter: brightness(110%); on :active press .front snaps down to -2 px in 34 ms (~2 frames at 60 fps), returning to equilibrium over 600 ms cubic-bezier(0.3, 0.7, 0.4, 1)1. Pair every pushable control with outline-offset: 4px, :focus:not(:focus-visible) { outline: none }, -webkit-tap-highlight-color: transparent, and user-select: none1.

Second, break sterile SaaS flatness with a cached procedural SVG feTurbulence grain tile. Defining an inline SVG filter with <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" stitchTiles="stitch"> desaturated via <feColorMatrix type="saturate" values="0"> and embedded as a fixed 200×200 px data-URI background-image at 3%–5% opacity (mix-blend-mode: multiply or soft-light) adds subtle ceramic/paper tooth with zero external raster assets68. Apply the grain strictly as a static tiled background on outer canvases and blueprint frames—never as a live SVG filter: across scrolling regions, and never directly beneath dense body copy where speckle erodes readability69.

Third, replace stiff CSS ease-in-out curves with physically derived CSS linear() springs, now broadly supported across browser engines without requiring a JavaScript physics bundle73. Drive the Mastery Stamp Thud (scale(1.35) rotate(-6deg) → scale(1) rotate(-2deg) over 520 ms, overshooting smoothly to 1.152) when logging a dish, and trigger a 3D Card-Flip Unlock (rotateY(180deg), perspective: 900px, backface-visibility: hidden) when the Daily Protein Dessert Reward Slot crosses the user's daily protein goal3. Under @media (prefers-reduced-motion: reduce), disable spatial flips and overshoot in favor of 180 ms opacity crossfades (WCAG 2.3.3)72.

Fourth, elevate micro-progress with segmented recessed troughs and point-of-action pills. Render the Daily Protein Bar as a 14 px sunken clay channel (#ECE4D6 with inset top shadow) divided by subtle ticks into daily meals and an 80% Dessert Unlock Notch. Checking off an assembly smoothly expands the sage fill along the logical reading axis while spawning a localized +42g floating pill directly beside the card—adapting Potion Craft's contextual notification pattern so users never scan across the screen to a detached SaaS toast corner2.

Fifth, layer a zero-KB procedural Web Audio API sound palette. Tasteful micro-audio remains rare on the web and disproportionately elevates perceived physicality when every cue stays brief, consistent, and strictly non-blocking59. Because Kitchen OS operates offline-first, synthesize four quiet acoustic cues using Web Audio API primitives (OscillatorNode, BiquadFilterNode, GainNode79)—keeping every routine cue under the 500 ms app sound-design ceiling82, offering a 1-tap header mute toggle persisted in localStorage78, never relying on sound alone for critical alerts77, and unlocking iOS Safari's suspended AudioContext by calling resume() and starting a zero-gain buffer node inside the first touchend/click/keydown gesture stack while recovering from interrupted OS states on visibilitychange17. (If recorded acoustic foley sprites are added later, Josh Comeau's use-sound hook provides a ~1 KB gzip React wrapper over Howler77.)

| Interaction Event | Max Duration | Recommended Procedural Web Audio Recipe (OscillatorNode + BiquadFilterNode + GainNode) | Visual Pairing |
| --- | --- | --- | --- |
| Gear Toggle / Step Check | 65 ms | Filtered triangle-wave woodblock click (320 Hz → 180 Hz exponential ramp, 1200 Hz low-pass, peak gain 0.12). | 34 ms button depression + stoneware elevation change. |
| Assembly Step Complete | 180 ms | Warm sine marimba major third (523.25 Hz C5 → 659.25 Hz E5, 8 ms attack, exponential decay). | Stepper segment fill + floating +42g pill. |
| Single-Burner Timer Done | 420 ms | Two-strike brass kitchen bell (sine pair 880 Hz + 1318.5 Hz, gentle gain tail; repeats gently only until dismissed). | Pulsing amber timer chip + optional vibration. |
| Dessert Reward Unlocked | 480 ms | Soft rising major-ninth arpeggio (C5 → E5 → G5 → D6, 60 ms stagger, warm low-pass filter). | 520 ms 3D card-flip reveal + brass stamp settle. |

#### Avoiding the Two Traps: Quantitative Boundaries

Vague aesthetic words ("cozy," "editorial," "playful") fail when translated by code-generation agents. The falsifiable boundaries below lock Kitchen OS inside the Adult Tactile Culinary Workbench zone—blocking drift toward either sterile B2B SaaS or juvenile cartoon RPG chrome.

| Visual Dimension | Trap A: Sterile B2B SaaS Dashboard (Ban) | Target: Tactile Culinary Workbench (Enforce) | Trap B: Childish Cartoon / Gimmicky RPG (Ban) |
| --- | --- | --- | --- |
| Canvas & Surface | Pure #FFFFFF on cold #F8FAFC / #F1F5F9 gray; zero material tooth70. | Warm linen #F7F3EB canvas, glazed stoneware #FFFDF8 cards, recessed #ECE4D6 trays, 3–5% SVG paper grain3. | Torn parchment scrolls, wood-plank backgrounds, or textured noise behind body text. |
| Accent Chroma | Generic tech blue (#3B82F6—fails AA on white at 3.68:1), purple/indigo aurora gradients3. | Low-to-medium chroma culinary pigments (oklch chroma 0.07–0.16): Terracotta #B84723, Herb Sage #2E6A4E, Honey #955D003. | Neon candy hues (oklch chroma > 0.22, e.g., #58CC02 lime green) or rainbow rarity tiers35. |
| Borders & Depth | Flat 1 px #E2E8F0 lines + wide cool-gray drop shadows (rgba(0,0,0,0.08)). | 1.5 px warm stoneware rims (#D6CBB8/#857665), tight warm-umber contact shadows (#2E2016), 3–4 px 3D CTA bevels1. | Heavy 3–4 px pure-black comic strokes (#000000), hard neo-brutalist offset blocks, or ornate filigree gold frames. |
| Corner Radius | Uniform 6–8 px everywhere or boxy 2 px enterprise grids. | Intentional stoneware scale: 16 px cards, 12 px buttons/slots, 8 px inner chips, 9999 px status pills. | Over-inflated 28–32 px squishy bubble containers and balloon typography57. |
| Typography Voice | Single geometric grotesque (Inter / Roboto) across every role57. | High-character editorial display (Fraunces / El Messiri) paired with matched UI sans (IBM Plex Sans / Arabic) + tnum metrics5. | Pixel-art fonts, comic display faces, or ornate Diwani/Blackletter scripts inside functional controls86. |
| Feedback & Progression | Detached top-right toast bars, flat checkboxes, zero celebration. | Contextual +42g pills, 34 ms click detent, brass Mastery stamp thud, 180° Dessert flip, guilt-free Escape Hatch1. | Animated cheering owl mascots, full-screen confetti bursts, XP popups, HP damage, or streak-loss shaming61. |

### 2. Visual Cookbook and Recipe Display UX: Appetite, Clarity, and Missing-Photo Resilience

Designing for active cooking diverges sharply from general web content because of physical environment constraints. An industry review citing 2024 Coolest Gadgets/Electroiq figures estimates that 80% of recipe-app usage occurs on smartphones84, frequently propped on a counter at arm's length with wet or oiled hands under uneven kitchen lighting14. Auditing ten major culinary platforms alongside print editorial design reveals concrete structural patterns—and exposes where public UX documentation is sparse.

#### Cross-Platform Culinary UX Audit

| Culinary App / Benchmark | Verified Signature UX Strength | Limitation / Caveat for Kitchen OS | Adopted Pattern |
| --- | --- | --- | --- |
| NYT Cooking | Benchmarks editorial hierarchy with serif headings (Cheltenham/Karnak) + sans body (Franklin Gothic), strict 8 dp/4 dp spacing grid, 8-shade neutral gray restraint (reserving pure black for logo), visually distinct cards for Recipes vs. Collections vs. Guides, and non-autoplaying static video thumbnails65. | Subscription-curated single catalog; no gear-tree filtering14. | Strict 4-element card hierarchy (Image → Title → Meta → Action), distinct framing per culinary entity archetype, zero autoplaying video. |
| ChefSteps | Standardizes gram weights across savory and baking recipes with built-in scaling tools and clear visual technique checkpoints87. | Pro-culinary focus assumes specialized gear (sous vide, ovens). | Default gram-first scaling in Batch Mode + explicit visual technique checkpoints adapted for single-hotplate cooking. |
| Serious Eats | Uses comparative visual doneness cues (e.g., showing properly whipped vs. overwhipped cream) so cooks judge state by sight rather than blindly trusting clocks89. | Long-form articles require heavy scrolling if copied directly into mobile cook mode. | Collapsible "What to Look For" sensory doneness drawers inside First-Time Guided steps. |
| Crouton | Focused single-step Cook Mode, auto-detected tap-to-start inline timers pinned to a persistent heads-up display (HUD), and hands-free step advancement (even TrueDepth camera wink controls on iOS)91. | Apple-ecosystem native only; limited data export94. | Tap-to-start inline timer chips spawning a persistent floating active-burner HUD chip across steps. |
| Mela | Editorial Apple-native typography, large-type Cook Mode readable at arm's length, and plain-text Cooklang syntax support94. | Apple-only; lacks automatic inline ingredient quantities inside arbitrary scraped URLs95. | Large arm's-length step typography (20 px EN / 22 px AR) and structured token parsing for inline ingredients. |
| Pestle | Imports social video recipes (Reels, TikTok, YouTube) into guided Cook Mode with voice control, timers, and scaling conversion98. | Strongest features locked to Apple ecosystem; free tier caps saved recipes98. | Multi-source import pipeline (YouTube/web/cookbook) feeding directly into wake-locked guided steps. |
| SideChef | Recognized for stove-side guided cooking, voice interaction, and personalized step pacing that reduces friction for everyday cooks98. | Heavy catalog/content footprint compared to a focused offline PWA. | Linear step-pacing with clear pre-cook tool and ingredient readiness checks. |
| Mob Kitchen | Displays full nutrition and high-protein macros alongside weekly batch-friendly plans, portion scaling, ingredient-based search, and wake-locked steps15. | Closed catalog (cannot plan external recipes); no public pixel-level design system teardown available15. | Prominent macro badges without "diet-app" clinical framing; weekly batch-prep flow integration. |
| Jow | Streamlines budget-aware weekly menus into fast shoppable workflows so the app feels like a guided daily helper rather than a dense database16. | Users report rigid checklist friction (e.g., blocking shopping completion)105; internal UI specs undocumented. | Keep Kitchen OS's Today Command View fast and decision-light, never blocking completion behind rigid mandatory checklists. |
| Cookpad | Cooksnaps turns finished-dish photos into a lightweight completion, journaling, and validation loop across real home kitchens106. | Community-sourced visual quality varies widely106. | Solo "Cook & Snap to Unlock" loop replacing Fog-of-War blueprint cards with the user's real plate photo on first cook. |
| Print: Salt, Fat, Acid, Heat | Pairs accessible hand-inked botanical/ingredient illustrations (Wendy MacNaughton) with sensory landmarks (translucent → caramelized onions, emulsion textures) to teach cooking intuition108. | Linear book format lacks interactive timers or scaling. | Ink-line vessel illustrations for Blueprint placeholders + sensory heat/texture cues in single-pan stovetop steps. |

#### Aspect Ratios, Warm Espresso Scrims, and Viewport Math

Google's Recipe Structured Data standardizes recipe photography across three aspect ratios: 16:9, 4:3, and 1:1111. Selecting among them on a 390×844 px smartphone (358 px card inner width after 16 px inline margins) creates a sharp ergonomic trade-off between plate framing and above-the-fold actionability. Meanwhile, overlaying badges on bright food highlights (white yogurt, steamed rice, pale stoneware) routinely breaks WCAG AA contrast unless scrim opacity is calculated over worst-case #FFFFFF pixels3.

![Figure 2: 4:3 Card Aspect Ratio & Warm Espresso Scrim Contrast Audit](../design/references/02-aspect-and-scrim.png)

Two falsifiable framing rules emerge from these calculations. First, lock primary Dish Cards to aspect-ratio: 4 / 3 (object-fit: cover), which renders at 268 px (31.8% of mobile viewport height) and 285 px on a 3-column 1280 px desktop grid—framing round skillets and bowls naturally without the awkward horizon cropping of 16:9 (201 px) or the scroll fatigue of 1:1 (358 px, 42.4%) and 4:5 (448 px, 53.1%)3. Second, never set body paragraphs atop photography113; confine overlaid time/gear pills to the bottom 26% of the frame over a three-stop Warm Espresso scrim (linear-gradient(to top, rgba(30, 22, 18, 0.85) 0%, rgba(30, 22, 18, 0.72) 26%, rgba(30, 22, 18, 0) 56%)). Because the entire 0%–26% text zone stays at alpha ≥ 0.72 (reaching 0.85 at the bottom edge), warm-white text maintains 6.99:1–11.13:1 and gold badges maintain 5.12:1–8.16:1 even against pure #FFFFFF highlights, while the upper 44% of the dish remains completely untouched3.

#### Visually Distinguishing Kitchen OS's Three Culinary Archetypes

Echoing NYT Cooking's rule that structurally distinct entities require distinct card geometry65 and PlateUp!'s visual split between plated mains and non-plated desserts56, Kitchen OS visually differentiates its three core food types across frame, surface, and metadata.

| Visual Property | Batch Component (Neutral Ingredient Base) | Assembled Meal (Final Plate) | Daily Protein Dessert Reward |
| --- | --- | --- | --- |
| Mental Model | Genshin Impact "Process" output; labeled deli-prep container34. | NYT Cooking / TotK finished dish card21. | Finch / cozy RPG earned daily reward token60. |
| Image Aspect Ratio | 1:1 (88×88 px compact inset tile on mobile row, or 1:1 prep grid)3. | 4:3 full-bleed plate photo (268 px tall on 390 px mobile)3. | 16:9 horizontal reveal banner on Today View (1:1 in Codex). |
| Surface & Frame | Recessed clay tint (#ECE4D6), 1.5 px dashed #857665 prep-tape border, top tag "WAVE 1 · 4 DAYS". | Raised glazed stoneware (#FFFDF8), 1.5 px solid #D6CBB8, tight umber bottom contact shadow. | Honey-cream surface (#FDF1D6) framed by a 2 px solid #8C2D46 cocoa-berry rim + wax-seal badge. |
| Primary Metrics | Total yield (800g), active burner time (25 min), portions left (3/4). | Assembly time (8 min), Protein (44g), Fat (12g), Cost (75 EGP). | Protein bonus (+28g), no-oven badge, Unlock State (48g away → Ready to Claim). |
| Visual Subject | Overhead storage container, spiced base bowl, or ink-line vessel illustration108. | Plated final assembly with bright herb/sauce contrast. | Plated dessert (e.g., dusted cocoa no-bake protein tiramisu) revealed via 3D flip upon threshold hit. |

#### Cook-Time Visual Clarity: "First-Time Guided" vs. "Mastered Pro Card"

Kitchen UX studies—including the SavR 5-day design sprint13, Dishcovery user interviews14, and power-cook analyses of Mela, Paprika, and RecipeStripper94—converge on two recurring stovetop pain points: repeatedly scrolling upward to verify ingredient quantities while hands are messy, and forcing experienced cooks through slow beginner step cards while leaving novices under-supported13. Binding Cook Mode density directly to Kitchen OS's Level 1–3 Recipe Mastery (with a 1-tap Guided | Pro override pill in the header) resolves both needs simultaneously.

In Level 1 — First-Time Guided Mode (default for 0–1 completions), Kitchen OS enters a focused single-step viewport modeled on Crouton and SideChef84 with arm's-length typography (20 px English / 22 px Arabic). Every step embeds inline highlighted ingredient pills carrying scaled gram quantities directly inside the instruction prose (e.g., "Sear [200 g Chicken Base] in [1 tsp Olive Oil] on Medium-High") so the cook never scrolls back to an ingredient table95. Detected durations render as tap-to-start inline timer chips ([⏱ 04:00]) that spawn a persistent floating burner timer in the top HUD91. Below the step sits an expandable "What to Look For" Sensory Doneness Card translating Serious Eats and Salt, Fat, Acid, Heat landmarks to single-hotplate, deep-granite-pan cooking: oil shimmering cleanly before adding protein, onion edges turning translucent before garlic enters, pan fond shifting to copper-amber before deglazing, and whipped cream holding soft ribbons under a hand mixer90.

Once a recipe reaches Level 2–3 — Mastered Pro Card (borrowing the cognitive reward of Genshin Impact's Auto-Cook unlock35 and SavR's advanced-cook testing13), Kitchen OS switches automatically to a single zero-scroll Chef's Ticket inspired by Overcooked's glanceable sequence cards55. A compact scaled gram strip sits at the top above 3–5 terse action lines featuring bold heat cues (MED-HIGH, LOW COVERED) and 1-tap inline timer chips, collapsing visual-cue explanations into optional tap-to-peek drawers (echoing PlateUp!'s veteran clutter reduction56).

#### Designing Around Missing Photos: Blueprints, Cook-and-Snap, and Automated Provenance

Offline-first personal recipe libraries inevitably contain newly imported or no-oven-adapted recipes without dish photos. Showing broken gray camera icons ruins appetite and breaks the game metaphor. Kitchen OS resolves missing media through three layered fallbacks.

First, any uncooked recipe lacking imagery renders as an Undiscovered Dish "Fog-of-War" Blueprint Card synthesizing Stardew Valley's locked silhouettes50, Potion Craft's ? map markers37, PlateUp!'s blueprint frames56, and Carrel's deterministic book-cloth cover fallback116. The 4:3 frame fills with warm drafting parchment (#EFE9DC), a subtle 16 px architectural CSS grid (#D3C8B5), a deterministic 1.75 px monochrome ink vessel illustration (#56493F, 7.17:1 AAA contrast3) mapped from 10 culinary silhouettes (Deep Granite Skillet, Grain Bowl, Chopper Dip/Salad, No-Bake Dessert Cup, Egg Pan, Wrap/Flatbread, Soup Pot, Whipped Mousse, Prep Jar, Protein Shake), a subtle corner swatch hashed from the dish's flavor profile, and a compact bottom stamp: BLUEPRINT · SNAP ON 1ST COOK.

Second, completing a blueprint-state recipe triggers a Solo "Cook & Snap to Unlock" Loop adapted from Cookpad's Cooksnap validation habit106. The completion sheet invites the cook to snap their plated meal via <input type="file" accept="image/*" capture="environment"> alongside an equally prominent "Skip for Now" button so logging is never gated. Client-side code center-crops the capture to 4:3 (maximum 960×720 px), compresses via canvas.toBlob(..., 'image/webp', 0.82), stores the Blob in IndexedDB for offline persistence, plays the marimba chord, and runs a 3D card flip replacing the blueprint with the user's real photograph.

Third, when importing external recipes, an automated client-side provenance pipeline extracts real photography before falling back to a Blueprint Card:

| Import Source | Deterministic Extraction Pipeline | Critical Browser / Offline Pitfalls & Mitigations |
| --- | --- | --- |
| Web Recipe URLs | Parse <script type="application/ld+json"> for @type: "Recipe" (including @graph arrays); read image whether string, string[] (preferring 4:3 or 16:9), or ImageObject.url; fallback to primaryImageOfPage, then <meta property="og:image">111. | Browser CORS blocks direct cross-origin fetches; provide paste-HTML / share-sheet import or an optional lightweight proxy118. Immediately cache the winning image as a local IndexedDB Blob for offline use and discard generic site logos or tiny thumbnails111. |
| YouTube Cooking Videos | Parse the 11-character video ID locally (watch?v=, youtu.be/, shorts/, embed/); probe https://i.ytimg.com/vi/${id}/maxresdefault.jpg (1280×720) → sddefault.jpg (640×480, native 4:3) → hqdefault.jpg (480×360, native 4:3) → mqdefault.jpg (320×180)119. | Never assume maxresdefault.jpg exists119; inspect loaded image availability and dimensions before accepting, falling back down the chain, and store the title plus local WebP thumbnail so later video deletion or privacy changes never break the card119. |
| EPUB Cookbooks (Client-Side) | Unzip .epub locally via JSZip or native DecompressionStream; parse META-INF/container.xml with DOMParser to locate the .opf package; walk <manifest> and <spine> to extract recipe chapter <img> assets (resolving relative paths) or the OPF cover image116. | Never hardcode OEBPS/content.opf; always resolve from container.xml full-path124. Keep decompression 100% browser-local with zero server upload and store extracted plates as IndexedDB Blobs116. |
| PDF Cookbooks (Client-Side) | Load pdfjs-dist with an off-main-thread Web Worker (GlobalWorkerOptions.workerSrc); scan page.getOperatorList() for OPS.paintImageXObject, OPS.paintJpegXObject, OPS.paintInlineImageXObject, OPS.paintImageXObjectRepeat, and OPS.paintXObject; render bitmaps to offscreen <canvas> → WebP Blob126. | Critical PDF.js trap: Repeated images whose IDs begin with "g_" are cached on page.commonObjs rather than page.objs—querying only page.objs.get() throws "Requesting object that isn't resolved"19. Skip small mask artifacts, call bitmap.close() to prevent GPU memory leaks, and revoke temporary Blob URLs126. |

### 3. Color Systems, Typography, and Arabic (RTL) Game-UI Craft

#### Appetite Psychology vs. SaaS Coldness: Evidence-Calibrated Color Strategy

Sensory food research confirms that meal interest begins visually ("people eat first with their eyes") and that photographic vibrancy, arrangement, and surrounding tableware hues shape flavor expectations and willingness to eat10. Yet generic UX blogs routinely overstate the science into a simplistic "red = hungry, blue = diet" binary. The empirical literature points to a more disciplined interface rule:

Warm hues frequently associate with positive gastronomic responses—a 2025 plating preprint (n = 295, testing red, yellow, and blue arrangements) found red plating achieved the highest hedonic acceptance (7.27 vs. 7.03 blue and 6.82 yellow) and strongest positive descriptors, aligning with hospitality menu literature favoring warm accents131. However, Charles Spence's review of background-color studies in Food Quality and Preference documents three separate experiments where serving indulgent food on saturated red plates reduced consumption (participants ate over twice as much chocolate from white plates than from red plates due to avoidance signaling)10. Similarly, a controlled 2020 placebo experiment (n = 448 women) demonstrated that artificially coloring food photos red, blue, or grayscale lowered eating propensity relative to natural colors (p < 0.001), while colored backgrounds alone did not alter wanting without verbal framing11.

Cold tech-blue and violet nevertheless remain poor choices for a cooking workbench for three grounded reasons. First, blue rarely occurs in natural savory food (sometimes cuing inedibility or mold11), blue lighting decreased intake in men (though not women) in Cho et al. (2015)11, and global crossmodal surveys (n > 5,000) map blue and purple beverages to artificial sweetness, mint, raspberry, or blueberry rather than warm home-cooked meals134. Second, standard SaaS blue (#3B82F6 on #FFFFFF) registers only 3.68:1 contrast—failing WCAG AA3—and visually mimics enterprise ticket trackers83. Third, Spence notes that saturated backgrounds distort adjacent food hues via simultaneous contrast (yellow eggs look paler on yellow plates; green salad looks duller on green plates)10.

Accordingly, Kitchen OS applies The Ceramic Plate Principle: keep primary canvases and cards in warm, low-chroma stoneware and unbleached linen (oklch chroma 0.007–0.021, lightness 0.92–0.99, warm ochre hue 82°–89°) so food photography retains uncorrupted color vibrancy, while roasted terracotta, herb sage, saffron honey, and cocoa-berry supply grounded interactive contrast2.

#### Three Verified WCAG 2.2 AA/AAA Palettes (+ Evening Stovetop Dark Mode)

Every text pairing, primary button face, badge fill, and interactive slot border (WCAG 2.2 SC 1.4.11 ≥ 3.0:1) across the three daylight options and Evening Stovetop dark variant below was verified against WCAG relative luminance equations3.

![Figure 3: Culinary Workbench Palettes & WCAG 2.2 Contrast Audit](../design/references/03-palettes-wcag.png)

| Semantic Role | Palette 1: Terracotta & Stoneware (Recommended Primary) | Palette 2: Cairo Spice & Clay Hearth (Richer Warmth) | Palette 3: Olive & Linen Studio (Calm Editorial) | Evening Stovetop Mode (Dark Variant for Palette 1) |
| --- | --- | --- | --- | --- |
| bg.canvas (Workbench) | #F7F3EB (Warm Linen) | #F4ECE1 (Tahini Sandstone) | #F4F3EE (Unbleached Cotton) | #1C1714 (Cast-Iron Skillet) |
| bg.surface (Card) | #FFFDF8 (Glazed Stoneware) | #FBF7F0 (Cream Ceramic) | #FFFFFF (Matte Porcelain) | #27201C (Seasoned Walnut) |
| bg.inset (Gear Tray) | #ECE4D6 (Recessed Clay) | #E5D8C5 (Clay Socket) | #E6E4DC (Limestone Tray) | #14100E (Deep Cast Slot) |
| ink.primary (Body) | #261E1A (16.10:1 AAA) | #241914 (16.06:1 AAA) | #1F2421 (15.76:1 AAA) | #F6EFE4 (15.55:1 AAA) |
| ink.secondary (Meta) | #5E5047 (7.61:1 AAA) | #5C493E (7.94:1 AAA) | #515A52 (7.16:1 AAA) | #C2B4A3 (8.76:1 AAA) |
| accent.primary (CTA) | #B84723 (5.30:1 AA w/ white) | #B53D1B (5.76:1 AA w/ white) | #366343 (6.95:1 AA w/ white) | #E87A54 (6.21:1 AA w/ #1C1714) |
| accent.edge (3D Side) | #873015 (Kiln Shadow) | #7F270E (Smoked Paprika) | #23432C (Deep Olive) | #A54424 (Ember Edge) |
| accent.secondary (Hit / Heat) | #2E6A4E (Herb Sage, 6.39:1 AA) | #2F663C (Molokhia Green, 6.80:1 AA) | #B84A24 (Copper Heat, 5.19:1 AA) | #68C294 (Bright Herb, 8.23:1 AAA) |
| accent.honey (Mastery) | #955D00 (5.37:1 AA; 4.87:1 on #FDF1D6) | #8E5600 (5.65:1 AA; 5.13:1 on #FAEBD0) | #8B5B00 (5.84:1 AA; 5.05:1 on #F7EED7) | #F2B649 (8.83:1 AAA; 7.45:1 on #3A2C16) |
| accent.berry (Dessert) | #8C2D46 (8.14:1 AAA w/ white) | #7D2E46 (8.93:1 AAA w/ white) | #7C3650 (8.40:1 AAA w/ white) | #E5859E (6.92:1 AA w/ #1C1714) |
| status.warn (Workaround) | #9A4A0A (5.40:1 on #FCECD9) | #974808 (5.36:1 on #F9E7D2) | #944A0B (5.50:1 on #FBEAD6) | #F0A254 (6.86:1 on #382616) |
| border.strong (Slot) | #857665 (3.97:1 vs canvas) | #7F6A56 (4.38:1 vs canvas) | #737970 (4.02:1 vs canvas) | #7E6E61 (3.63:1 vs canvas) |

Evening Stovetop Dark Mode avoids pure #000000 (using cast-iron #1C1714 so elevation shadows stay visible and glare drops during late-night prep) and shifts accents 100–200 lightness steps brighter paired with dark #1C1714 button labels so every primary control exceeds 6.2:1 contrast3.

#### Bilingual Typography Pairing (English LTR + Arabic RTL) and the Tabular-Numeral Trap

Bilingual interfaces routinely break down in Arabic because engineers rely on unmanaged system fallbacks (Tahoma, DejaVu Sans), inherit tight Latin 1.1–1.5 line heights that collide with Arabic ascenders/descenders and diacritics (tashkeel), or select popular Google Fonts without testing OpenType tabular numeral (tnum) support4. An empirical November 2026 audit of 12 major Arabic web fonts (aniq-ui.com) exposes wide divergences in default line-height, sentence width, and digit alignment that directly govern Kitchen OS's macro counters, EGP pricing, and stovetop timers5.

![Figure 4: Empirical Benchmark of 12 Arabic Web Fonts](../design/references/04-arabic-fonts-benchmark.png)

Two open-source Google Fonts pairings directly solve Kitchen OS's dual demand for cookbook warmth and tabular numeric precision. Pairing A — Editorial Cookbook + Game HUD (Recommended Primary) sets English recipe titles in Fraunces (variable serif utilizing SOFT: 50, WONK: 1, and optical-size opsz axes for tactile printed warmth85) and Arabic recipe titles in El Messiri (600–700, variable, 11.8 KB, Naskh-inspired brush curves that harmonize with Fraunces without sacrificing legibility5). Never apply El Messiri to numeric stat strips—its digits are proportional and render Arabic-Indic 7/8 as rounded U/∩ shapes5. All UI controls, ingredient lists, cooking instructions, and stat readouts use IBM Plex Sans (English) paired with IBM Plex Sans Arabic (400, 500, 600, 700 — specifically drawn by IBM to harmonize baseline, x-height, and stroke weight across bilingual layouts, and the narrowest tested Arabic UI sans at 1,479 px test sentence width vs. 1,841 px in Alexandria, curbing overflow on 390 px mobile chips5).

For Egyptian (ar-EG) numeric consistency, lock Western digits (0123) across both languages via Intl.NumberFormat('ar-EG-u-nu-latn') so JSX strings and date/currency formatters never mix 1234 with ٢٠٢٦4. Because IBM Plex Sans Arabic ships tabular Western digits by default, countdown timers (08:45), protein macros (42g), and prices (75 ج.م) remain rock-steady without horizontal jitter5. Should Kitchen OS later expose an optional Arabic-Indic numeral setting (ar-EG-u-nu-arab), swap .stat-num to Noto Sans Arabic (47.8 KB, dual-script tabular by default) or Vazirmatn (20.6 KB, Arabic-Indic tabular via tabular-nums) because neither IBM Plex Sans Arabic nor Cairo provides tabular Arabic-Indic digits5. Pairing B — Ultra-Light Offline Bundle (Minimum-Payload Alternative) pairs Fraunces + Inter (English) with a single variable Cairo file (13.1 KB at weight 400, weights 200–1000, tabular Western digits by default, friendly rounded Kufi geometry4) for minimal offline PWA cache size.

Six CSS and data-layer rules complete Arabic typographic craft: set explicit line-height: 1.75 for Arabic body copy and 1.35 for Arabic headings (never normal or Latin 1.1–1.5)5; enforce letter-spacing: 0 across all :lang(ar) selectors so cursive letterforms never fracture86; size Arabic UI text +2 px (~1.125×) larger than equivalent Latin text (minimum 15–16 px body) while allowing ~20% extra horizontal breathing room on pills and buttons since Arabic strings average ~1.2× English character count86; ban synthetic italics and uppercase transforms on Arabic86; isolate compound fractions (92 / 140g) and clocks (04:30) inside <span dir="ltr" style="unicode-bidi: isolate"> so BiDi reordering never reverses pairs139; and normalize offline Arabic Codex search by collapsing hamza (أ/إ/آ → ا), ya (ى → ي), ta marbuta (ة → ه), tatweel (ـ), and diacritics prior to matching4.

#### RTL Game-UI Mirroring Rules and Pitfalls

Setting dir="rtl" on <html> flips document flow automatically, but game interfaces combine directional narrative progression (which must mirror) with clocks, physical cookware, and transport icons (which must not mirror)138. Moreover, CSS transform: translateX() remains physical under dir="rtl"—causing the single most frequent RTL motion bug where tapping "Next Step" animates the incoming card backward138.

| Game-UI Element in Kitchen OS | Mirror in Arabic RTL? | Concrete CSS / React Engineering Rule |
| --- | --- | --- |
| Daily Protein Progress Bar | Yes (Right → Left) | Use logical flexbox/grid flow or transform-origin: inline-end so fill grows right-to-left toward the left-side 80% Dessert Unlock notch138. |
| Batch Mode Linear Stepper | Yes (Right → Left) | Step 1 anchors at inline-start (right); step progression advances right-to-left140. |
| Circular Stovetop Timer Ring | No (Always Clockwise) | Circular time sweeps clockwise across all locales; never apply scaleX(-1) to circular SVG countdown arcs138. |
| Timer Play/Pause/Reset Controls | No (Keep LTR) | Media transport reflects physical tape direction (▶ points right); wrap playback buttons in dir="ltr"138. |
| Navigation Chevrons & "+1 Unlock" Connectors | Yes (Mirror) | Tag every SVG icon with rtl: 'mirror' \| 'never' \| 'localise'138; apply :dir(rtl) .icon-mirror { transform: scaleX(-1); } so back arrows point right (→)140. |
| Cookware Silhouettes & Food Photos | No (Never Flip) | Physical tools (granite pan handle, hand mixer, chopper) and plated photographs never mirror138. |
| 3D Button Shadows & Workbench Light | No (Stay Physical) | Drop shadows keep physical X/Y offsets across scripts per the CSS Logical spec so workbench lighting stays coherent138. |
| Step & Drawer Slide Motion | Yes (Parameterize) | Declare --slide-dir: 1; on :root and --slide-dir: -1; on :dir(rtl) so translateX(calc(var(--slide-dir) * 100%)) always enters from the logical forward edge138. |
| Card Badges & Step Checkboxes | Yes (Logical Properties) | Use inset-inline-start/inset-inline-end and two-value logical shorthands (margin-inline, padding-inline); avoid proposed 4-value logical shorthands138. Checkboxes sit right of Arabic labels140. |
| Two-Wave Weekly Prep Calendar | Locale-Aware Start | Never hardcode Monday; Egypt's standard workweek runs Sunday–Thursday (with legacy Saturday-start variants)—read week start dynamically from locale configuration4. |

### 4. Concrete Implementation Blueprint for React + W3C DTCG 2025.10

#### Mobile Thumb-Zone Ergonomics and Motion Physics

One-handed kitchen operation on a 390×844 px handset divides screen geometry into three biomechanical reach bands: the Natural Zone (bottom center and lower-middle arc for effortless thumb sweeps), the Stretch Zone (middle edges and upper-center band for filters and card reading), and the Hard Zone (top corners reserved for passive status indicators or infrequent settings)39. While WCAG 2.2 SC 2.5.8 sets 24×24 px as an AA compliance floor, real kitchen ergonomics demand 48×48 px minimum touch targets (44 pt iOS / 48 dp Android) separated by ≥ 8 px gaps, alongside single-tap alternatives for every drag or swipe action (WCAG 2.2 SC 2.5.7)39.

![Figure 5: CSS linear() Spring Physics & 390x844px Thumb-Zone Ergonomics](../design/references/05-springs-and-thumb-zones.png)

#### Four-Screen Component Redesign Specifications (LAYOUT_SPECS.md)

All four screens share an 8 px base spacing grid (with occasional 4 px micro-steps, aligning with NYT Cooking and Material 339), 16 px mobile inline margins (390 px viewport → 358 px inner track), and a 1200 px centered desktop shell (1280 px viewport → 40 px outer margins, 24 px column gutters). Layouts must support landscape orientation (WCAG 2.2 SC 1.3.4) and 200% text scaling (SC 1.4.4) by wrapping horizontal button pairs vertically whenever font scale increases39.

Screen 1: Today Command View

On 390 px mobile, Today Command View uses a single-column vertical flow (grid-template-columns: 1fr; gap: 16px;) anchored above a 64 px 4-tab bottom navigation bar (Today, Codex, Locker, Batch). On 1280 px desktop, it expands to an asymmetric two-column workbench (grid-template-columns: minmax(0, 7fr) minmax(360px, 5fr); gap: 24px;) where the left column stacks the Daily Protein Bar, Hero Next Assembly Card (3:2 editorial frame), and remaining meals, while the sticky right rail hosts the 16:9 Daily Protein Dessert Reward Card, remaining Wave 1/2 base portions, and the Low-Battery Escape Hatch.

| Screen 1 Component | Mobile 390 px Geometry & Zone | Interactive & Tactile Contract |
| --- | --- | --- |
| Header Strip | 56 px height, Hard Zone (top). | Active prep-wave badge (Wave 1 · Sun–Wed4) + 48×48 px Mute toggle + 48×48 px Evening Stovetop dark toggle. |
| Daily Protein Bar | 76 px height, Stretch Zone. | 14 px sunken clay track (#ECE4D6), 4 meal dividers, brass 80% Dessert Unlock marker, isolated dir="ltr" counter (92 / 140g) at inline-end139. |
| Next Assembly Card | 4:3 image (268 px tall) + title + 3-stat strip + 56 px 3D CTA. | Warm Espresso scrim (alpha 0.85 → 0.72 across bottom 26%), 18×18 px gear icons, 34 ms terracotta 3D pushable CTA ("Start 8-Min Assembly"). |
| Dessert Reward Slot | 112 px horizontal card, Natural Zone. | #FDF1D6 fill + 2 px solid #8C2D46 cocoa-berry rim; frosted preview below threshold ("48g protein away"); plays 520 ms stampBounce 3D card flip upon unlock → "Claim Dessert (+28g)". |
| Low-Battery Escape Hatch | 52 px tactile pill docked above Bottom Tab Bar, Natural Zone. | Non-punitive Finch-inspired toggle ("Low Energy? Switch to 3-Min Zero-Cook")61; filters Today queue to fridge-only assemblies with zero red warnings or streak loss. |

Screen 2: Gear Locker (Interactive Equipment Loadout + What-If Unlock Drawer)

On 390 px mobile, a 64 px live header displays "4 Equipped · 38 Playable Recipes" in tabular digits above filter pills (All Gear | Equipped | +1 Upgrades), followed by a recessed #ECE4D6 pegboard tray (padding: 12px) containing a 2-column grid (grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;) of min-height: 124 px appliance tiles. Tapping any Blueprint (+1 Gear) tile raises a bottom What-If Unlock Drawer (max-height: 72dvh, Cozy Drawer Settle 400 ms spring) displaying the appliance icon, "+14 New Recipes Unlocked", a Monster Hunter-style "Pin to Wishlist" toggle46, horizontally scrollable 4:3 preview thumbnails of unlocked dishes, and a 56 px 3D Pushable CTA ("I Got This Gear — Equip Now"). On 1280 px desktop (grid-template-columns: minmax(0, 7fr) minmax(380px, 5fr); gap: 24px;), the left pegboard expands to 3 columns grouped by Heat Source (Single Electric Hotplate), Vessels (Deep Granite Pan), and Prep Tools (Chopper, Hand Mixer), while the What-If Unlock Inspector renders permanently in the right column without a modal overlay.

Screen 3: Recipe Codex / Cookbook Browser

On 390 px mobile, a sticky control header holds an Arabic-normalized instant search input (48 px tall, automatic RTL leading/trailing icon swap141) above a horizontally scrollable 44 px filter chip bar (All, Playable, Workaround, Locked, Batch Bases, Desserts). The primary feed uses a 1-column 4:3 card stack (gap: 16px, optional 2-column 1:1 compact switch). On 1280 px desktop, cards flow into a 3-column editorial grid (grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px;, yielding ~380 px card widths and 285 px tall 4:3 photos3) paired with a 520 px slide-over Recipe Sheet previewing Guided vs. Pro steps.

| Codex Unlock State | Photographic & Surface Treatment | Interactive Affordance |
| --- | --- | --- |
| Unlocked Playable | Full-saturation 4:3 plate photo (or Blueprint card if uncooked), raised #FFFDF8 card, 1.5 px solid #D6CBB8, Level I–III brass Mastery seal. | Opens Recipe Sheet or launches Cook Mode in 1 tap. |
| Workaround Available | Full-saturation photo with 1.5 px solid #9A4A0A warm-amber border and bottom-end chip "Granite Pan Workaround" (#FCECD9 fill, #9A4A0A text, 5.40:1 AA3). | Expands highlighted equipment substitution note automatically inside Step 1. |
| Locked Gear | 65% desaturated image (or Blueprint card) inside #ECE4D6 inset frame + top pill "Needs: Oven" (#261E1A ink on #ECE4D6, 12.97:1 AAA3). | Tapping the lock pill jumps directly to that appliance inside Gear Locker's What-If Unlock view. |

Screen 4: Wake-Locked Batch Mode (Single-Burner Stovetop Cockpit)

Entering Batch Mode or Cook Mode immediately invokes a defensive Screen Wake Lock React hook calling navigator.wakeLock.request('screen') (requires HTTPS; Baseline 2025 newly available across recent browsers since March 202518). Because platforms automatically release wake locks on tab hide or low battery, the hook binds both a WakeLockSentinel release listener and a document visibilitychange listener that re-requests the lock whenever document.visibilityState === 'visible'18. If power-save settings or an older browser reject the lock, a non-intrusive amber pill in the top bar displays "Screen lock off — tap occasionally" without throwing or blocking cooking18.

On 390 px mobile, the cockpit locks to full viewport height (height: 100dvh; display: grid; grid-template-rows: 56px auto 1fr auto;). Row 1 (Hard Zone) holds Exit (48×48 px), a sage "Screen Awake" dot, a Guided | Pro pill, and Mute. Row 2 (Stretch Zone) stacks the linear step progress bar (advancing right-to-left in Arabic140) beside a floating Active Burner Timer Chip featuring a clockwise circular SVG ring and dir="ltr" digits91. Row 3 (1fr scrollable stage, 20 px padding) renders the current single-burner instruction in 20 px EN / 22 px AR type with inline highlighted gram pills (#FDF1D6), tap-to-start inline timer chips, a heat-dial pill (HOTPLATE: MED-HIGH), and an expandable "Visual Doneness Cue" drawer. Row 4 (Natural Zone, 88 px + env(safe-area-inset-bottom)) docks a 64×56 px mirrored Previous button beside a full-flex 56 px Terracotta 3D Pushable Primary Button ("Step Complete →" / "Finish & Snap Dish"), wide enough to trigger with a dry knuckle or thumb edge. On 1280 px desktop (grid-template-columns: 320px minmax(0, 1fr); gap: 24px;), a persistent left rail displays the tap-to-strike scaled ingredient checklist84 and active stovetop timers beside the active step pane.

#### W3C DTCG 2025.10 Design Token Blueprint (design/tokens.json & Resolver)

Published on October 28, 2025, the stable W3C DTCG 2025.10 Format, Color, and Resolver modules mandate structured objects—never bare hex strings ("#B84723") or bare dimension strings ("16px")6. Color tokens store colorSpace, components, alpha, and optional hex fallback; dimensions allow only "px" or "rem"; durations allow only "ms" or "s"6. Because logical token names (inline-start, start-start) keep layout direction-agnostic, Kitchen OS needs only two Resolver modifiers—theme (light / eveningDark) and script (latin / arabic)—avoiding a combinatorial mode explosion8. (Build-pipeline caveat: Style Dictionary v5's native DTCG 2025.10 Resolver support remained a work in progress in late 2026143; validate JSON files in CI with dtcg-validator144 and resolve sets/modifiers via Terrazzo or a lightweight pre-merge script feeding Style Dictionary 57.)

1. Foundation & Semantic Tokens (design/tokens/base.tokens.json)

JSON

{  "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",  "color": {    "$type": "color",    "surface": {      "canvas": {        "$value": { "colorSpace": "oklch", "components": [0.965, 0.0114, 84.58], "alpha": 1, "hex": "#F7F3EB" },        "$description": "Warm linen workbench background"      },      "card": {        "$value": { "colorSpace": "oklch", "components": [0.9942, 0.0069, 88.64], "alpha": 1, "hex": "#FFFDF8" },        "$description": "Glazed stoneware elevated card surface"      },      "inset": {        "$value": { "colorSpace": "oklch", "components": [0.9214, 0.0206, 81.78], "alpha": 1, "hex": "#ECE4D6" },        "$description": "Recessed clay tray for gear sockets and progress troughs"      },      "blueprint": {        "$value": { "colorSpace": "oklch", "components": [0.9352, 0.0185, 86.1], "alpha": 1, "hex": "#EFE9DC" },        "$description": "Fog-of-war uncooked dish drafting card fill"      }    },    "ink": {      "primary": {        "$value": { "colorSpace": "oklch", "components": [0.243, 0.0146, 48.1], "alpha": 1, "hex": "#261E1A" },        "$description": "Roasted espresso primary text (16.10:1 AAA on card)"      },      "secondary": {        "$value": { "colorSpace": "oklch", "components": [0.4425, 0.0237, 54.7], "alpha": 1, "hex": "#5E5047" },        "$description": "Warm umber metadata ink (7.61:1 AAA on card)"      },      "onAccent": {        "$value": { "colorSpace": "srgb", "components": [1, 1, 1], "alpha": 1, "hex": "#FFFFFF" }      }    },    "accent": {      "primary": {        "$value": { "colorSpace": "oklch", "components": [0.5458, 0.1545, 37.5], "alpha": 1, "hex": "#B84723" },        "$description": "Kiln terracotta CTA face (5.30:1 AA with white text)"      },      "primaryEdge": {        "$value": { "colorSpace": "oklch", "components": [0.4319, 0.1254, 37.07], "alpha": 1, "hex": "#873015" },        "$description": "Darker terracotta 3D pushable button bevel edge"      },      "sage": {        "$value": { "colorSpace": "oklch", "components": [0.476, 0.078, 161.02], "alpha": 1, "hex": "#2E6A4E" },        "$description": "Fresh herb sage for unlocked gear and protein hit (6.39:1 AA)"      },      "sageEdge": {        "$value": { "colorSpace": "oklch", "components": [0.3745, 0.062, 160.93], "alpha": 1, "hex": "#1E4B36" }      },      "honey": {        "$value": { "colorSpace": "oklch", "components": [0.5281, 0.1148, 69.42], "alpha": 1, "hex": "#955D00" },        "$description": "Saffron honey mastery stamp ink (5.37:1 AA on card)"      },      "honeySurface": {        "$value": { "colorSpace": "oklch", "components": [0.9606, 0.0376, 86.89], "alpha": 1, "hex": "#FDF1D6" }      },      "berry": {        "$value": { "colorSpace": "oklch", "components": [0.4456, 0.1296, 8.15], "alpha": 1, "hex": "#8C2D46" },        "$description": "Cocoa-berry daily dessert reward accent (8.14:1 AAA)"      },      "berryEdge": {        "$value": { "colorSpace": "oklch", "components": [0.3446, 0.104, 8.64], "alpha": 1, "hex": "#631B2E" }      }    },    "status": {      "warn": {        "$value": { "colorSpace": "oklch", "components": [0.5015, 0.1261, 51.07], "alpha": 1, "hex": "#9A4A0A" },        "$description": "Workaround / +1 gear amber text (5.40:1 AA on warnSurface)"      },      "warnSurface": {        "$value": { "colorSpace": "oklch", "components": [0.9508, 0.0306, 72.18], "alpha": 1, "hex": "#FCECD9" }      }    },    "border": {      "subtle": { "$value": { "colorSpace": "oklch", "components": [0.8459, 0.0286, 81.46], "alpha": 1, "hex": "#D6CBB8" } },      "strong": { "$value": { "colorSpace": "oklch", "components": [0.5748, 0.0314, 70.63], "alpha": 1, "hex": "#857665" } },      "focus": { "$value": { "colorSpace": "oklch", "components": [0.4864, 0.1391, 37.58], "alpha": 1, "hex": "#9E3B1B" } }    },    "shadow": {      "umberSoft": { "$value": { "colorSpace": "srgb", "components": [0.1804, 0.1255, 0.0863], "alpha": 0.12, "hex": "#2E2016" } },      "umberContact": { "$value": { "colorSpace": "srgb", "components": [0.1804, 0.1255, 0.0863], "alpha": 0.22, "hex": "#2E2016" } }    }  },  "space": {    "$type": "dimension",    "1": { "$value": { "value": 4, "unit": "px" } },    "2": { "$value": { "value": 8, "unit": "px" } },    "3": { "$value": { "value": 12, "unit": "px" } },    "4": { "$value": { "value": 16, "unit": "px" } },    "6": { "$value": { "value": 24, "unit": "px" } },    "touchMin": { "$value": { "value": 48, "unit": "px" }, "$description": "Kitchen-safe touch target floor (exceeds WCAG 2.5.8 24px)" },    "cookCtaHeight": { "$value": { "value": 56, "unit": "px" } }  },  "radius": {    "$type": "dimension",    "chip": { "$value": { "value": 8, "unit": "px" } },    "control": { "$value": { "value": 12, "unit": "px" } },    "card": { "$value": { "value": 16, "unit": "px" } },    "pill": { "$value": { "value": 9999, "unit": "px" } }  },  "border": {    "$type": "border",    "stoneware": {      "$value": { "color": "{color.border.subtle}", "width": { "value": 1.5, "unit": "px" }, "style": "solid" }    },    "blueprintSlot": {      "$value": { "color": "{color.border.strong}", "width": { "value": 1.5, "unit": "px" }, "style": "dashed" }    },    "equippedSlot": {      "$value": { "color": "{color.accent.sage}", "width": { "value": 2, "unit": "px" }, "style": "solid" }    }  },  "shadow": {    "$type": "shadow",    "stonewareCard": {      "$description": "Tight tactile contact rim + soft warm-umber stoneware lift (never pure black)",      "$value": [        { "color": "{color.shadow.umberContact}", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 2, "unit": "px" }, "blur": { "value": 0, "unit": "px" }, "spread": { "value": 0, "unit": "px" }, "inset": false },        { "color": "{color.shadow.umberSoft}", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 6, "unit": "px" }, "blur": { "value": 14, "unit": "px" }, "spread": { "value": -2, "unit": "px" }, "inset": false }      ]    },    "recessedSocket": {      "$description": "Inset top cavity shadow for stored gear sockets and protein progress trough",      "$value": {        "color": "{color.shadow.umberSoft}",        "offsetX": { "value": 0, "unit": "px" },        "offsetY": { "value": 2, "unit": "px" },        "blur": { "value": 5, "unit": "px" },        "spread": { "value": 0, "unit": "px" },        "inset": true      }    }  },  "motion": {    "duration": {      "$type": "duration",      "press": { "$value": { "value": 34, "unit": "ms" }, "$description": "2-frame instant button depression" },      "pop": { "$value": { "value": 380, "unit": "ms" } },      "drawer": { "$value": { "value": 400, "unit": "ms" } },      "stamp": { "$value": { "value": 520, "unit": "ms" } }    },    "transition": {      "$type": "transition",      "buttonHover": {        "$value": { "duration": { "value": 250, "unit": "ms" }, "delay": { "value": 0, "unit": "ms" }, "timingFunction": [0.3, 0.7, 0.4, 1.5] }      },      "buttonRelease": {        "$value": { "duration": { "value": 600, "unit": "ms" }, "delay": { "value": 0, "unit": "ms" }, "timingFunction": [0.3, 0.7, 0.4, 1] }      },      "stampUnlock": {        "$value": { "duration": "{motion.duration.stamp}", "delay": { "value": 0, "unit": "ms" }, "timingFunction": [0.22, 1.4, 0.36, 1] },        "$extensions": {          "kitchenos.motion": {            "cssLinear": "linear(0, 0.173, 0.518, 0.844, 1.06, 1.152, 1.152, 1.105, 1.048, 1.004, 0.98, 0.974, 0.979, 0.988, 1)"          }        }      },      "tactilePop": {        "$value": { "duration": "{motion.duration.pop}", "delay": { "value": 0, "unit": "ms" }, "timingFunction": [0.25, 1.25, 0.5, 1] },        "$extensions": {          "kitchenos.motion": {            "cssLinear": "linear(0, 0.158, 0.46, 0.743, 0.938, 1.041, 1.075, 1.069, 1.047, 1.025, 1.008, 0.998, 1)"          }        }      }    }  }}

2. Theme & Script Resolver (design/kitchenos.resolver.json)

JSON

{  "$schema": "https://www.designtokens.org/schemas/2025.10/resolver.json",  "name": "Kitchen OS Tactile Workbench Resolver",  "version": "2025.10",  "sets": {    "base": {      "sources": [{ "$ref": "tokens/base.tokens.json" }]    }  },  "modifiers": {    "theme": {      "description": "Daylight Stoneware vs. Evening Cast-Iron Stovetop",      "contexts": {        "light": [{ "$ref": "tokens/theme-light.tokens.json" }],        "eveningDark": [{ "$ref": "tokens/theme-evening-dark.tokens.json" }]      },      "default": "light"    },    "script": {      "description": "Per-script typography metrics (zero letter-spacing and expanded leading for Arabic)",      "contexts": {        "latin": [{ "$ref": "tokens/typography-latin.tokens.json" }],        "arabic": [{ "$ref": "tokens/typography-arabic.tokens.json" }]      },      "default": "latin"    }  },  "resolutionOrder": [    { "$ref": "#/sets/base" },    { "$ref": "#/modifiers/theme" },    { "$ref": "#/modifiers/script" }  ]}

Inside tokens/typography-arabic.tokens.json, every $type: "typography" composite token declares "fontFamily": ["El Messiri", "Cairo", "sans-serif"] for recipe display titles (lineHeight: 1.35, letterSpacing: { "value": 0, "unit": "px" }) and "fontFamily": ["IBM Plex Sans Arabic", "Noto Sans Arabic", "sans-serif"] for body copy and cook instructions (fontSize: { "value": 16, "unit": "px" } for UI body and { "value": 22, "unit": "px" } for active Cook Mode step, lineHeight: 1.75, letterSpacing: { "value": 0, "unit": "px" })5.

Icon Style Specification

Standardize all iconography on a 24×24 px grid with 1.75 px rounded strokes (stroke-linecap="round", stroke-linejoin="round")—extending Lucide UI primitives146 with custom kitchen gear silhouettes (Electric Hotplate, Deep Granite Pan, Chopper, Hand Mixer, No-Bake Vessel). Active/equipped gear glyphs layer a 14% opacity warm tinted fill inside the path so equipped tools carry visibly greater physical mass than hollow blueprint silhouettes. Enforce a mandatory TypeScript prop rtl: 'mirror' | 'never' | 'localise' on the shared <Icon> wrapper so directional navigation arrows flip reliably under :dir(rtl) while cookware, timers, and flames stay unflipped138.

#### Lintable Anti-Patterns Checklist (10 Falsifiable Rules for CI & Review)

Codify these ten checks inside Stylelint, ESLint AST rules, Playwright/axe assertions, and an automated WCAG contrast check script7 so Kitchen OS never regresses into a flat SaaS dashboard or an inaccessible recipe app:

- Ban Cold SaaS Chrome Colors: Fail Stylelint if pure #FFFFFF is assigned to html/body canvas, if #000000 appears in text or shadow tokens, or if cold SaaS blues/slates (#3B82F6, #F8FAFC, #64748B, #6366F1) appear outside debug utilities3.

- Ban Physical Horizontal CSS Properties: Enforce stylelint-use-logical rejecting margin-left, margin-right, padding-left, padding-right, left, right, border-left, and text-align: left/right outside explicit dir="ltr" timer/playback wrappers138.

- Ban Non-Zero Tracking and Synthetic Italics in Arabic: Reject any :lang(ar) or [dir="rtl"] token or utility class setting letter-spacing != 0, font-style: italic, text-transform: uppercase, or line-height: normal5.

- Ban Proportional-Only Fonts on Numeric Readouts: Fail build if Tajawal, Readex Pro, Almarai, or El Messiri is applied to .stat-num, .timer-display, or .price-egp, or if raw numbers bypass the shared Intl.NumberFormat('ar-EG-u-nu-latn') formatter and unicode-bidi: isolate wrapper4.

- Ban Unscrimmed Photo Text and Low-Alpha Scrims: Reject any overlaid label or badge atop dish photography lacking a bottom Warm Espresso (#1E1612) scrim at alpha ≥ 0.72 behind the text band, and prohibit placing body paragraphs over images3.

- Ban Layout-Thrashing Button Animations: Ban transitioning box-shadow, border-bottom-width, height, or margin-top on :hover/:active button states; require GPU-composited transform: translateY() layered spans with @media (prefers-reduced-motion: reduce) fallbacks1.

- Ban Undersized Kitchen Touch Targets and Drag-Only Controls: Fail Playwright/axe tests if any primary button, gear socket, step checkbox, or timer chip measures < 48×48 px (44 px hard minimum for compact filter pills), has < 8 px neighbor spacing, or lacks a single-tap equivalent for drag/swipe actions (WCAG 2.2 SC 2.5.7 & 2.5.8)39.

- Ban Scroll-Back Ingredient Hunting in Cook Mode: Reject any Cook Mode or Batch Mode step card that references an ingredient without rendering its scaled gram quantity inline inside the active step (or in an always-visible desktop side rail)13.

- Ban Fragile PWA Media & Import Lifecycles: Block PRs that create an AudioContext outside a user-gesture unlock wrapper17, request navigator.wakeLock without a visibilitychange re-acquisition handler18, hotlink YouTube maxresdefault.jpg without availability fallback119, or extract PDF images from page.objs without routing "g_" keys to page.commonObjs19.

- Ban Punitive Gamification and Attention-Hijacking Juice: Prohibit missed-day streak penalties, red shaming badges, HP loss mechanics, autoplaying video embeds84, full-screen confetti on routine taps, and audio cues exceeding 500 ms or lacking a 1-tap mute toggle61.

Works cited

- https://www.joshwcomeau.com/animation/3d-button/

- Potion craft and its lovingly well-crafted UI | by S. Giralt Fernández, https://medium.com/@saragiraltfdez/potion-craft-and-its-lovingly-well-crafted-ui-57670cec4e13

- unknown_url

- Building Arabic-first products: it's not about RTL, https://emadideen.com/posts/arabic-first-products/

- Best Arabic Fonts for Web UI (2026), Tested in a Dashboard - Aniq-UI, https://www.aniq-ui.com/en/blog/arabic-fonts-for-web

- https://www.designtokens.org/tr/2025.10/color/

- Design Tokens from Figma to Webflow: A Brand System Guide, https://www.brightter.com/articles/design-tokens-figma-to-webflow

- https://www.designtokens.org/tr/2025.10/resolver/

- Design Tokens Guide: DTCG format, types and specification, https://www.mateusvillain.com/blog/design-tokens-format-specification/

- Background colour & its impact on food perception & behaviour, https://ora.ox.ac.uk/objects/uuid:9fb902f0-4f00-4eed-a211-5a1439b6b971/files/m6d55cab1d696656eef19ca969acfc5c9

- Effects of Coloring Food Images on the Propensity to Eat - PMC - NIH, https://pmc.ncbi.nlm.nih.gov/articles/PMC7658407/

- Effects of Coloring Food Images on the Propensity to Eat: A Placebo, https://www.researchgate.net/publication/346481937_Effects_of_Coloring_Food_Images_on_the_Propensity_to_Eat_A_Placebo_Approach_With_Color_Suggestions

- Case Study / UX GV design sprint for cooking lesson app, https://www.kimdemille.com/case-study-savr

- Dishcovery — Recipe App - Yasmin Bassir, http://www.yasibassir.com/dishcovery.html

- Mob App Review: Is It Worth It in 2026?, https://www.recipeone.app/blog/mob-app-review

- 7 Best AI Meal Planner Apps Compared for 2026 - Recipe One, https://www.recipeone.app/blog/ai-meal-planner

- GitHub - ctoth/cacophony: Powerful Typescript Webaudio library with, https://github.com/ctoth/cacophony

- https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API

- "Requesting object that isn't resolved" error due to duplicate image, https://github.com/mozilla/pdf.js/issues/13742

- Zelda: Tears of the Kingdom review - Hyrule reborn bigger and busier, https://www.eurogamer.net/the-legend-of-zelda-tears-of-the-kingdom-review

- A Complete Visual Guide for the Cookbook : r/tearsofthekingdom, https://www.reddit.com/r/tearsofthekingdom/comments/145hk8e/a_complete_visual_guide_for_the_cookbook/

- Cooking in Tears of the Kingdom - Zelda Wiki, https://zeldawiki.wiki/wiki/Cooking_in_Tears_of_the_Kingdom

- Cooking in Breath of the Wild - Zelda Wiki, https://zeldawiki.wiki/wiki/Cooking_in_Breath_of_the_Wild

- Examples of absolutely terrible game design in AAA modern games?, https://www.reddit.com/r/gamedesign/comments/qv7i0u/examples_of_absolutely_terrible_game_design_in/

- Games you would enjoy more with some features removed - Reddit, https://www.reddit.com/r/truegaming/comments/7r0vap/games_you_would_enjoy_more_with_some_features/

- My one tiny criticism about the game : r/tearsofthekingdom - Reddit, https://www.reddit.com/r/tearsofthekingdom/comments/13kzk2i/my_one_tiny_criticism_about_the_game/

- What would you change about Breath of the Wild 4 years later?, https://www.reddit.com/r/truezelda/comments/of0yqy/what_would_you_change_about_breath_of_the_wild_4/

- Dave the Diver Early Access Review: A Great Start That Makes You, https://geardiary.com/2023/05/01/dave-the-diver-early-access-review-a-great-start-and-i-want-to-dive-deeper/

- Dave the Diver is Deep with Depth - Sometimes I Play Games, https://sometimesiplaygames.com/dave-the-diver-is-deep-with-depth/

- AutoSushiMenu at Dave the Diver Nexus - Mods and community, https://www.nexusmods.com/davethediver/mods/78

- Dave the Diver Guide | Restaurant's Essential Tips - NoobFeed, https://www.noobfeed.com/articles/dave-the-diver-restaurants-essential-tips

- Restaurant Guide - Essential Tips - Dave the Diver Guide - IGN, https://www.ign.com/wikis/dave-the-diver/Restaurant_Guide_-_Essential_Tips

- Food | Genshin Impact Wiki - Fextralife, https://genshinimpact.wiki.fextralife.com/Food

- Genshin Impact Cooking Guide - TechRaptor, https://techraptor.net/gaming/guides/genshin-impact-cooking-guide

- [Version 1.4] Basic Guide (Kinda) to Consumables. Genshin Impact, https://www.hoyolab.com/article/269352

- Genshin Impact: Comprehensive Gameplay Guide | PDF - Scribd, https://www.scribd.com/document/976766130/Genshin-Impact-a-Deconstruction-Document-1

- Alchemy Map - Potion Craft Wiki - Fandom, https://potion-craft.fandom.com/wiki/Alchemy_Map

- Potion Craft: Alchemist Simulator - Gameplay Reflections, https://gameplayreflections.wordpress.com/potion-craft-alchemist-simulator/

- Mobile App Design: Principles, Process & Best Practices - Idealogic, https://idealogic.io/blog/mobile-app-design

- I completely do not understand the forging menu. : r/MHRise - Reddit, https://www.reddit.com/r/MHRise/comments/y0ewm8/i_completely_do_not_understand_the_forging_menu/

- How to upgrade weapons in Monster Hunter Wilds, https://www.rockpapershotgun.com/monster-hunter-wilds-how-to-upgrade-weapons

- Patch Notes - Monster Hunter Rise Wiki - Fextralife, https://monsterhunterrise.wiki.fextralife.com/Patch_Notes

- The Hunter's Handbook: A Guide to the Wilds - Steam Community, https://steamcommunity.com/sharedfiles/filedetails/?id=3435494189

- Patch Notes - Monster Hunter World Wiki - Fextralife, https://monsterhunterworld.wiki.fextralife.com/Patch_Notes

- Modern Weapon trees/Armor Trees/Wishlist Mod for Monster Hunter, https://gamebanana.com/mods/735331

- WishFinder (Wishlist and Quest Material Marker) Mod for Monster, https://gamebanana.com/mods/739088

- KatSmithy - Smithy Overhaul Mod for Monster Hunter Generations, https://gamebanana.com/mods/737929

- Critical Failings of Monster Hunter World's Early Player Experience, https://medium.com/@chronospherics/critical-failings-of-monster-hunter-worlds-early-player-experience-64bc1f46ff43

- Monster Hunter World Review - DSOGaming, https://www.dsogaming.com/special/reviews/monster-hunter-world-review/

- Cooking - Stardew Valley Wiki, https://stardewvalleywiki.com/Cooking

- Syringe's Guide to Deep Rock Galactic - Steam Community, https://steamcommunity.com/sharedfiles/filedetails/?id=3003401173

- ModernConfigMenu at Stardew Valley Nexus - Mods and community, https://www.nexusmods.com/stardewvalley/mods/49437

- Farmer's Notebook - Stardew Valley - Nexus Mods, https://www.nexusmods.com/stardewvalley/mods/48121

- Overcooked: Food-programmable Gate Array - Julia Arnold, https://julia-arnold.github.io/6_111_Final_Report.pdf

- https://uxdesign.cc/the-ux-of-overcooked-from-umami-to-unexpected-design-principles-56e9ea146f7e

- Release Notes - 1.1 - PlateUp! Wiki, https://wiki.plateupgame.com/releasenotes/1_1

- Design GOD by HelloPM, https://hellopm.co/design-god/

- Duolingo Design System - DesignSystems.one, https://www.designsystems.one/design-systems/duolingo-design

- Harnessing the Power of Sound in UX Design: Enhancing User, https://medium.com/@seddikmounirr/harnessing-the-power-of-sound-in-ux-design-enhancing-user-experience-with-audio-c218686ed6ee

- Finch App: My Honest Review & Visual Tour of This Self-Care Game, https://www.lemon8-app.com/@serenaleekim/7256051369618276870?region=us

- I wrote this email to the Finch support team. What do you think? Is, https://www.reddit.com/r/finch/comments/1omk3qz/i_wrote_this_email_to_the_finch_support_team_what/

- Controversial take (I swear I don't work for them lol) : r/finch - Reddit, https://www.reddit.com/r/finch/comments/1kdf46i/controversial_take_i_swear_i_dont_work_for_them/

- Software Demo Animation: Top Trends and Best Practices, https://educationalvoice.co.uk/software-demo-animation/

- How video game UX can bridge the gap between players and the, https://uxdesign.cc/how-video-game-ux-ui-can-bridge-the-gap-between-players-and-the-game-3727d3b69aa9

- How We Made a Design System for NYT Cooking on Android, https://open.nytimes.com/how-we-made-a-design-system-for-nyt-cooking-on-android-c57ce7f0905e

- Game Feelとは何か - Zenn, https://zenn.dev/kapi0622/books/0d107732880fc8/viewer/f809cc

- Designing Game Feel.A Survey - arXiv, https://arxiv.org/html/2011.09201v1

- - SVG - MDN Web Docs, https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feTurbulence

- Noise Texture Generator: SVG Grain for CSS Backgrounds, https://we.inc/tools/noise-texture-generator

- Whimsical Design (Grade A) - Claude Skill - Skills Directory, https://www.skillsdirectory.com/skills/neversight-whimsical-design

- in SVG: generating noise without an image, https://believemy.com/en/glossaries/html-and-css/fe-turbulence

- Modern Website Design 2026 — Trends & Ideas — spoko.space, https://spoko.space/blog/modern-website-design-trends/

- How to Make CSS Animations: Front-End Dev Guide (2026), https://www.imaginarycloud.com/blog/how-to-make-css-animations

- animation-timing-function CSS property - MDN Web Docs, https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-timing-function

- UI Motion - Best UI Animation Patterns Decoded | CSS Micro, https://uimotion.fyi/

- GSAP, Motion or CSS: the decision tree - ZUMKAI, https://zumkai.com/en/post/gsap-motion-or-css

- use-sound | a React hook that lets you play sound effects, https://www.joshwcomeau.com/react/announcing-use-sound-react-hook/

- The Role of Sound in Modern UI Design | by Aleksei - Medium, https://medium.com/@Alekseidesign/the-role-of-sound-in-modern-ui-design-313cd9b8ac78

- Web Audio API 1.1 - W3C, https://www.w3.org/TR/webaudio-1.1/

- Web Audio API - MDN Web Docs - Mozilla, https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API

- Interactive Floating Sky Lantern - Source Code & Live Demo, https://anuragdhakal.com.np/source-codes/interactive-floating-sky-lantern

- App Sound Design (Grade A) - Claude Skill - Skills Directory, https://www.skillsdirectory.com/skills/curiositech-app-sound-design

- Website design examples: 2,169 real sites analysed - Palate, https://palatemcp.com/gallery

- Jaw-Dropping Recipe Website Design Examples - Muffin Group, https://muffingroup.com/blog/recipe-website-design/

- Open Publisher KB | Variable Font Support & Variable Font Studio, https://kb.openpublisher.app/db/typography/variable-font-support-and-studio/index.html

- Arabic typography for non-Arabic designers — a practical guide., https://freezil.com/blog/arabic-typography-guide

- Cooking User Guide Walkthrough - il.edensprings.com, https://il.edensprings.com/media/files/bCA027zddJMN/Cooking_User_Guide_Walkthrough

- Cooklang – Recipe Markup Language | Hacker News, https://news.ycombinator.com/item?id=36500182

- Conversational Search in Procedural Tasks, https://epub.uni-regensburg.de/76441/1/frummet2024phd.pdf

- Cooking Field Guide with Examples - lhrmail.nu.edu.pk, https://lhrmail.nu.edu.pk/assets/files/XvK368Qv8LKx/Cooking_Field_Guide_With_Examples

- Crouton: Recipe Manager - App Store - Apple, https://apps.apple.com/us/app/crouton-recipe-manager/id1461650987

- Crouton: Recipe Manager - App Store - Apple, https://apps.apple.com/it/app/crouton-recipe-manager/id1461650987

- I launched a big update to my simple recipe organising app Crouton., https://www.reddit.com/r/apple/comments/gp9a1u/i_launched_a_big_update_to_my_simple_recipe/

- The 7 Best Recipe Software Options in 2026: An Honest Test, https://www.innerbuddies.com/blogs/gut-health/best-recipe-software

- The Best Tools to Read Recipes Without Scrolling in 2026, https://recipestripper.com/blog/best-tools-to-read-recipes-without-scrolling-2026

- llms-full.txt - Mac Browse, https://macbrowse.com/llms-full.txt

- Show HN: OnlyRecipe.app – Remove clutter from recipe sites, https://news.ycombinator.com/item?id=29795482

- Best Free Recipe Organizer App: 10 Top Picks, https://www.recipeone.app/blog/best-free-recipe-organizer-app

- 13 Best Recipe Apps in 2026 (Tested & Compared) - Preplo, https://preplo.app/best-recipe-app-2026

- Best Recipe Manager Apps in 2026: Paprika vs ReciMe vs Crouton, https://swoodie.app/blog/best-recipe-manager-apps-2026

- Winners - UX Design Awards, https://ux-design-awards.com/winners

- UX For Mobile Applications and W | PDF | Mobile App | Usability, https://www.scribd.com/document/688703700/UX-for-Mobile-Applications-and-W

- Mob: Meal Planner and Recipes - Apps on Google Play, https://play.google.com/store/apps/details?id=com.mob.mobappprod

- Top 30 Consumer Apps to Watch in 2021 | PDF | Spotify - Scribd, https://www.scribd.com/document/864707672/App-Fuel-30

- Alternative that automatically grabs recipes that share ingredients?, https://www.reddit.com/r/mealime/comments/1w8ym4t/alternative_that_automatically_grabs_recipes_that/

- 12 Best Cooking Apps for iPhone (2026) - Recipe One, https://www.recipeone.app/blog/best-cooking-apps-for-iphone

- ผัดกระเพราเห็ดนางฟ้าใส่หมูสับ ทำง่ายหอมกะเพรา เผ็ดกำลังดี (สูตรบ้านๆ), https://www.lemon8-app.com/@akaratng/7501832395403182600?region=us

- Salt, Fat, Acid, Heat, https://griersmusings.files.wordpress.com/2020/06/salt-fat-acid-heat.pdf

- Salt, Fat, Acid, Heat: Flavor Essentials | PDF | Cooking | Taste - Scribd, https://www.scribd.com/document/954943796/Salt-Fat-Acid-Heat-PDF

- Salt, Fat, Acid, Heat: Book Summary - Antoine Buteau, https://www.antoinebuteau.com/salt-fat-acid-heat-book-summary/

- Recipe Schema Markup | Google Search Central | Documentation, https://developers.google.com/search/docs/appearance/structured-data/recipe

- 🥁 Mâm Cơm Landing Page: I built a Vietnamese dinner tray on a, https://dev.to/minhlong2605/mam-com-landing-page-i-built-a-vietnamese-dinner-tray-on-a-3000-year-old-bronze-drum-3e6h

- AI Web Design Prompt Library - Art Direction Daily, https://artdirectiondaily.com/prompts.html

- Onlyrecipe 2.0 – I added all features HN requested – 4 years later, https://news.ycombinator.com/item?id=46148460

- تطبيق Crouton: Recipe Manager - App Store - Apple, https://apps.apple.com/us/app/crouton-recipe-manager/id1461650987?l=ar&platform=ipad

- GitHub - smadgulkar/carrel: A complete EPUB library and reader in, https://github.com/smadgulkar/carrel

- Latest Google Search Documentation Updates | What's new, https://developers.google.com/search/updates

- Fixxate: I built a distraction-free speed-reading app for the Infinite Web, https://medium.com/@ankitsharma61016/fixxate-i-built-a-distraction-free-speed-reading-app-for-the-infinite-web-1b877ccdc37e

- YouTube Thumbnail Downloader — Free HD Images | DevTools, https://www.devtools.tools/youtube-thumbnail

- 14 Free YouTube Thumbnail Tools to Download & Edit | YTI, https://youtubethumbnailimage.com/youtube-thumbnail-tools

- YouTube Thumbnail Downloader - ScaleReach.ai, https://www.scalereach.ai/tools/youtube-thumbnail-downloader/

- Adding YouTube thumbnails and real titles to existing projects, https://dev.to/nareshipme/adding-youtube-thumbnails-and-real-titles-to-existing-projects-without-a-migration-4jmf

- How to Split an EPUB Collection into Individual Books, https://dev.to/linmingren/how-to-split-an-epub-collection-into-individual-books-597h

- Adding auto-generated cover images to EPUBs downloaded from AO3, https://alexwlchan.net/2025/ao3-epub-covers/

- ePub2Markdown - A fully in browser converter. - Home - NellowTCS, https://nellowtcs.me/blog/epub2markdown-fully-browser-converter

- Extracting Images from PDF in the Browser: A Pure Client-Side, https://dev.to/linmingren/extracting-images-from-pdf-in-the-browser-a-pure-client-side-implementation-kga

- PDFから画像を取得する - Zenn, https://zenn.dev/nannou/articles/2f1d56b271fc6c

- pdfParser.ts - mindstudio/big-rag • LM Studio Hub, https://lmstudio.ai/mindstudio/big-rag/files/src/parsers/pdfParser.ts

- Visual presentation of food can influence appetite and emotions, https://www.tandfonline.com/doi/full/10.1080/23311932.2025.2575286

- effects of color brightness on food evaluations and behavioral, https://www.researchgate.net/publication/347697537_A_recipe_for_food_promotion_effects_of_color_brightness_on_food_evaluations_and_behavioral_intentions

- The Psychological Effects of Color on Consumers in the Gastronomy, https://gastronomyresearch.com/index.php/ijgr/article/view/75

- The Influence of Food Colors on Emotional Perception and, https://www.preprints.org/manuscript/202510.0226

- The Impression of Deliciousness through Food Photography - J-Stage, https://www.jstage.jst.go.jp/article/ijae/21/1/21_TJSKE-D-20-00076/_article

- https://pmc.ncbi.nlm.nih.gov/articles/PMC7037180/

- RTL Website Design Best Practices for Arabic in 2026 - Voxire, https://voxire.com/blog/arabic-rtl-typography-web-design-2026/

- Seeds Hub - Freelancer, https://www.freelancer.com/fs/download-api.php?type=contest&id=2798744&filename=Seeds%2520Hub%2520Brand%2520Guidelines%2520v1.1.pdf

- Dashboard UX Design: Making Complex Data Easier to Use, https://mobytechy.com/blog/dashboard-ux-design-making-complex-data-easier-to-use

- https://blog.thatinygiants.com/en/rtl-design-systems-production/

- legal notices | The Global Risks Index, https://risksindex.com/legal/

- Bidirectionality - Material Design, https://m2.material.io/design/usability/bidirectionality.html

- Bidirectionality & RTL – Material Design 3, https://m3.material.io/foundations/layout/bidirectionality-rtl

- RTL UI Animation: Mirroring Motion Correctly - ExodeUI, https://www.exodeui.com/learn/rtl-ui-animation

- Token Modes as a Computable Contract: Checking Light, Dark, and, https://design-agent.dev/blog/2026-10-31-token-modes-dtcg-resolver-computable-contract/

- GitHub - dembrandt/dtcg-validator: Web-based validator for W3C, https://github.com/dembrandt/dtcg-validator

- DTCG (Design Tokens Community Group) - Vanilla Breeze, https://vanilla-breeze.com/docs/process/dtcg/

- Contact Josh • Josh W. Comeau, https://www.joshwcomeau.com/contact/
