import type { BatchStepProjection } from "./todayBatchModel.js";

export type ServingsScale = 1 | 2 | 4;
export type CockpitDensityMode = "GUIDED" | "PRO";

export interface BurnerTimerState {
  readonly id: string;
  readonly labelEn: string;
  readonly labelAr: string;
  readonly totalSec: number;
  readonly remainingSec: number;
  readonly running: boolean;
  readonly finished: boolean;
}

export interface AggregatedIngredientItem {
  readonly ingredientId: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly scaledGrams: number;
}

export interface SensoryDonenessCue {
  readonly heatDialEn: string;
  readonly heatDialAr: string;
  readonly visualEn: string;
  readonly visualAr: string;
  readonly aromaTextureEn: string;
  readonly aromaTextureAr: string;
  readonly safetyTipEn: string;
  readonly safetyTipAr: string;
}

export const TIMER_RING_RADIUS = 16;
export const TIMER_RING_CIRCUMFERENCE = 2 * Math.PI * TIMER_RING_RADIUS;

/**
 * Formats seconds into fixed-width MM:SS for strictly LTR tabular timer displays.
 */
export function formatCountdownClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Computes clockwise SVG stroke-dashoffset for remaining timer progress.
 */
export function computeClockwiseRingOffset(remainingSec: number, totalSec: number): number {
  if (totalSec <= 0) return TIMER_RING_CIRCUMFERENCE;
  const fraction = Math.max(0, Math.min(1, remainingSec / totalSec));
  return TIMER_RING_CIRCUMFERENCE * (1 - fraction);
}

/**
 * Aggregates and scales ingredient gram totals across all steps in the active batch wave.
 */
export function aggregateWaveIngredients(
  steps: readonly BatchStepProjection[],
  scale: ServingsScale,
): AggregatedIngredientItem[] {
  const byId = new Map<string, AggregatedIngredientItem>();

  for (const card of steps) {
    for (const line of card.ingredientLines) {
      const added = Math.round(line.gramsPerServing * scale);
      const existing = byId.get(line.ingredientId);
      if (existing) {
        byId.set(line.ingredientId, {
          ...existing,
          scaledGrams: existing.scaledGrams + added,
        });
      } else {
        byId.set(line.ingredientId, {
          ingredientId: line.ingredientId,
          nameEn: line.name,
          nameAr: line.nameAr,
          scaledGrams: added,
        });
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.scaledGrams - a.scaledGrams);
}

/**
 * Derives default Guided vs. Pro cockpit density from component mastery graduation.
 */
export function deriveDefaultCockpitDensity(steps: readonly BatchStepProjection[]): CockpitDensityMode {
  if (steps.length === 0) return "GUIDED";
  return steps.every((s) => s.isProCard) ? "PRO" : "GUIDED";
}

/**
 * Produces practical single-hotplate sensory doneness cues for each interleaved batch step.
 */
export function resolveSensoryDonenessCue(stepCard: BatchStepProjection): SensoryDonenessCue {
  if (stepCard.step.kind === "ZERO_HEAT_PREP") {
    return {
      heatDialEn: "NO HEAT · COUNTER PREP",
      heatDialAr: "بدون حرارة · تجهيز على الرخامة",
      visualEn: "Smooth, uniform emulsified coat or evenly chopped pieces with no dry pockets.",
      visualAr: "قوام متجانس ناعم أو تقطيع متساوٍ بدون تكتلات جافة.",
      aromaTextureEn: "Bright garlic, lemon, or toasted spice aroma; lifts cleanly off a spoon.",
      aromaTextureAr: "رائحة ثوم وليمون وتوابل واضحة، والقوام متماسك عند رفعه بالملعقة.",
      safetyTipEn: "Keep covered in the fridge immediately after mixing to lock in freshness.",
      safetyTipAr: "غطِّ العلبة وضعها في الثلاجة مباشرة للحفاظ على الطزاجة.",
    };
  }

  if (stepCard.step.kind === "PASSIVE_SIMMER") {
    return {
      heatDialEn: "HOTPLATE: LOW SIMMER",
      heatDialAr: "الشعلة: هادئة للتسوية",
      visualEn: "Gentle lazy bubbles around the pot rim under a cracked lid — never a violent boil.",
      visualAr: "فقاعات هادئة حول حافة الحلة مع غطاء موارب بدون غليان عنيف.",
      aromaTextureEn: "Deep savory steam; grains or legumes yield easily when pressed against the pot wall.",
      aromaTextureAr: "بخار عطري غني، والحبوب أو البقوليات تهرس بسهولة بظهر الملعقة.",
      safetyTipEn: "Use this passive window for zero-heat chopping or whisking while the burner works.",
      safetyTipAr: "استغل وقت التسوية الهادئة في تجهيز الصوصات أو التقطيع بدون حرارة.",
    };
  }

  return {
    heatDialEn: "HOTPLATE: MED-HIGH",
    heatDialAr: "الشعلة: متوسطة عالية",
    visualEn: "Warm golden-brown sear edge; protein releases naturally from the granite pan without sticking.",
    visualAr: "تحمير ذهبي دافئ على الحواف وتنفصل القطعة عن طاسة الجرانيت بسهولة دون التصاق.",
    aromaTextureEn: "Steady gentle sizzle (not smoking); center springs back firmly with clear juices.",
    aromaTextureAr: "طشة منتظمة بدون دخان كثيف، والقلب متماسك مع عصارة صافية عند الضغط.",
    safetyTipEn: "Cover with a tight lid for the final 2–3 minutes to trap steam and finish evenly without an oven.",
    safetyTipAr: "غطِّ الطاسة بإحكام في آخر ٢–٣ دقائق لحبس البخار وإنضاج القلب بالتساوي بدون فرن.",
  };
}

/**
 * Generates concise, actionable bilingual instruction copy for the active cockpit step.
 */
export function buildStepInstructionText(
  stepCard: BatchStepProjection,
  scale: ServingsScale,
  locale: "en" | "ar",
): string {
  const isAr = locale === "ar";
  const name = isAr ? stepCard.componentNameAr : stepCard.componentName;
  const dur = stepCard.step.duration_min;

  if (stepCard.step.kind === "ZERO_HEAT_PREP") {
    if (stepCard.interleavedInsideName) {
      const host = isAr
        ? (stepCard.interleavedInsideNameAr ?? stepCard.interleavedInsideName)
        : stepCard.interleavedInsideName;
      return isAr
        ? `أثناء تسوية ${host}، جهّز ${name} (كمية ${scale}x) لمدة ${dur} دقيقة بدون استخدام الشعلة.`
        : `While ${host} simmers passively, prep ${name} (${scale}x batch) on the counter for ${dur} min.`;
    }
    return isAr
      ? `جهّز ${name} (كمية ${scale}x) بالكامل على الرخامة خلال ${dur} دقيقة.`
      : `Prep and blend ${name} (${scale}x batch) on the counter for ${dur} min.`;
  }

  if (stepCard.step.kind === "PASSIVE_SIMMER") {
    return isAr
      ? `اخفض الشعلة واترك ${name} (كمية ${scale}x) يتسبّك على نار هادئة لمدة ${dur} دقيقة مع غطاء محكم.`
      : `Lower the hotplate and simmer ${name} (${scale}x batch) covered for ${dur} min while tackling zero-heat prep.`;
  }

  return isAr
    ? `سخّن الطاسة الجرانيت على حرارة متوسطة عالية واشوِ/شوّح ${name} (كمية ${scale}x) لمدة ${dur} دقيقة حتى يحمر بالتساوي.`
    : `Preheat your granite pan to medium-high and sear ${name} (${scale}x batch) for ${dur} min until evenly browned.`;
}
