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

export const DAY_NAMES_EN = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"] as const;

export function dayName(index: number, lang: Language): string {
  return lang === "ar" ? (DAY_NAMES_AR[index] ?? "") : (DAY_NAMES_EN[index] ?? "");
}

export function slotLabel(slot: MealSlotType, lang: Language): string {
  const map: Record<MealSlotType, { ar: string; en: string }> = {
    breakfast: { ar: "الفطار", en: "Breakfast" },
    lunch: { ar: "الغدا", en: "Lunch" },
    dinner: { ar: "العشا", en: "Dinner" },
    snack: { ar: "سناك", en: "Snack" },
    sweet: { ar: "تحلية بروتين", en: "Protein Sweet" },
  };
  return map[slot][lang];
}

export function categoryLabel(cat: RecipeCategory | "all" | "custom", lang: Language): string {
  const map: Record<RecipeCategory | "all" | "custom", { ar: string; en: string }> = {
    all: { ar: "الكل", en: "All" },
    breakfast: { ar: "فطار", en: "Breakfast" },
    main: { ar: "أطباق رئيسية", en: "Mains" },
    snack: { ar: "سناك", en: "Snacks" },
    sweet: { ar: "حلويات بروتين", en: "Sweets" },
    custom: { ar: "أطباقي", en: "My Dishes" },
  };
  return map[cat][lang];
}

export function gearLabel(gear: GearTag, lang: Language): string {
  const map: Record<GearTag, { ar: string; en: string }> = {
    stovetop: { ar: "بوتاجاز / شعلة", en: "Stovetop" },
    air_fryer: { ar: "إير فراير", en: "Air Fryer" },
    oven: { ar: "فرن", en: "Oven" },
    microwave: { ar: "ميكروويف", en: "Microwave" },
    blender: { ar: "خلاط / كبة", en: "Blender" },
    no_cook: { ar: "بدون طبخ", en: "No Cook" },
  };
  return map[gear][lang];
}

export function goalLabel(goal: GoalType, lang: Language): string {
  const map: Record<GoalType, { ar: string; en: string }> = {
    cut: { ar: "تنشيف (خسارة دهون)", en: "Cut (Fat Loss)" },
    lean_bulk: { ar: "ضخامة صافية (عضل)", en: "Lean Bulk" },
    maintain: { ar: "ثبات وصحة", en: "Maintain & Balance" },
    custom: { ar: "ماكروز مخصصة", en: "Custom Macros" },
  };
  return map[goal][lang];
}

export function aisleLabel(aisle: Aisle, lang: Language): string {
  const map: Record<Aisle, { ar: string; en: string }> = {
    meat: { ar: "لحوم ودواجن", en: "Meat & Poultry" },
    dairy: { ar: "ألبان وبيض", en: "Dairy & Eggs" },
    produce: { ar: "خضار وفاكهة", en: "Fresh Produce" },
    pantry: { ar: "بقالة وحبوب", en: "Pantry & Grains" },
    spices: { ar: "زيوت وصوصات", en: "Oils & Sauces" },
  };
  return map[aisle][lang];
}

export function formatServings(servings: number, lang: Language): string {
  const clean = Number.isInteger(servings)
    ? String(servings)
    : servings.toFixed(2).replace(/0$/, "");
  return lang === "ar" ? `${clean}× حصة` : `${clean}×`;
}
