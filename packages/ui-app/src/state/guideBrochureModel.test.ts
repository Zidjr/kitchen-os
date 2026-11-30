import { describe, expect, it } from "vitest";
import { BROCHURE_CONTENT, GUIDE_CONTENT } from "./guideBrochureContent.js";
import {
  BUDGET_SANDBOX_ITEMS,
  buildGuideSearchIndex,
  collectAllEditorialStrings,
  computeQuickStartProgress,
  deriveQuickStartSteps,
  evaluateBudgetCrossOffSandbox,
  evaluateGearSandbox,
  evaluateProteinTreatSandbox,
  filterFaqItems,
  SANDBOX_STARTER_GEAR_IDS,
  searchGuideIndex,
} from "./guideBrochureModel.js";

const BANNED_AI_BUZZWORDS = [
  "revolutionize",
  "seamless",
  "unlock your potential",
  "game-changer",
  "elevate",
  "supercharge",
  "cutting-edge",
  "robust",
  "leverage",
  "streamline",
  "empower",
  "holistic",
  "journey",
  "next-generation",
  "world-class",
  "best-in-class",
  "sleek",
  "engaging",
  "modern",
  "vibrant",
  "stunning",
];

describe("Guide & Brochure Pure Logic & Copy Hygiene", () => {
  it("contains zero banned AI buzzwords across all EN and AR copy", () => {
    const allStrings = collectAllEditorialStrings();
    expect(allStrings.length).toBeGreaterThan(80);
    for (const entry of allStrings) {
      for (const banned of BANNED_AI_BUZZWORDS) {
        const re = new RegExp(`\\b${banned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
        expect(re.test(entry), `Found banned term '${banned}' in: ${entry}`).toBe(false);
      }
    }
  });

  it("enforces Brochure cover headline word ceilings (EN 6-10 words, AR 5-9 words) and 5 comparison rows", () => {
    const enWords = BROCHURE_CONTENT.heroHeadline.en.trim().split(/\s+/).length;
    const arWords = BROCHURE_CONTENT.heroHeadline.ar.trim().split(/\s+/).length;
    expect(enWords).toBeGreaterThanOrEqual(6);
    expect(enWords).toBeLessThanOrEqual(10);
    expect(arWords).toBeGreaterThanOrEqual(5);
    expect(arWords).toBeLessThanOrEqual(9);
    expect(BROCHURE_CONTENT.heroCardPins.length).toBeLessThanOrEqual(3);
    expect(BROCHURE_CONTENT.comparisonRows).toHaveLength(5);
    expect(BROCHURE_CONTENT.bentoModules).toHaveLength(4);
    for (const mod of BROCHURE_CONTENT.bentoModules) {
      expect(mod.pins.length).toBeLessThanOrEqual(4);
    }
  });

  it("enforces Diataxis 4-zone structure and 10 numbered Control Map pins", () => {
    expect(GUIDE_CONTENT.zones).toHaveLength(4);
    expect(GUIDE_CONTENT.quickStartSteps).toHaveLength(4);
    expect(GUIDE_CONTENT.quickStartSteps[0]?.endowed).toBe(true);
    expect(GUIDE_CONTENT.playbooks).toHaveLength(4);
    expect(GUIDE_CONTENT.mentalModels).toHaveLength(3);
    expect(GUIDE_CONTENT.controlMapPins).toHaveLength(10);
  });

  it("supports normalized Arabic and English search in Command Palette and FAQ", () => {
    const enIndex = buildGuideSearchIndex("en");
    const arIndex = buildGuideSearchIndex("ar");

    const enHits = searchGuideIndex(enIndex, "tiramisu");
    expect(enHits.length).toBeGreaterThan(0);

    // Arabic normalization: searching without hamza matches entries with hamza/ta marbuta
    const arHits = searchGuideIndex(arIndex, "اوفلاين");
    expect(arHits.length).toBeGreaterThan(0);

    const faqHits = filterFaqItems(GUIDE_CONTENT.faqs, "طاسة");
    expect(faqHits.length).toBeGreaterThan(0);
  });

  it("derives Endowed Progress Quick-Start checklist and auto-syncs with workspace signals", () => {
    const initial = deriveQuickStartSteps([], {
      onboardingCompleted: false,
      hasActivePlan: false,
      hasLoggedMeal: false,
    });
    expect(initial[0]?.checked).toBe(true);
    expect(initial[1]?.checked).toBe(false);
    expect(computeQuickStartProgress(initial)).toEqual({ completed: 1, total: 4, pct: 25 });

    const synced = deriveQuickStartSteps(["gear"], {
      onboardingCompleted: false,
      hasActivePlan: true,
      hasLoggedMeal: false,
    });
    expect(computeQuickStartProgress(synced)).toEqual({ completed: 3, total: 4, pct: 75 });
  });

  it("evaluates isolated Gear & Pan-Spec sandbox without mutating starter arrays", () => {
    const starterBefore = [...SANDBOX_STARTER_GEAR_IDS];
    const deepRes = evaluateGearSandbox(SANDBOX_STARTER_GEAR_IDS, "deep_lid");
    const flatRes = evaluateGearSandbox(SANDBOX_STARTER_GEAR_IDS, "flat_open");
    const noMixerRes = evaluateGearSandbox(
      SANDBOX_STARTER_GEAR_IDS.filter((id) => id !== "hand_mixer"),
      "deep_lid",
    );

    expect(SANDBOX_STARTER_GEAR_IDS).toEqual(starterBefore);
    expect(deepRes.playableCount + deepRes.workaroundCount).toBeGreaterThan(
      flatRes.playableCount + flatRes.workaroundCount,
    );
    const tiramisuDeep = deepRes.sampleDishes.find((d) => d.id === "meal_quraish_espresso_tiramisu");
    const tiramisuNoMixer = noMixerRes.sampleDishes.find(
      (d) => d.id === "meal_quraish_espresso_tiramisu",
    );
    expect(tiramisuDeep?.status).toBe("UNLOCKED");
    expect(tiramisuNoMixer?.status).toBe("LOCKED");
  });

  it("evaluates isolated Budget Cross-Off and Protein/80% Sweet Treat sandboxes deterministically", () => {
    const fullShop = evaluateBudgetCrossOffSandbox([]);
    const first = BUDGET_SANDBOX_ITEMS[0]!;
    const fourth = BUDGET_SANDBOX_ITEMS[3]!;
    const crossedTwo = evaluateBudgetCrossOffSandbox([first.id, fourth.id]);
    expect(crossedTwo.checkoutEgp).toBe(fullShop.totalEgp - crossedTwo.savedEgp);
    expect(crossedTwo.savedEgp).toBe(first.costEgp + fourth.costEgp);

    const oneMeal = evaluateProteinTreatSandbox(["lunch"], false, 120);
    expect(oneMeal.treatUnlocked).toBe(false);
    expect(oneMeal.pct).toBeLessThan(80);

    const twoMeals = evaluateProteinTreatSandbox(["lunch", "dinner"], false, 120);
    expect(twoMeals.treatUnlocked).toBe(true);
    expect(twoMeals.pct).toBeGreaterThanOrEqual(80);

    const lowEnergy = evaluateProteinTreatSandbox(["lunch", "dinner"], true, 120);
    expect(lowEnergy.activeDinnerMin).toBeLessThanOrEqual(5);
    expect(lowEnergy.treatUnlocked).toBe(true);
  });
});
