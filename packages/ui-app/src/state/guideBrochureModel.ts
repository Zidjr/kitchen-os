import {
  deriveLoadout,
  evaluateMealPlayability,
  type AssemblyMeal,
  type EquipmentItem,
  type PlayabilityStatus,
} from "food-core";
import {
  DEFAULT_EQUIPMENT_CATALOG,
  DEFAULT_STARTER_PROFILE,
  EGYPT_STARTER_BUNDLE,
} from "storage-local";
import { normalizeArabicSearch } from "../design/formatNumber.js";
import {
  applyPanSpecsToCatalog,
  DEFAULT_PAN_SPECIFICATIONS,
  type PanGeometry,
  type PanSpecifications,
} from "./panSpecs.js";
import {
  BROCHURE_CONTENT,
  GUIDE_CONTENT,
  pickText,
  type FaqEntry,
  type GuideLocale,
  type QuickStartStepDef,
} from "./guideBrochureContent.js";

export const GUIDE_QUICKSTART_STORAGE_KEY = "kitchen-os:guide-quickstart-v1";

export interface GuideSearchHit {
  readonly id: string;
  readonly group: "zone" | "playbook" | "model" | "control" | "icon" | "faq";
  readonly title: string;
  readonly subtitle: string;
  readonly anchorId: string;
  readonly keywords: string;
}

export interface QuickStartPersistedState {
  readonly dismissed: boolean;
  readonly manualDoneIds: readonly string[];
}

export interface WorkspaceQuickStartSignals {
  readonly onboardingCompleted: boolean;
  readonly hasActivePlan: boolean;
  readonly hasLoggedMeal: boolean;
}

export interface ResolvedQuickStartStep {
  readonly def: QuickStartStepDef;
  readonly checked: boolean;
  readonly autoCompleted: boolean;
}

export interface SandboxDishRow {
  readonly id: string;
  readonly titleEn: string;
  readonly titleAr: string;
  readonly prepMin: number;
  readonly proteinG: number;
  readonly costEgp: number;
  readonly status: PlayabilityStatus;
  readonly imagePath?: string;
}

export interface GearSandboxEvaluation {
  readonly equippedIds: readonly string[];
  readonly panGeometry: PanGeometry;
  readonly playableCount: number;
  readonly workaroundCount: number;
  readonly lockedCount: number;
  readonly sampleDishes: readonly SandboxDishRow[];
}

export interface BudgetSandboxItem {
  readonly id: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly aisleEn: string;
  readonly aisleAr: string;
  readonly packLabelEn: string;
  readonly packLabelAr: string;
  readonly costEgp: number;
}

export interface ProteinSandboxMeal {
  readonly id: string;
  readonly slotEn: string;
  readonly slotAr: string;
  readonly titleEn: string;
  readonly titleAr: string;
  readonly proteinG: number;
  readonly prepMin: number;
}

export interface ProteinSandboxState {
  readonly checkedIds: readonly string[];
  readonly lowEnergyActive: boolean;
  readonly targetG: number;
  readonly currentProteinG: number;
  readonly pct: number;
  readonly treatUnlocked: boolean;
  readonly activeDinnerTitleEn: string;
  readonly activeDinnerTitleAr: string;
  readonly activeDinnerMin: number;
}

/**
 * Collects all EN and AR copy strings across Brochure & Guide content for verification.
 */
export function collectAllEditorialStrings(): readonly string[] {
  const strings: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === "string") {
      strings.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (node && typeof node === "object") {
      for (const val of Object.values(node)) walk(val);
    }
  };
  walk(BROCHURE_CONTENT);
  walk(GUIDE_CONTENT);
  return strings;
}

/**
 * Builds the searchable Field Manual command-palette index for a locale.
 */
export function buildGuideSearchIndex(locale: GuideLocale): readonly GuideSearchHit[] {
  const hits: GuideSearchHit[] = [];

  for (const zone of GUIDE_CONTENT.zones) {
    hits.push({
      id: `zone:${zone.id}`,
      group: "zone",
      title: `${zone.number} · ${pickText(zone.title, locale)}`,
      subtitle: pickText(zone.tag, locale),
      anchorId: zone.id,
      keywords: `${zone.title.en} ${zone.title.ar} ${zone.tag.en} ${zone.tag.ar}`,
    });
  }

  for (const pb of GUIDE_CONTENT.playbooks) {
    hits.push({
      id: `playbook:${pb.id}`,
      group: "playbook",
      title: pickText(pb.title, locale),
      subtitle: pickText(pb.dayTag, locale),
      anchorId: pb.anchor,
      keywords: `${pb.title.en} ${pb.title.ar} ${pb.summary.en} ${pb.summary.ar} ${pb.dayTag.en} ${pb.dayTag.ar}`,
    });
  }

  for (const model of GUIDE_CONTENT.mentalModels) {
    hits.push({
      id: `model:${model.id}`,
      group: "model",
      title: pickText(model.title, locale),
      subtitle: pickText(model.keyRule, locale),
      anchorId: `model-${model.id}`,
      keywords: `${model.title.en} ${model.title.ar} ${model.summary.en} ${model.summary.ar}`,
    });
  }

  for (const pin of GUIDE_CONTENT.controlMapPins) {
    hits.push({
      id: `control:${pin.pin}`,
      group: "control",
      title: `${pin.pin} · ${pickText(pin.title, locale)}`,
      subtitle: pickText(pin.detail, locale),
      anchorId: "ref-control-map",
      keywords: `${pin.pin} ${pin.title.en} ${pin.title.ar} ${pin.detail.en} ${pin.detail.ar}`,
    });
  }

  for (const entry of GUIDE_CONTENT.glossaryEntries) {
    hits.push({
      id: `icon:${entry.id}`,
      group: "icon",
      title: pickText(entry.label, locale),
      subtitle: pickText(entry.meaning, locale),
      anchorId: "ref-icon-glossary",
      keywords: `${entry.label.en} ${entry.label.ar} ${entry.meaning.en} ${entry.meaning.ar} ${entry.icon}`,
    });
  }

  for (const faq of GUIDE_CONTENT.faqs) {
    hits.push({
      id: `faq:${faq.id}`,
      group: "faq",
      title: pickText(faq.question, locale),
      subtitle: pickText(faq.answer, locale),
      anchorId: `faq-${faq.id}`,
      keywords: `${faq.question.en} ${faq.question.ar} ${faq.answer.en} ${faq.answer.ar} ${faq.category}`,
    });
  }

  return hits;
}

/**
 * Filters the guide command palette index using normalized bilingual Arabic/Latin matching.
 */
export function searchGuideIndex(
  index: readonly GuideSearchHit[],
  query: string,
): readonly GuideSearchHit[] {
  const normalized = normalizeArabicSearch(query);
  if (!normalized) {
    return index.slice(0, 12);
  }
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return index.filter((item) => {
    const haystack = normalizeArabicSearch(`${item.title} ${item.subtitle} ${item.keywords}`);
    return tokens.every((tok) => haystack.includes(tok));
  });
}

/**
 * Filters FAQ items using normalized Arabic/Latin matching.
 */
export function filterFaqItems(
  faqs: readonly FaqEntry[],
  query: string,
): readonly FaqEntry[] {
  const normalized = normalizeArabicSearch(query);
  if (!normalized) {
    return faqs;
  }
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return faqs.filter((faq) => {
    const haystack = normalizeArabicSearch(
      `${faq.question.en} ${faq.question.ar} ${faq.answer.en} ${faq.answer.ar}`,
    );
    return tokens.every((tok) => haystack.includes(tok));
  });
}

/**
 * Derives 4-step Endowed Progress Quick-Start checklist state (Step 1 always pre-checked).
 */
export function deriveQuickStartSteps(
  manualDoneIds: readonly string[],
  signals: WorkspaceQuickStartSignals,
): readonly ResolvedQuickStartStep[] {
  const manualSet = new Set(manualDoneIds);
  return GUIDE_CONTENT.quickStartSteps.map((def) => {
    const autoCompleted =
      def.endowed ||
      (def.id === "gear" && signals.onboardingCompleted) ||
      (def.id === "plan" && signals.hasActivePlan) ||
      (def.id === "eat" && signals.hasLoggedMeal);
    return {
      def,
      checked: autoCompleted || manualSet.has(def.id),
      autoCompleted,
    };
  });
}

export function computeQuickStartProgress(steps: readonly ResolvedQuickStartStep[]): {
  readonly completed: number;
  readonly total: number;
  readonly pct: number;
} {
  const total = steps.length;
  const completed = steps.filter((s) => s.checked).length;
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, pct };
}

export function readQuickStartStorage(): QuickStartPersistedState {
  if (typeof window === "undefined") {
    return { dismissed: false, manualDoneIds: [] };
  }
  try {
    const raw = window.localStorage.getItem(GUIDE_QUICKSTART_STORAGE_KEY);
    if (!raw) return { dismissed: false, manualDoneIds: [] };
    const parsed = JSON.parse(raw) as Partial<QuickStartPersistedState>;
    return {
      dismissed: Boolean(parsed.dismissed),
      manualDoneIds: Array.isArray(parsed.manualDoneIds)
        ? parsed.manualDoneIds.filter((v): v is string => typeof v === "string")
        : [],
    };
  } catch {
    return { dismissed: false, manualDoneIds: [] };
  }
}

export function writeQuickStartStorage(state: QuickStartPersistedState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUIDE_QUICKSTART_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage restrictions
  }
}

// ---------------------------------------------------------------------------
// Isolated Local-State Sandboxes (Pure Evaluators — Zero IndexedDB Writes)
// ---------------------------------------------------------------------------

export const SANDBOX_STARTER_GEAR_IDS: readonly string[] = [
  ...DEFAULT_STARTER_PROFILE.owned_equipment_ids,
];

export const SANDBOX_FEATURED_GEAR_IDS: readonly string[] = [
  "single_hotplate",
  "deep_nonstick_pan",
  "electric_chopper",
  "hand_mixer",
  "air_fryer",
  "oven",
];

const SANDBOX_DISH_SPECS: readonly {
  readonly id: string;
  readonly proteinG: number;
  readonly costEgp: number;
}[] = [
  { id: "meal_baneh_yogurt_garlic_skillet", proteinG: 46, costEgp: 42 },
  { id: "meal_foul_egg_shakshuka_pan", proteinG: 39, costEgp: 26 },
  { id: "meal_quraish_espresso_tiramisu", proteinG: 31, costEgp: 29 },
  { id: "meal_tuna_quraish_crunch_lunch", proteinG: 38, costEgp: 36 },
];

const STARTER_COMPONENTS_BY_ID = new Map(
  EGYPT_STARTER_BUNDLE.components.map((comp) => [comp.id, comp]),
);

const STARTER_MEALS_BY_ID = new Map(
  EGYPT_STARTER_BUNDLE.meals.map((meal) => [meal.id, meal]),
);

/**
 * Pure isolated Gear & Pan-Spec playability evaluator built directly on food-core.
 * Never mutates DEFAULT_EQUIPMENT_CATALOG or IndexedDB.
 */
export function evaluateGearSandbox(
  equippedIds: readonly string[],
  panGeometry: PanGeometry = DEFAULT_PAN_SPECIFICATIONS.geometry,
): GearSandboxEvaluation {
  const specs: PanSpecifications = {
    ...DEFAULT_PAN_SPECIFICATIONS,
    geometry: panGeometry,
  };
  const catalog: readonly EquipmentItem[] = applyPanSpecsToCatalog(
    DEFAULT_EQUIPMENT_CATALOG,
    specs,
  );
  const loadoutRes = deriveLoadout(equippedIds, catalog);
  const userCaps = new Set(loadoutRes.ok ? loadoutRes.value.capabilities : []);

  let playableCount = 0;
  let workaroundCount = 0;
  let lockedCount = 0;

  for (const meal of EGYPT_STARTER_BUNDLE.meals) {
    const res = evaluateMealPlayability(meal, STARTER_COMPONENTS_BY_ID, userCaps);
    const status: PlayabilityStatus = res.ok ? res.value.status : "LOCKED";
    if (status === "UNLOCKED") playableCount += 1;
    else if (status === "WORKAROUND_UNLOCKED") workaroundCount += 1;
    else lockedCount += 1;
  }

  const sampleDishes: SandboxDishRow[] = [];
  for (const spec of SANDBOX_DISH_SPECS) {
    const meal: AssemblyMeal | undefined = STARTER_MEALS_BY_ID.get(spec.id);
    if (!meal) continue;
    const res = evaluateMealPlayability(meal, STARTER_COMPONENTS_BY_ID, userCaps);
    const status: PlayabilityStatus = res.ok ? res.value.status : "LOCKED";
    sampleDishes.push({
      id: meal.id,
      titleEn: meal.name ?? meal.id,
      titleAr: meal.name_ar ?? meal.name ?? meal.id,
      prepMin: meal.assembly_min,
      proteinG: spec.proteinG,
      costEgp: spec.costEgp,
      status,
      imagePath: meal.media?.image_path,
    });
  }

  return {
    equippedIds: [...equippedIds],
    panGeometry,
    playableCount,
    workaroundCount,
    lockedCount,
    sampleDishes,
  };
}

export const BUDGET_SANDBOX_ITEMS: readonly BudgetSandboxItem[] = [
  {
    id: "ing_chicken_breast_baneh",
    nameEn: "Boneless Chicken Breast (Baneh)",
    nameAr: "صدور دجاج مخلية (بانيه)",
    aisleEn: "Meat & Poultry",
    aisleAr: "لحوم ودواجن",
    packLabelEn: "1 kg",
    packLabelAr: "1 كجم",
    costEgp: 215,
  },
  {
    id: "ing_quraish_tub",
    nameEn: "Quraish Cheese (250g × 3)",
    nameAr: "جبنة قريش (3 علب × 250 جم)",
    aisleEn: "Dairy & Eggs",
    aisleAr: "ألبان وبيض",
    packLabelEn: "750 g",
    packLabelAr: "750 جم",
    costEgp: 98,
  },
  {
    id: "ing_eggs_carton",
    nameEn: "Eggs (Half Carton · 15 eggs)",
    nameAr: "بيض (نص طبق · 15 بيضة)",
    aisleEn: "Dairy & Eggs",
    aisleAr: "ألبان وبيض",
    packLabelEn: "15 pcs",
    packLabelAr: "15 بيضة",
    costEgp: 66,
  },
  {
    id: "ing_foul_dry",
    nameEn: "Dry Fava Beans (Foul)",
    nameAr: "فول تدميس جاف",
    aisleEn: "Pantry Dry Goods",
    aisleAr: "بقوليات ومخزن",
    packLabelEn: "500 g",
    packLabelAr: "500 جم",
    costEgp: 32,
  },
  {
    id: "ing_lentils_dry",
    nameEn: "Dry Yellow Lentils (Adas)",
    nameAr: "عدس أصفر جاف",
    aisleEn: "Pantry Dry Goods",
    aisleAr: "بقوليات ومخزن",
    packLabelEn: "500 g",
    packLabelAr: "500 جم",
    costEgp: 34,
  },
];

export function evaluateBudgetCrossOffSandbox(crossedIds: readonly string[]): {
  readonly totalEgp: number;
  readonly checkoutEgp: number;
  readonly savedEgp: number;
  readonly remainingCount: number;
} {
  const crossed = new Set(crossedIds);
  let totalEgp = 0;
  let checkoutEgp = 0;
  let remainingCount = 0;

  for (const item of BUDGET_SANDBOX_ITEMS) {
    totalEgp += item.costEgp;
    if (!crossed.has(item.id)) {
      checkoutEgp += item.costEgp;
      remainingCount += 1;
    }
  }

  return {
    totalEgp,
    checkoutEgp,
    savedEgp: totalEgp - checkoutEgp,
    remainingCount,
  };
}

export const PROTEIN_SANDBOX_MEALS: readonly ProteinSandboxMeal[] = [
  {
    id: "lunch",
    slotEn: "Lunch",
    slotAr: "الغدا",
    titleEn: "Warm Foul & Whipped Quraish Tahini Plate",
    titleAr: "فول مدمس دافي مع كريمة القريش بالطحينة",
    proteinG: 52,
    prepMin: 5,
  },
  {
    id: "dinner",
    slotEn: "Dinner",
    slotAr: "العشا",
    titleEn: "Seared Chicken Breast with Garlic Yogurt",
    titleAr: "صدور فراخ مشوية بصوص الزبادي والثوم",
    proteinG: 46,
    prepMin: 6,
  },
];

const RESCUE_DINNER = {
  titleEn: "Shredded Tuna & Whipped Quraish Rice-Cake Crunch",
  titleAr: "سلطة تونة مفتتة بالجبنة القريش ورايس كيك مقرمش",
  proteinG: 44,
  prepMin: 4,
};

export function evaluateProteinTreatSandbox(
  checkedIds: readonly string[],
  lowEnergyActive: boolean,
  targetG: number = 120,
): ProteinSandboxState {
  const checked = new Set(checkedIds);
  let currentProteinG = 0;
  for (const meal of PROTEIN_SANDBOX_MEALS) {
    if (!checked.has(meal.id)) continue;
    if (meal.id === "dinner" && lowEnergyActive) {
      currentProteinG += RESCUE_DINNER.proteinG;
    } else {
      currentProteinG += meal.proteinG;
    }
  }
  const pct = targetG <= 0 ? 0 : Math.min(100, Math.round((currentProteinG / targetG) * 100));
  const treatUnlocked = pct >= 80;

  const defaultDinner = PROTEIN_SANDBOX_MEALS[1] ?? PROTEIN_SANDBOX_MEALS[0]!;
  return {
    checkedIds: [...checkedIds],
    lowEnergyActive,
    targetG,
    currentProteinG,
    pct,
    treatUnlocked,
    activeDinnerTitleEn: lowEnergyActive ? RESCUE_DINNER.titleEn : defaultDinner.titleEn,
    activeDinnerTitleAr: lowEnergyActive ? RESCUE_DINNER.titleAr : defaultDinner.titleAr,
    activeDinnerMin: lowEnergyActive ? RESCUE_DINNER.prepMin : defaultDinner.prepMin,
  };
}
