import { useMemo, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  computeRecipeMacros,
  formatPriceRange,
  type GearTag,
  type Ingredient,
  type Recipe,
  type RecipeCategory,
  type RecipeIngredient,
  type UserProfile,
} from "food-core";
import { Button, FilterPill, ModalSheet } from "../components/Primitives.js";
import { categoryLabel, gearLabel } from "../i18n.js";
import styles from "./views.module.css";

const ALL_GEAR: readonly GearTag[] = [
  "stovetop",
  "air_fryer",
  "oven",
  "microwave",
  "blender",
  "no_cook",
];

const CATEGORIES: readonly RecipeCategory[] = ["breakfast", "main", "snack", "sweet"];

export function RecipeBuilderModal({
  open,
  profile,
  ingredients,
  priceOverrides,
  onSave,
  onClose,
}: {
  readonly open: boolean;
  readonly profile: UserProfile;
  readonly ingredients: readonly Ingredient[];
  readonly priceOverrides: Readonly<Record<string, number>>;
  readonly onSave: (recipe: Recipe) => void;
  readonly onClose: () => void;
}) {
  const lang = profile.language;
  const isAr = lang === "ar";

  const [name, setName] = useState("");
  const [category, setCategory] = useState<RecipeCategory>("main");
  const [prepMin, setPrepMin] = useState(10);
  const [cookMin, setCookMin] = useState(10);
  const [batchYield, setBatchYield] = useState(3);
  const [gear, setGear] = useState<readonly GearTag[]>(["stovetop"]);
  const [items, setItems] = useState<readonly RecipeIngredient[]>([
    { ingredient_id: ingredients[0]?.id ?? "chicken_breast", grams: 180 },
    { ingredient_id: "white_rice", grams: 80 },
  ]);
  const [stepsText, setStepsText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const ingredientsMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const liveDraft: Recipe = useMemo(
    () => ({
      id: "draft",
      name_ar: name || "وصفة جديدة",
      name_en: name || "New Recipe",
      category,
      gear,
      prep_min: prepMin,
      cook_min: cookMin,
      batch_yield_servings: batchYield,
      fridge_days: 3,
      tags: ["custom"],
      ingredients: items,
      steps: [],
    }),
    [name, category, gear, prepMin, cookMin, batchYield, items],
  );

  const liveMacros = useMemo(
    () => computeRecipeMacros(liveDraft, ingredientsMap, 1, priceOverrides, profile.price_mode),
    [liveDraft, ingredientsMap, priceOverrides, profile.price_mode],
  );

  const toggleGear = (tag: GearTag) => {
    setGear((prev) => (prev.includes(tag) ? prev.filter((g) => g !== tag) : [...prev, tag]));
  };

  const addIngredientRow = () => {
    const used = new Set(items.map((i) => i.ingredient_id));
    const nextIng = ingredients.find((i) => !used.has(i.id)) ?? ingredients[0];
    if (!nextIng) return;
    setItems((prev) => [...prev, { ingredient_id: nextIng.id, grams: 100 }]);
  };

  const updateRow = (idx: number, patch: Partial<RecipeIngredient>) => {
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const removeRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError(isAr ? "اكتب اسم الوصفة الأول" : "Enter a recipe name first");
      return;
    }

    const lines = stepsText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const finalSteps =
      lines.length > 0
        ? lines.map((text) => ({ text_ar: text, text_en: text }))
        : [{ text_ar: "جهّز المكونات وسوّيها وقدّمها بالهنا.", text_en: "Prep, cook, and serve." }];

    const id = `custom_${Date.now().toString(36)}`;
    const created: Recipe = {
      id,
      name_ar: cleanName,
      name_en: cleanName,
      category,
      gear: gear.length > 0 ? gear : ["no_cook"],
      prep_min: Math.max(1, prepMin),
      cook_min: Math.max(0, cookMin),
      batch_yield_servings: Math.max(1, batchYield),
      fridge_days: 3,
      image_path: "/recipes/meal_baneh_yogurt_garlic_skillet.webp",
      is_custom: true,
      tags: ["custom", "high_protein"],
      ingredients: items.filter((i) => i.grams > 0),
      steps: finalSteps,
    };

    onSave(created);
    setName("");
    setStepsText("");
    setError(null);
    onClose();
  };

  return (
    <ModalSheet
      open={open}
      wide
      title={isAr ? "بناء وصفة جديدة (بماكروز حقيقية)" : "BUILD CUSTOM RECIPE (LIVE MACROS)"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Live Macro Preview Strip */}
        <div className={styles.macroStrip}>
          <div className={styles.macroBox}>
            <span className={styles.macroLabel}>{isAr ? "سعرات" : "KCAL"}</span>
            <span className={`${styles.macroValue} numeric`}>{liveMacros.kcal}</span>
          </div>
          <div className={styles.macroBox}>
            <span className={styles.macroLabel}>{isAr ? "بروتين" : "PROTEIN"}</span>
            <span className={`${styles.macroValue} numeric`}>
              {Math.round(liveMacros.protein_g)}g
            </span>
          </div>
          <div className={styles.macroBox}>
            <span className={styles.macroLabel}>{isAr ? "كارب / دهون" : "C / F"}</span>
            <span className={`${styles.macroValue} numeric`} style={{ fontSize: 18 }}>
              {Math.round(liveMacros.carbs_g)}g / {Math.round(liveMacros.fat_g)}g
            </span>
          </div>
          <div className={styles.macroBox}>
            <span className={styles.macroLabel}>
              {profile.price_mode === "hidden"
                ? isAr
                  ? "الوقت"
                  : "TIME"
                : isAr
                  ? "تقديري"
                  : "EST. COST"}
            </span>
            <span className={`${styles.macroValue} numeric`} style={{ fontSize: 18 }}>
              {profile.price_mode === "hidden"
                ? `${prepMin + cookMin} ${isAr ? "د" : "min"}`
                : formatPriceRange(
                    liveMacros.cost_low_egp,
                    liveMacros.cost_high_egp,
                    profile.currency,
                    lang,
                  )}
            </span>
          </div>
        </div>

        <div className={styles.fieldGrid}>
          <label className={styles.fieldLabel}>
            {isAr ? "اسم الوصفة" : "Recipe Name"}
            <input
              type="text"
              className={styles.fieldInput}
              placeholder={
                isAr ? "مثلاً: شاورما فراخ دايت بالأرز" : "e.g., High-Protein Shawarma Bowl"
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="builder-name-input"
            />
          </label>
          <label className={styles.fieldLabel}>
            {isAr ? "التصنيف" : "Category"}
            <select
              className={styles.fieldSelect}
              value={category}
              onChange={(e) => setCategory(e.target.value as RecipeCategory)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c, lang)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={styles.fieldGrid}>
          <label className={styles.fieldLabel}>
            {isAr ? "وقت التحضير (دقيقة)" : "Prep (min)"}
            <input
              type="number"
              inputMode="numeric"
              className={styles.fieldInput}
              value={prepMin}
              onChange={(e) => setPrepMin(Number(e.target.value) || 5)}
            />
          </label>
          <label className={styles.fieldLabel}>
            {isAr ? "وقت الطبخ (دقيقة)" : "Cook (min)"}
            <input
              type="number"
              inputMode="numeric"
              className={styles.fieldInput}
              value={cookMin}
              onChange={(e) => setCookMin(Number(e.target.value) || 0)}
            />
          </label>
          <label className={styles.fieldLabel}>
            {isAr ? "ينفع يتعمل كام علبة؟" : "Batch Container Yield"}
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={6}
              className={styles.fieldInput}
              value={batchYield}
              onChange={(e) => setBatchYield(Number(e.target.value) || 1)}
            />
          </label>
          <div className={styles.fieldLabel}>
            <span>{isAr ? "الأجهزة المطلوبة" : "Gear Needed"}</span>
            <div className={styles.rowWrap}>
              {ALL_GEAR.map((g) => (
                <FilterPill key={g} active={gear.includes(g)} onClick={() => toggleGear(g)}>
                  {gearLabel(g, lang)}
                </FilterPill>
              ))}
            </div>
          </div>
        </div>

        {/* Multi-Ingredient List */}
        <div>
          <div className={styles.rowBetween} style={{ marginBottom: 8 }}>
            <strong className={styles.mutedText}>
              {isAr ? "المكونات (للحصة الواحدة):" : "Ingredients (per 1 serving):"}
            </strong>
            <Button
              variant="ghost"
              size="sm"
              onClick={addIngredientRow}
              data-testid="builder-add-ingredient"
            >
              <Plus size={14} />
              <span>{isAr ? "+ إضافة مكون" : "+ ADD INGREDIENT"}</span>
            </Button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {items.map((row, idx) => (
              <div key={idx} className={styles.builderIngRow}>
                <select
                  className={styles.fieldSelect}
                  value={row.ingredient_id}
                  onChange={(e) => updateRow(idx, { ingredient_id: e.target.value })}
                >
                  {ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {isAr ? ing.name_ar : ing.name_en} ({ing.protein_100g}g P / 100g)
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  inputMode="numeric"
                  min={5}
                  className={`${styles.fieldInput} numeric`}
                  value={row.grams}
                  onChange={(e) => updateRow(idx, { grams: Number(e.target.value) || 0 })}
                  aria-label="grams"
                />
                <Button
                  variant="blush"
                  size="sm"
                  disabled={items.length <= 1}
                  onClick={() => removeRow(idx)}
                  aria-label="Remove ingredient"
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <label className={styles.fieldLabel}>
          {isAr ? "خطوات التحضير (كل خطوة في سطر)" : "Cooking Steps (one step per line)"}
          <textarea
            rows={3}
            className={styles.fieldInput}
            placeholder={
              isAr
                ? "١. تبّل الفراخ وشوّحها ٦ دقايق\n٢. قدّمها مع الأرز"
                : "1. Season and sear chicken 6 min\n2. Serve over steamed rice"
            }
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
          />
        </label>

        {error ? (
          <p style={{ color: "var(--accent-primary)", margin: 0, fontWeight: 700 }}>{error}</p>
        ) : null}

        <div className={styles.rowBetween}>
          <Button variant="ghost" onClick={onClose}>
            {isAr ? "إلغاء" : "CANCEL"}
          </Button>
          <Button type="submit" variant="primary" size="lg" data-testid="builder-save-btn">
            {isAr ? "حفظ الوصفة" : "SAVE RECIPE"}
          </Button>
        </div>
      </form>
    </ModalSheet>
  );
}
