import type { Aisle, GearTag, GoalType, Language, MealSlotType, RecipeCategory } from "food-core";

export const DAY_NAMES_AR = [
  "السبت",
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
] as const;

export const DAY_NAMES_EN = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"] as const;

export function dayName(index: number, lang: Language): string {
  return lang === "ar" ? (DAY_NAMES_AR[index] ?? "") : (DAY_NAMES_EN[index] ?? "");
}

export function slotLabel(slot: MealSlotType, lang: Language): string {
  const map: Record<MealSlotType, { ar: string; en: string }> = {
    breakfast: { ar: "الفطار", en: "BREAKFAST" },
    lunch: { ar: "الغدا", en: "LUNCH" },
    dinner: { ar: "العشا", en: "DINNER" },
    snack: { ar: "سناك", en: "SNACK" },
    sweet: { ar: "تحلية بروتين", en: "PROTEIN SWEET" },
  };
  return map[slot][lang];
}

export function categoryLabel(cat: RecipeCategory | "all" | "custom", lang: Language): string {
  const map: Record<RecipeCategory | "all" | "custom", { ar: string; en: string }> = {
    all: { ar: "الكل", en: "ALL" },
    breakfast: { ar: "فطار", en: "BREAKFAST" },
    main: { ar: "وجبات رئيسية", en: "MAINS" },
    snack: { ar: "سناك", en: "SNACKS" },
    sweet: { ar: "حلويات بروتين", en: "SWEETS" },
    custom: { ar: "وصفاتي", en: "MY RECIPES" },
  };
  return map[cat][lang];
}

export function gearLabel(gear: GearTag, lang: Language): string {
  const map: Record<GearTag, { ar: string; en: string }> = {
    stovetop: { ar: "بوتاجاز / شعلة", en: "STOVETOP" },
    air_fryer: { ar: "إير فراير", en: "AIR FRYER" },
    oven: { ar: "فرن", en: "OVEN" },
    microwave: { ar: "ميكروويف", en: "MICROWAVE" },
    blender: { ar: "خلاط / كبة", en: "BLENDER / CHOPPER" },
    no_cook: { ar: "بدون طبخ", en: "NO COOK" },
  };
  return map[gear][lang];
}

export function goalLabel(goal: GoalType, lang: Language): string {
  const map: Record<GoalType, { ar: string; en: string }> = {
    cut: { ar: "تنشيف (خسارة دهون)", en: "CUT (FAT LOSS)" },
    lean_bulk: { ar: "ضخامة صافية (عضل)", en: "LEAN BULK" },
    maintain: { ar: "ثبات وصحة", en: "MAINTAIN" },
    custom: { ar: "ماكروز مخصصة", en: "CUSTOM MACROS" },
  };
  return map[goal][lang];
}

export function aisleLabel(aisle: Aisle, lang: Language): string {
  const map: Record<Aisle, { ar: string; en: string }> = {
    meat: { ar: "لحوم ودواجن", en: "MEAT & POULTRY" },
    dairy: { ar: "ألبان وبيض", en: "DAIRY & EGGS" },
    produce: { ar: "خضار وفاكهة", en: "FRESH PRODUCE" },
    pantry: { ar: "بقالة وحبوب", en: "PANTRY & GRAINS" },
    spices: { ar: "زيوت وصوصات", en: "OILS & SAUCES" },
  };
  return map[aisle][lang];
}

export function formatServings(servings: number, lang: Language): string {
  const clean = Number.isInteger(servings)
    ? String(servings)
    : servings.toFixed(2).replace(/0$/, "");
  return lang === "ar" ? `${clean}× حصة` : `${clean}×`;
}
