import { useEffect, useMemo, useState } from "react";
import {
  calculateMealEconomics,
  type AssemblyMeal,
  type BatchComponent,
  type Capability,
  type CookingHeatLevel,
  type Ingredient,
  type MealSlot,
  type RecipeInstructionStep,
  type RecipeMedia,
} from "food-core";
import { getStarterInstructions, type StoragePort } from "storage-local";
import { Button, Icon, MetricPill, type KitchenGlyphName } from "../components/index.js";
import { NumericStat } from "../design/NumericStat.js";
import { useTactileAudio } from "../design/useTactileAudio.js";
import { RecipePlateMedia } from "./media/RecipePlateMedia.js";
import styles from "./RecipeDetailDrawer.module.css";

export interface RecipeIngredientLine {
  readonly id: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly grams: number;
  readonly householdEn?: string;
  readonly householdAr?: string;
}

export interface RecipeDetailTarget {
  readonly id: string;
  readonly kind: "meal" | "component";
  readonly titleEn: string;
  readonly titleAr: string;
  readonly prepMin: number;
  readonly proteinG: number;
  readonly fatG: number;
  readonly kcal: number;
  readonly costEgp: number;
  readonly slot?: MealSlot;
  readonly role?: BatchComponent["role"];
  readonly requiredCaps: readonly Capability[];
  readonly media?: RecipeMedia;
  readonly sourceRef?: string;
  readonly workaroundNoteEn?: string;
  readonly workaroundNoteAr?: string;
  readonly ingredientLines: readonly RecipeIngredientLine[];
  readonly instructions: readonly RecipeInstructionStep[];
}

export interface RecipeDetailDrawerProps {
  readonly recipe: RecipeDetailTarget | null;
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
  readonly currency: string;
  readonly initialDensity?: "guided" | "pro";
  readonly testIdPrefix?: "codex-sheet" | "recipe-sheet";
  readonly dialogTestId?: string;
  readonly onClose: () => void;
  readonly onStartCook?: () => void;
  readonly onPhotoUnlocked?: (recipeId: string, nextMedia: RecipeMedia) => void;
}

interface ToolMeta {
  readonly glyph: KitchenGlyphName;
  readonly en: string;
  readonly ar: string;
}

const TOOL_CATALOG: Readonly<Record<string, ToolMeta>> = {
  single_hotplate: {
    glyph: "hotplate",
    en: "Electric Hotplate",
    ar: "الشعلة الكهربا",
  },
  deep_nonstick_pan: {
    glyph: "granite_pan",
    en: "Deep Granite Pan + Lid",
    ar: "الطاسة الجرانيت بالغطاء",
  },
  electric_chopper: {
    glyph: "chopper",
    en: "Food Chopper",
    ar: "الكبة",
  },
  hand_mixer: {
    glyph: "hand_mixer",
    en: "Hand Mixer",
    ar: "مضرب البيض",
  },
  fridge_freezer: {
    glyph: "fridge",
    en: "Fridge",
    ar: "التلاجة",
  },
  kettle: {
    glyph: "kettle",
    en: "Electric Kettle",
    ar: "الكاتل",
  },
  air_fryer: {
    glyph: "air_fryer",
    en: "Air Fryer",
    ar: "الإير فراير",
  },
};

function resolveToolMeta(toolUsed: string): ToolMeta {
  return (
    TOOL_CATALOG[toolUsed] ?? {
      glyph: "granite_pan",
      en: "Deep Granite Pan + Lid",
      ar: "الطاسة الجرانيت بالغطاء",
    }
  );
}

function formatHeatLabel(heat: CookingHeatLevel | undefined, isAr: boolean): string | null {
  if (!heat) return null;
  switch (heat) {
    case "NO_HEAT":
      return isAr ? "بدون نار" : "No Heat";
    case "LOW":
      return isAr ? "نار هادية" : "Low Heat";
    case "MED":
      return isAr ? "نار متوسطة" : "Medium Heat";
    case "MED_HIGH":
      return isAr ? "نار متوسطة عالية" : "Med-High Heat";
    case "COVERED_LOW":
      return isAr ? "هادية + غطاء" : "Covered Low";
  }
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function inferHouseholdMeasure(ingredientId: string, grams: number, isAr: boolean): string | undefined {
  if (ingredientId === "ing_eggs_carton") {
    const count = Math.max(1, Math.round(grams / 50));
    return isAr ? `حوالي ${count} بيضات` : `~${count} egg(s)`;
  }
  if (ingredientId === "ing_rice_cakes") {
    const count = Math.max(1, Math.round(grams / 9));
    return isAr ? `${count} رايس كيك` : `${count} rice cake(s)`;
  }
  if (ingredientId === "ing_tuna_shredded") {
    const cans = Math.max(1, Math.round(grams / 140));
    return isAr
      ? cans === 1
        ? "علبة تونة مصفاة"
        : `${cans} علب تونة مصفاة`
      : cans === 1
        ? "1 drained can"
        : `${cans} drained cans`;
  }
  if (ingredientId === "ing_greek_yogurt") {
    const cups = Math.round((grams / 170) * 10) / 10;
    return isAr ? `~${cups} علبة زبادي` : `~${cups} cup (170g)`;
  }
  if (ingredientId === "ing_quraish_tub" || ingredientId === "ing_quraish_loose") {
    const tbsp = Math.max(1, Math.round(grams / 15));
    return isAr ? `حوالي ${tbsp} معالق كبار` : `~${tbsp} tbsp`;
  }
  if (ingredientId === "ing_chicken_breast_baneh") {
    const breasts = Math.max(1, Math.round(grams / 160));
    return isAr
      ? breasts === 1
        ? "صدر فراخ بانيه"
        : `حوالي ${breasts} صدور بانيه`
      : breasts === 1
        ? "~1 medium breast"
        : `~${breasts} medium breasts`;
  }
  if (ingredientId === "ing_tahini" || ingredientId === "ing_cocoa_powder") {
    const tsp = Math.max(1, Math.round(grams / 5));
    return isAr ? `حوالي ${tsp} معالق صغيرة` : `~${tsp} tsp`;
  }
  return undefined;
}

function buildFallbackInstructions(
  titleEn: string,
  titleAr: string,
  prepMin: number,
  caps: readonly Capability[],
  slot: MealSlot | undefined,
  ingredientLines: readonly RecipeIngredientLine[],
): readonly RecipeInstructionStep[] {
  const usesHeat =
    caps.includes("SEAR_SAUTE") ||
    caps.includes("BOIL_SIMMER") ||
    caps.includes("DEEP_PAN") ||
    caps.includes("COVERED_SKILLET");
  const usesChopper = caps.includes("CHOP_MINCE") || caps.includes("PUREE_SOFT");
  const usesMixer = caps.includes("WHIP_EMULSIFY") || slot === "DESSERT";

  const inline = ingredientLines.slice(0, 4).map((line) => ({
    ingredient_id: line.id,
    name_en: line.nameEn,
    name_ar: line.nameAr,
    grams: line.grams,
  }));

  if (usesMixer) {
    return [
      {
        step_number: 1,
        title_en: "Puree dairy base smooth in Food Chopper",
        title_ar: "نعّم المكونات في الكبة",
        text_en: `Place the main dairy ingredients for ${titleEn} in the Food Chopper and blend 60 seconds until completely silky with zero curds.`,
        text_ar: `حط المكونات الأساسية لوصفة ${titleAr} في الكبة واضربها ٦٠ ثانية لحد ما تبقى ناعمة وحريري تماماً.`,
        tool_used: "electric_chopper",
        heat_level: "NO_HEAT",
        duration_sec: 60,
        inline_ingredients: inline,
        doneness_cue_en: "Smooth cream with zero graininess.",
        doneness_cue_ar: "كريمة ناعمة بدون أي حبيبات.",
      },
      {
        step_number: 2,
        title_en: "Whip airy with Hand Mixer & chill in Fridge",
        title_ar: "اخفق بمضرب البيض وبرّد في التلاجة",
        text_en:
          "Whip with the Hand Mixer for 60–90 seconds until airy, layer with dry toppings, and chill 15 min in the Fridge before serving.",
        text_ar:
          "اخفق الخليط بمضرب البيض ٦٠ لـ ٩٠ ثانية لحد ما ينفش، رصّه في كوباية وبرّده ١٥ دقيقة في التلاجة قبل الأكل.",
        tool_used: "hand_mixer",
        heat_level: "NO_HEAT",
        duration_sec: 90,
        doneness_cue_en: "Fluffy cold dessert ready to spoon.",
        doneness_cue_ar: "حلو بارد ومنفوش وجاهز للأكل.",
      },
    ];
  }

  return [
    {
      step_number: 1,
      title_en: usesChopper ? "Prep & pulse aromatics in Food Chopper" : "Gather & measure ingredients",
      title_ar: usesChopper ? "جهّز وافرم المكونات في الكبة" : "جهّز ووزّن المكونات",
      text_en: usesChopper
        ? `Pulse spices and soft bases for ${titleEn} in the Food Chopper until smooth and evenly combined.`
        : `Pull your prepped Fridge bases and measure out the ingredients for ${titleEn}.`,
      text_ar: usesChopper
        ? `اضرب التتبيلة والمكونات الطرية لوصفة ${titleAr} في الكبة لحد ما تنعم وتختلط.`
        : `طلّع التحضير المسبق من التلاجة وجهّز مكونات ${titleAr}.`,
      tool_used: usesChopper ? "electric_chopper" : "fridge_freezer",
      heat_level: "NO_HEAT",
      duration_sec: 90,
      inline_ingredients: inline,
      doneness_cue_en: "Everything measured and ready beside the counter.",
      doneness_cue_ar: "كل المكونات جاهزة وموزونة قدامك.",
    },
    {
      step_number: 2,
      title_en: usesHeat ? "Cook covered in Deep Granite Pan on Electric Hotplate" : "Assemble & season cold",
      title_ar: usesHeat ? "سوّي في الطاسة الجرانيت بالغطاء على الشعلة" : "جمّع الطبق وتبّله بدون نار",
      text_en: usesHeat
        ? `Cook or pan-revive in the Deep Granite Pan with Lid over Low-Medium Electric Hotplate heat for ${Math.max(3, prepMin)} min with a splash of water so nothing dries out.`
        : `Combine everything in a serving bowl in ${Math.max(2, prepMin)} min, season with lemon and cumin, and serve chilled straight from the Fridge.`,
      text_ar: usesHeat
        ? `سوّي أو سخّن في الطاسة الجرانيت بالغطاء على الشعلة الكهربا على نار هادية لمدة ${Math.max(3, prepMin)} دقايق مع معلقتين مية عشان تفضل طرية.`
        : `قلّب المكونات في طبق التقديم خلال ${Math.max(2, prepMin)} دقايق مع ليمون وكمون وقدّمها طازة.`,
      tool_used: usesHeat ? "deep_nonstick_pan" : "fridge_freezer",
      heat_level: usesHeat ? "COVERED_LOW" : "NO_HEAT",
      duration_sec: Math.max(2, prepMin) * 60,
      doneness_cue_en: usesHeat ? "Steaming hot, tender, and evenly coated." : "Chilled, seasoned, and balanced.",
      doneness_cue_ar: usesHeat ? "سخن وبطراوة مظبوطة ومتوزع بالتساوي." : "بارد ومتبّل وطعمه مظبوط.",
    },
  ];
}

/**
 * Builds a complete `RecipeDetailTarget` from an `AssemblyMeal` with scaled ingredients,
 * macros, cost, and tool-explicit instructions.
 */
export function buildMealDetailTarget(args: {
  readonly meal: AssemblyMeal;
  readonly componentsById: ReadonlyMap<string, BatchComponent>;
  readonly ingredientsById: ReadonlyMap<string, Ingredient>;
  readonly currency: string;
  readonly mediaOverride?: RecipeMedia;
}): RecipeDetailTarget {
  const { meal, componentsById, ingredientsById, currency, mediaOverride } = args;
  const econRes = calculateMealEconomics(
    meal,
    componentsById,
    ingredientsById,
    currency as "EGP" | "USD" | "EUR",
  );

  // Aggregate unique ingredients by id across component bases + sauce + finishers
  const usageMap = new Map<string, number>();
  const addUsage = (ingId: string, grams: number) => {
    usageMap.set(ingId, (usageMap.get(ingId) ?? 0) + grams);
  };
  for (const cid of meal.component_ids) {
    for (const u of componentsById.get(cid)?.ingredient_usages ?? []) {
      addUsage(u.ingredient_id, u.grams_per_serving);
    }
  }
  if (meal.sauce_id) {
    for (const u of componentsById.get(meal.sauce_id)?.ingredient_usages ?? []) {
      addUsage(u.ingredient_id, u.grams_per_serving);
    }
  }
  for (const u of meal.finisher_usages ?? []) {
    addUsage(u.ingredient_id, u.grams_per_serving);
  }

  const ingredientLines: RecipeIngredientLine[] = [...usageMap.entries()].map(([id, grams]) => {
    const ing = ingredientsById.get(id);
    return {
      id,
      nameEn: ing?.name ?? id,
      nameAr: ing?.name_ar ?? ing?.name ?? id,
      grams: Math.round(grams),
    };
  });

  const starterEntry = getStarterInstructions(meal.id);
  const instructions =
    meal.instructions && meal.instructions.length > 0
      ? meal.instructions
      : starterEntry?.instructions ??
        buildFallbackInstructions(
          meal.name ?? meal.id,
          meal.name_ar ?? meal.name ?? meal.id,
          meal.assembly_min,
          meal.required_caps ?? [],
          meal.slot,
          ingredientLines,
        );

  const workaround =
    meal.workarounds?.[0] ??
    meal.component_ids.map((cid) => componentsById.get(cid)?.workarounds[0]).find(Boolean);

  return {
    id: meal.id,
    kind: "meal",
    titleEn: meal.name ?? meal.id,
    titleAr: meal.name_ar ?? meal.name ?? meal.id,
    prepMin: meal.assembly_min,
    proteinG: econRes.ok ? Math.round(econRes.value.protein_g * 10) / 10 : 0,
    fatG: econRes.ok ? Math.round(econRes.value.fat_g * 10) / 10 : 0,
    kcal: econRes.ok ? Math.round(econRes.value.kcal) : 0,
    costEgp: econRes.ok ? Math.round(econRes.value.consumed_cost * 10) / 10 : 0,
    slot: meal.slot,
    requiredCaps: meal.required_caps ?? [],
    media: mediaOverride ?? meal.media,
    sourceRef: meal.source_ref ?? meal.media?.source_ref ?? starterEntry?.source_ref,
    workaroundNoteEn: workaround?.method_note,
    workaroundNoteAr: workaround?.method_note_ar,
    ingredientLines,
    instructions,
  };
}

/**
 * Builds a complete `RecipeDetailTarget` from a `BatchComponent` prep-ahead base.
 */
export function buildComponentDetailTarget(args: {
  readonly component: BatchComponent;
  readonly ingredientsById: ReadonlyMap<string, Ingredient>;
  readonly mediaOverride?: RecipeMedia;
}): RecipeDetailTarget {
  const { component, ingredientsById, mediaOverride } = args;
  let proteinG = 0;
  let fatG = 0;
  let kcal = 0;
  let costEgp = 0;

  const ingredientLines: RecipeIngredientLine[] = (component.ingredient_usages ?? []).map((u) => {
    const ing = ingredientsById.get(u.ingredient_id);
    if (ing) {
      proteinG += (ing.protein_100g * u.grams_per_serving) / 100;
      fatG += (ing.fat_100g * u.grams_per_serving) / 100;
      kcal += (ing.kcal_100g * u.grams_per_serving) / 100;
      costEgp += (ing.region_price_per_kg * u.grams_per_serving) / 1000;
    }
    return {
      id: u.ingredient_id,
      nameEn: ing?.name ?? u.ingredient_id,
      nameAr: ing?.name_ar ?? ing?.name ?? u.ingredient_id,
      grams: Math.round(u.grams_per_serving),
    };
  });

  const starterEntry = getStarterInstructions(component.id);
  const instructions =
    component.instructions && component.instructions.length > 0
      ? component.instructions
      : starterEntry?.instructions ??
        buildFallbackInstructions(
          component.name ?? component.id,
          component.name_ar ?? component.name ?? component.id,
          component.active_prep_min + component.passive_cook_min,
          component.required_caps,
          undefined,
          ingredientLines,
        );

  const workaround = component.workarounds[0];

  return {
    id: component.id,
    kind: "component",
    titleEn: component.name ?? component.id,
    titleAr: component.name_ar ?? component.name ?? component.id,
    prepMin: component.active_prep_min + component.passive_cook_min,
    proteinG: Math.round(proteinG * 10) / 10,
    fatG: Math.round(fatG * 10) / 10,
    kcal: Math.round(kcal),
    costEgp: Math.round(costEgp * 10) / 10,
    role: component.role,
    requiredCaps: component.required_caps,
    media: mediaOverride ?? component.media,
    sourceRef: component.source_ref ?? component.media?.source_ref ?? starterEntry?.source_ref,
    workaroundNoteEn: workaround?.method_note,
    workaroundNoteAr: workaround?.method_note_ar,
    ingredientLines,
    instructions,
  };
}

/**
 * Unified Clickable Recipe Detail Sheet / Drawer used across Today, Plan & Shop, and Recipes Codex.
 * Displays 4:3 photo/blueprint, full macros & EGP cost, explicit Tools Required chips,
 * scalable ingredients with household measures, numbered step-by-step instructions with live
 * countdown timers & doneness cues, and Start Cook Mode CTA.
 */
export function RecipeDetailDrawer(props: RecipeDetailDrawerProps) {
  if (!props.recipe) return null;
  const instanceKey = `${props.recipe.id}:${props.initialDensity ?? "guided"}`;
  return <RecipeDetailDrawerOpen key={instanceKey} {...props} recipe={props.recipe} />;
}

interface RecipeDetailDrawerOpenProps extends Omit<RecipeDetailDrawerProps, "recipe"> {
  readonly recipe: RecipeDetailTarget;
}

function RecipeDetailDrawerOpen({
  recipe,
  storagePort,
  locale,
  currency,
  initialDensity = "guided",
  testIdPrefix = "recipe-sheet",
  dialogTestId,
  onClose,
  onStartCook,
  onPhotoUnlocked,
}: RecipeDetailDrawerOpenProps) {
  const [density, setDensity] = useState<"guided" | "pro">(initialDensity);
  const [scale, setScale] = useState<1 | 2>(1);
  const [timerRemaining, setTimerRemaining] = useState<Readonly<Record<number, number>>>({});
  const [runningStep, setRunningStep] = useState<number | null>(null);
  const audio = useTactileAudio();

  const isAr = locale === "ar";
  const currencyUnit = isAr && currency === "EGP" ? "ج.م" : currency;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (runningStep === null) return;
    const interval = window.setInterval(() => {
      setTimerRemaining((prev) => {
        const current = prev[runningStep] ?? 0;
        if (current <= 1) {
          audio.playCue("stepComplete");
          setRunningStep(null);
          return { ...prev, [runningStep]: 0 };
        }
        return { ...prev, [runningStep]: current - 1 };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [runningStep, audio]);

  const toolsSummary = useMemo(() => {
    if (!recipe) return [];
    const grouped = new Map<string, { readonly meta: ToolMeta; readonly purposesEn: string[]; readonly purposesAr: string[] }>();
    for (const step of recipe.instructions) {
      const meta = resolveToolMeta(step.tool_used);
      const existing = grouped.get(step.tool_used);
      if (existing) {
        if (!existing.purposesEn.includes(step.title_en)) existing.purposesEn.push(step.title_en);
        if (!existing.purposesAr.includes(step.title_ar)) existing.purposesAr.push(step.title_ar);
      } else {
        grouped.set(step.tool_used, {
          meta,
          purposesEn: [step.title_en],
          purposesAr: [step.title_ar],
        });
      }
    }
    return [...grouped.entries()].map(([id, data]) => ({
      id,
      meta: data.meta,
      purpose: (isAr ? data.purposesAr : data.purposesEn).join(" · "),
    }));
  }, [recipe, isAr]);

  if (!recipe) return null;

  const title = isAr ? recipe.titleAr : recipe.titleEn;
  const resolvedDialogTestId =
    dialogTestId ?? (testIdPrefix === "codex-sheet" ? "codex-recipe-sheet" : "recipe-detail-drawer");
  const startCookTestId =
    testIdPrefix === "codex-sheet" ? "codex-start-cook-button" : "recipe-start-cook-button";

  const handleToggleTimer = (stepNumber: number, durationSec: number) => {
    if (runningStep === stepNumber) {
      setRunningStep(null);
      return;
    }
    const existing = timerRemaining[stepNumber];
    if (existing === undefined || existing <= 0) {
      setTimerRemaining((prev) => ({ ...prev, [stepNumber]: durationSec }));
    }
    audio.playCue("gearToggle");
    setRunningStep(stepNumber);
  };

  const handleResetTimer = (stepNumber: number, durationSec: number) => {
    if (runningStep === stepNumber) {
      setRunningStep(null);
    }
    setTimerRemaining((prev) => ({ ...prev, [stepNumber]: durationSec }));
  };

  const kindLabel =
    recipe.kind === "component"
      ? isAr
        ? "تحضير مسبق"
        : "Prep Ahead Base"
      : recipe.slot === "DESSERT"
        ? isAr
          ? "حلو بدون فرن"
          : "No-Bake Treat"
        : isAr
          ? "وجبة سريعة"
          : `${recipe.slot ?? "Meal"}`;

  return (
    <div
      className={styles.backdrop}
      data-testid={`${testIdPrefix}-backdrop`}
      onClick={onClose}
    >
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-detail-sheet-title"
        data-testid={resolvedDialogTestId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <div className={styles.headerCopy}>
            <div className={styles.eyebrowRow}>
              <span className={styles.kindBadge}>{kindLabel}</span>
              {recipe.sourceRef ? (
                <span className={styles.sourceBadge} data-testid="recipe-source-badge">
                  <Icon name="bookmark" size="sm" rtl="never" />
                  <span dir="auto">{recipe.sourceRef}</span>
                </span>
              ) : null}
            </div>
            <h2 id="recipe-detail-sheet-title" className={styles.title} dir="auto">
              {title}
            </h2>
          </div>

          <Button
            variant="quiet"
            size="md"
            data-testid={`${testIdPrefix}-close`}
            aria-label={isAr ? "إغلاق الوصفة" : "Close recipe"}
            onClick={onClose}
          >
            <Icon name="x" size="sm" rtl="never" />
          </Button>
        </div>

        <RecipePlateMedia
          recipeId={recipe.id}
          title={title}
          media={recipe.media}
          storage={storagePort}
          lang={locale}
          slot={recipe.slot}
          role={recipe.role}
          requiredCaps={recipe.requiredCaps}
          showCaptureControls={true}
          onPhotoUnlocked={
            onPhotoUnlocked ? (nextMedia) => onPhotoUnlocked(recipe.id, nextMedia) : undefined
          }
        />

        <div className={styles.macroGrid} data-testid="recipe-macro-summary">
          <div className={styles.macroCell}>
            <NumericStat
              value={Math.round(recipe.proteinG * scale * 10) / 10}
              unit={isAr ? "جم" : "g"}
              lang={locale}
              className={styles.macroValue}
            />
            <span className={styles.macroLabel}>{isAr ? "بروتين" : "Protein"}</span>
          </div>
          <div className={styles.macroCell}>
            <NumericStat
              value={Math.round(recipe.fatG * scale * 10) / 10}
              unit={isAr ? "جم" : "g"}
              lang={locale}
              className={styles.macroValue}
            />
            <span className={styles.macroLabel}>{isAr ? "دهون" : "Fat"}</span>
          </div>
          <div className={styles.macroCell}>
            <NumericStat
              value={Math.round(recipe.kcal * scale)}
              unit={isAr ? "سعرة" : "kcal"}
              lang={locale}
              className={styles.macroValue}
            />
            <span className={styles.macroLabel}>{isAr ? "سعرات" : "Energy"}</span>
          </div>
          <div className={styles.macroCell}>
            <NumericStat
              value={Math.round(recipe.costEgp * scale)}
              unit={currencyUnit}
              kind="price"
              lang={locale}
              className={styles.macroValue}
            />
            <span className={styles.macroLabel}>{isAr ? "التكلفة" : "Cost"}</span>
          </div>
        </div>

        {recipe.workaroundNoteEn ? (
          <p className={styles.workaroundBanner} dir="auto">
            {isAr
              ? `بديل الفرن والميكروويف: ${recipe.workaroundNoteAr ?? recipe.workaroundNoteEn}`
              : `No-oven stovetop method: ${recipe.workaroundNoteEn}`}
          </p>
        ) : null}

        {toolsSummary.length > 0 ? (
          <section className={styles.sectionBlock} data-testid="recipe-tools-section">
            <h3 className={styles.sectionTitle} dir="auto">
              {isAr ? "أدوات المطبخ المستخدمة في الطبق ده" : "Tools Required for This Dish"}
            </h3>
            <div className={styles.toolsGrid}>
              {toolsSummary.map((tool) => (
                <div key={tool.id} className={styles.toolChip}>
                  <span className={styles.toolIconWrap}>
                    <Icon name={tool.meta.glyph} size="sm" rtl="never" />
                  </span>
                  <div className={styles.toolCopy}>
                    <span className={styles.toolName} dir="auto">
                      {isAr ? tool.meta.ar : tool.meta.en}
                    </span>
                    <span className={styles.toolPurpose} dir="auto">
                      {tool.purpose}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {recipe.ingredientLines.length > 0 ? (
          <section className={styles.sectionBlock} data-testid="recipe-ingredients-section">
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle} dir="auto">
                {isAr ? "المكونات بالجرام والمقدار" : "Scaled Ingredients"}
              </h3>
              <div className={styles.scaleGroup} role="group" aria-label={isAr ? "مضاعفة الكمية" : "Scale servings"}>
                <button
                  type="button"
                  className={scale === 1 ? `${styles.scaleBtn} ${styles.scaleBtnActive}` : styles.scaleBtn}
                  data-testid="recipe-scale-1x"
                  onClick={() => setScale(1)}
                >
                  1×
                </button>
                <button
                  type="button"
                  className={scale === 2 ? `${styles.scaleBtn} ${styles.scaleBtnActive}` : styles.scaleBtn}
                  data-testid="recipe-scale-2x"
                  onClick={() => setScale(2)}
                >
                  2×
                </button>
              </div>
            </div>

            <ul className={styles.ingredientList}>
              {recipe.ingredientLines.map((line) => {
                const scaledGrams = Math.round(line.grams * scale);
                const household =
                  (isAr ? line.householdAr : line.householdEn) ??
                  inferHouseholdMeasure(line.id, scaledGrams, isAr);
                return (
                  <li key={line.id} className={styles.ingredientRow}>
                    <div className={styles.ingredientNameWrap}>
                      <span className={styles.ingredientName} dir="auto">
                        {isAr ? line.nameAr : line.nameEn}
                      </span>
                      {household ? (
                        <span className={styles.ingredientHousehold} dir="auto">
                          {household}
                        </span>
                      ) : null}
                    </div>
                    <NumericStat
                      value={scaledGrams}
                      unit={isAr ? "جم" : "g"}
                      lang={locale}
                      className={styles.ingredientGrams}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <div className={styles.modeTabs}>
          <Button
            variant={density === "guided" ? "primary" : "secondary"}
            size="md"
            data-testid={`${testIdPrefix}-guided-tab`}
            onClick={() => setDensity("guided")}
          >
            {isAr ? "خطوات بالتفصيل" : "Step-by-Step"}
          </Button>
          <Button
            variant={density === "pro" ? "primary" : "secondary"}
            size="md"
            data-testid={`${testIdPrefix}-pro-tab`}
            onClick={() => setDensity("pro")}
          >
            {isAr ? "بطاقة سريعة" : "Quick Card"}
          </Button>
        </div>

        {density === "guided" ? (
          <ol className={styles.stepList} data-testid={`${testIdPrefix}-guided-list`}>
            {recipe.instructions.map((step) => {
              const toolMeta = resolveToolMeta(step.tool_used);
              const heatLabel = formatHeatLabel(step.heat_level, isAr);
              const isCold = step.heat_level === "NO_HEAT";
              const remaining = timerRemaining[step.step_number];
              const isRunning = runningStep === step.step_number;
              const isDone = remaining === 0;
              const displaySec = remaining ?? step.duration_sec ?? 0;

              return (
                <li
                  key={step.step_number}
                  className={styles.stepCard}
                  data-testid={`recipe-step-${step.step_number}`}
                >
                  <div className={styles.stepTopRow}>
                    <span className={styles.stepNumBadge}>{step.step_number}</span>
                    <div className={styles.stepHeadingWrap}>
                      <h4 className={styles.stepTitle} dir="auto">
                        {isAr ? step.title_ar : step.title_en}
                      </h4>
                      <div className={styles.stepBadgeRow}>
                        <span className={styles.stepToolBadge}>
                          <Icon name={toolMeta.glyph} size="sm" rtl="never" />
                          <span>{isAr ? toolMeta.ar : toolMeta.en}</span>
                        </span>
                        {heatLabel ? (
                          <span
                            className={
                              isCold
                                ? `${styles.heatBadge} ${styles.heatBadgeCold}`
                                : styles.heatBadge
                            }
                          >
                            <Icon name="flame" size="sm" rtl="never" />
                            <span>{heatLabel}</span>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {step.inline_ingredients && step.inline_ingredients.length > 0 ? (
                    <div className={styles.inlineIngredientsRow}>
                      {step.inline_ingredients.map((ii) => (
                        <span key={`${step.step_number}-${ii.name_en}`} className={styles.inlineIngPill}>
                          <NumericStat
                            value={Math.round(ii.grams * scale)}
                            unit={isAr ? "جم" : "g"}
                            lang={locale}
                          />
                          <span dir="auto">{isAr ? ii.name_ar : ii.name_en}</span>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <p className={styles.stepText} dir="auto">
                    {isAr ? step.text_ar : step.text_en}
                  </p>

                  {step.doneness_cue_en || step.doneness_cue_ar ? (
                    <p className={styles.donenessCue} dir="auto">
                      <strong>{isAr ? "علامة الاستواء: " : "Look for: "}</strong>
                      {isAr
                        ? (step.doneness_cue_ar ?? step.doneness_cue_en)
                        : (step.doneness_cue_en ?? step.doneness_cue_ar)}
                    </p>
                  ) : null}

                  {step.duration_sec && step.duration_sec > 0 ? (
                    <div className={styles.timerRow}>
                      <button
                        type="button"
                        aria-pressed={isRunning}
                        data-testid={`step-timer-btn-${step.step_number}`}
                        className={[
                          styles.timerBtn,
                          isRunning ? styles.timerBtnRunning : "",
                          isDone ? styles.timerBtnDone : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => handleToggleTimer(step.step_number, step.duration_sec!)}
                      >
                        <Icon name={isRunning ? "pause" : isDone ? "check" : "play"} size="sm" rtl="never" />
                        <span dir="ltr">{formatCountdown(displaySec)}</span>
                        <span>
                          {isDone
                            ? isAr
                              ? "انتهى الوقت"
                              : "Done"
                            : isRunning
                              ? isAr
                                ? "إيقاف مؤقت"
                                : "Pause"
                              : isAr
                                ? "ابدأ المؤقت"
                                : "Start Timer"}
                        </span>
                      </button>

                      {remaining !== undefined && remaining !== step.duration_sec ? (
                        <button
                          type="button"
                          className={styles.timerResetBtn}
                          aria-label={isAr ? "إعادة ضبط المؤقت" : "Reset timer"}
                          onClick={() => handleResetTimer(step.step_number, step.duration_sec!)}
                        >
                          <Icon name="rotate-ccw" size="sm" rtl="never" />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : (
          <div className={styles.proTicket} data-testid={`${testIdPrefix}-pro-ticket`}>
            <MetricPill
              label={isAr ? "الوقت الكلي" : "Total Time"}
              value={String(recipe.prepMin)}
              unit={isAr ? "د" : "min"}
              tone="sage"
              compact
            />
            {recipe.ingredientLines.map((line) => (
              <div key={line.id} className={styles.proTicketRow}>
                <span dir="auto">{isAr ? line.nameAr : line.nameEn}</span>
                <NumericStat value={Math.round(line.grams * scale)} unit={isAr ? "جم" : "g"} lang={locale} />
              </div>
            ))}
            <ol className={styles.proStepsSummary}>
              {recipe.instructions.map((s) => (
                <li key={s.step_number} dir="auto">
                  {isAr ? s.title_ar : s.title_en}
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className={styles.sheetActions}>
          {onStartCook ? (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              data-testid={startCookTestId}
              onClick={() => {
                onClose();
                onStartCook();
              }}
            >
              <Icon name="chef-hat" size="sm" rtl="never" />
              <span>{isAr ? "ابدأ الطبخ خطوة بخطوة" : "Start Cook Mode"}</span>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
