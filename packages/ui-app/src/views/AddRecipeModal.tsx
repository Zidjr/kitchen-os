import { useEffect, useState, type FormEvent } from "react";
import type {
  AssemblyMeal,
  BatchComponent,
  BlueprintVessel,
  Capability,
  Ingredient,
  MealSlot,
  RecipeBundle,
} from "food-core";
import type { StoragePort } from "storage-local";
import { Button, Card, Icon } from "../components/index.js";
import styles from "./AddRecipeModal.module.css";

export interface AddRecipeModalProps {
  readonly open: boolean;
  readonly storagePort: StoragePort;
  readonly ingredients: readonly Ingredient[];
  readonly locale: "en" | "ar";
  readonly onSaved: () => void;
  readonly onClose: () => void;
}

const GEAR_CAP_OPTIONS: readonly {
  readonly cap: Capability;
  readonly en: string;
  readonly ar: string;
}[] = [
  { cap: "SEAR_SAUTE", en: "Electric Hotplate", ar: "شعلة كهربا" },
  { cap: "DEEP_PAN", en: "Deep Granite Pan", ar: "طاسة جرانيت غويطة" },
  { cap: "CHOP_MINCE", en: "Food Chopper", ar: "كبة" },
  { cap: "WHIP_EMULSIFY", en: "Hand Mixer", ar: "مضرب بيض" },
  { cap: "REFRIGERATION", en: "Fridge", ar: "تلاجة" },
];

function slugifyId(prefix: string, raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 28);
  const stamp = Date.now().toString(36).slice(-4);
  return `${prefix}_${clean || "custom"}_${stamp}`;
}

export function AddRecipeModal({
  open,
  storagePort,
  ingredients,
  locale,
  onSaved,
  onClose,
}: AddRecipeModalProps) {
  const isAr = locale === "ar";
  const [mode, setMode] = useState<"manual" | "import">("manual");
  const [recipeKind, setRecipeKind] = useState<"meal" | "component">("meal");
  const [titleEn, setTitleEn] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [slot, setSlot] = useState<MealSlot>("DINNER");
  const [prepMin, setPrepMin] = useState("8");
  const [primaryIngredientId, setPrimaryIngredientId] = useState(
    () => ingredients[0]?.id ?? "ing_chicken_breast_baneh",
  );
  const [grams, setGrams] = useState("150");
  const [selectedCaps, setSelectedCaps] = useState<ReadonlySet<Capability>>(
    () => new Set<Capability>(["SEAR_SAUTE", "DEEP_PAN"]),
  );
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [bundleJson, setBundleJson] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const toggleCap = (cap: Capability) => {
    setSelectedCaps((prev) => {
      const next = new Set(prev);
      if (next.has(cap)) next.delete(cap);
      else next.add(cap);
      return next;
    });
  };

  const handleManualSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedEn = titleEn.trim();
    const trimmedAr = titleAr.trim();
    if (!trimmedEn && !trimmedAr) {
      setErrorMsg(
        isAr ? "اكتب اسم الوصفة بالعربي أو بالإنجليزي الأول." : "Enter a recipe name first.",
      );
      return;
    }

    const parsedPrep = Math.max(1, Number(prepMin) || 5);
    const parsedGrams = Math.max(20, Number(grams) || 120);
    const displayEn = trimmedEn || trimmedAr;
    const displayAr = trimmedAr || trimmedEn;
    const caps = Array.from(selectedCaps);

    setBusy(true);
    setErrorMsg(null);
    try {
      if (recipeKind === "meal") {
        const mealId = slugifyId("meal_user", displayEn);
        const vessel: BlueprintVessel =
          slot === "DESSERT" ? "dessert_cup" : caps.includes("SEAR_SAUTE") ? "skillet" : "bowl";
        const newMeal: AssemblyMeal = {
          id: mealId,
          name: displayEn,
          name_ar: displayAr,
          slot,
          component_ids: [],
          primary_protein: "CUSTOM",
          flavor_profile: `CUSTOM_${mealId.toUpperCase()}`,
          texture_class: "CUSTOM_HOME",
          temp_class: slot === "DESSERT" ? "COLD" : "WARM",
          sensory_contrasts_count: 3,
          assembly_min: parsedPrep,
          dish_count: 1,
          no_chop_eligible: parsedPrep <= 5,
          required_caps: caps,
          accelerator_caps: [],
          workarounds: [],
          finisher_usages: [{ ingredient_id: primaryIngredientId, grams_per_serving: parsedGrams }],
          media: {
            image_source: "blueprint",
            image_path: `/recipes/${mealId}.webp`,
            blueprint_vessel: vessel,
          },
        };
        const res = await storagePort.upsertMeals([newMeal]);
        if (!res.ok) {
          setErrorMsg(`${res.error.code}: ${res.error.message}`);
          return;
        }
      } else {
        const compId = slugifyId("comp_user", displayEn);
        const newComp: BatchComponent = {
          id: compId,
          name: displayEn,
          name_ar: displayAr,
          role: "PROTEIN",
          primary_protein: "CUSTOM",
          required_caps: caps,
          accelerator_caps: [],
          workarounds: [],
          active_prep_min: Math.min(parsedPrep, 10),
          passive_cook_min: Math.max(0, parsedPrep - 10),
          fridge_life_days: 4,
          freezer_safe: true,
          dish_count: 1,
          ingredient_usages: [
            { ingredient_id: primaryIngredientId, grams_per_serving: parsedGrams },
          ],
          media: {
            image_source: "blueprint",
            image_path: `/recipes/${compId}.webp`,
            blueprint_vessel: "pot",
          },
        };
        const res = await storagePort.upsertComponents([newComp]);
        if (!res.ok) {
          setErrorMsg(`${res.error.code}: ${res.error.message}`);
          return;
        }
      }
      onSaved();
      onClose();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const handleImportSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const trimmedJson = bundleJson.trim();
      const trimmedUrl = youtubeUrl.trim();
      if (trimmedJson.length > 0) {
        const parsed = JSON.parse(trimmedJson) as RecipeBundle;
        const res = await storagePort.importRecipeBundle(parsed);
        if (!res.ok) {
          setErrorMsg(`${res.error.code}: ${res.error.message}`);
          return;
        }
        onSaved();
        onClose();
        return;
      }

      if (trimmedUrl.length > 0) {
        const displayEn = titleEn.trim() || "Saved YouTube Recipe";
        const displayAr = titleAr.trim() || titleEn.trim() || "وصفة من يوتيوب";
        const mealId = slugifyId("meal_yt", displayEn);
        const newMeal: AssemblyMeal = {
          id: mealId,
          name: displayEn,
          name_ar: displayAr,
          slot,
          component_ids: [],
          primary_protein: "CUSTOM",
          flavor_profile: `YT_${mealId.toUpperCase()}`,
          texture_class: "SAVED_VIDEO",
          temp_class: "WARM",
          sensory_contrasts_count: 3,
          assembly_min: 10,
          dish_count: 1,
          no_chop_eligible: false,
          required_caps: ["SEAR_SAUTE", "DEEP_PAN"],
          accelerator_caps: [],
          workarounds: [],
          finisher_usages: [{ ingredient_id: primaryIngredientId, grams_per_serving: 150 }],
          media: {
            image_source: "youtube",
            source_ref: trimmedUrl,
            blueprint_vessel: "skillet",
          },
        };
        const res = await storagePort.upsertMeals([newMeal]);
        if (!res.ok) {
          setErrorMsg(`${res.error.code}: ${res.error.message}`);
          return;
        }
        onSaved();
        onClose();
        return;
      }

      setErrorMsg(
        isAr
          ? "الصق ملف JSON للوصفات أو رابط فيديو يوتيوب الأول."
          : "Paste a recipe bundle JSON or a YouTube recipe URL first.",
      );
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={styles.backdrop}
      data-testid="add-recipe-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-recipe-title"
        data-testid="add-recipe-modal"
      >
        <Card
          surface="elevated"
          padding="lg"
          headerAction={
            <Button
              variant="quiet"
              size="md"
              data-testid="add-recipe-close"
              aria-label={isAr ? "إغلاق" : "Close"}
              onClick={onClose}
            >
              <Icon name="x" size="sm" rtl="never" />
            </Button>
          }
        >
          <div className={styles.headerBlock}>
            <h2 id="add-recipe-title" className={styles.title} dir="auto">
              {isAr ? "إضافة وصفة جديدة" : "Add a Recipe"}
            </h2>
            <p className={styles.subtitle} dir="auto">
              {isAr
                ? "اكتب وصفتك بنفسك أو استورد حزمة JSON أو رابط فيديو يوتيوب."
                : "Create a dish or prep-ahead base manually, or import a JSON bundle / YouTube URL."}
            </p>
          </div>

          <div className={styles.modeSwitch} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "manual"}
              data-testid="add-recipe-tab-manual"
              className={
                mode === "manual" ? `${styles.modeBtn} ${styles.modeBtnActive}` : styles.modeBtn
              }
              onClick={() => setMode("manual")}
            >
              {isAr ? "إضافة يدوية" : "Manual Entry"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "import"}
              data-testid="add-recipe-tab-import"
              className={
                mode === "import" ? `${styles.modeBtn} ${styles.modeBtnActive}` : styles.modeBtn
              }
              onClick={() => setMode("import")}
            >
              {isAr ? "استيراد JSON / يوتيوب" : "Import JSON / YouTube"}
            </button>
          </div>

          {errorMsg ? (
            <p className={styles.errorText} role="alert" data-testid="add-recipe-error" dir="auto">
              {errorMsg}
            </p>
          ) : null}

          {mode === "manual" ? (
            <form className={styles.form} onSubmit={(e) => void handleManualSubmit(e)}>
              <div className={styles.fieldGrid}>
                <label className={styles.field}>
                  <span className={styles.label}>{isAr ? "النوع" : "Recipe Type"}</span>
                  <select
                    className={styles.input}
                    value={recipeKind}
                    data-testid="add-recipe-kind"
                    onChange={(e) => setRecipeKind(e.target.value as "meal" | "component")}
                  >
                    <option value="meal">{isAr ? "تجهيز سريع (وجبة)" : "Quick Meal"}</option>
                    <option value="component">{isAr ? "تحضير مسبق" : "Prep Ahead Base"}</option>
                  </select>
                </label>

                {recipeKind === "meal" ? (
                  <label className={styles.field}>
                    <span className={styles.label}>{isAr ? "وقت الوجبة" : "Meal Slot"}</span>
                    <select
                      className={styles.input}
                      value={slot}
                      data-testid="add-recipe-slot"
                      onChange={(e) => setSlot(e.target.value as MealSlot)}
                    >
                      <option value="BREAKFAST">{isAr ? "الفطار" : "Breakfast"}</option>
                      <option value="LUNCH">{isAr ? "الغدا" : "Lunch"}</option>
                      <option value="DINNER">{isAr ? "العشا" : "Dinner"}</option>
                      <option value="DESSERT">{isAr ? "الحلو" : "Sweet Treat"}</option>
                    </select>
                  </label>
                ) : null}
              </div>

              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "اسم الوصفة (إنجليزي)" : "Recipe Name (English)"}
                </span>
                <input
                  type="text"
                  className={styles.input}
                  value={titleEn}
                  data-testid="add-recipe-title-en"
                  placeholder={isAr ? "مثال: Spiced Chicken Skillet" : "e.g., Spiced Chicken Skillet"}
                  onChange={(e) => setTitleEn(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "اسم الوصفة (عربي)" : "Recipe Name (Arabic, optional)"}
                </span>
                <input
                  type="text"
                  className={styles.input}
                  value={titleAr}
                  dir="rtl"
                  data-testid="add-recipe-title-ar"
                  placeholder="مثال: طاسة فراخ متبلة سريعة"
                  onChange={(e) => setTitleAr(e.target.value)}
                />
              </label>

              <div className={styles.fieldGrid}>
                <label className={styles.field}>
                  <span className={styles.label}>{isAr ? "المكون الأساسي" : "Main Ingredient"}</span>
                  <select
                    className={styles.input}
                    value={primaryIngredientId}
                    data-testid="add-recipe-ingredient"
                    onChange={(e) => setPrimaryIngredientId(e.target.value)}
                  >
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {isAr && ing.name_ar ? ing.name_ar : ing.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={styles.field}>
                  <span className={styles.label}>{isAr ? "الكمية (جم)" : "Serving Size (g)"}</span>
                  <input
                    type="number"
                    min="20"
                    className={styles.input}
                    value={grams}
                    data-testid="add-recipe-grams"
                    onChange={(e) => setGrams(e.target.value)}
                  />
                </label>

                <label className={styles.field}>
                  <span className={styles.label}>{isAr ? "الوقت (دقيقة)" : "Prep Time (min)"}</span>
                  <input
                    type="number"
                    min="1"
                    className={styles.input}
                    value={prepMin}
                    data-testid="add-recipe-prep-min"
                    onChange={(e) => setPrepMin(e.target.value)}
                  />
                </label>
              </div>

              <div className={styles.field}>
                <span className={styles.label}>{isAr ? "المعدات المطلوبة" : "Gear Needed"}</span>
                <div className={styles.chipRow}>
                  {GEAR_CAP_OPTIONS.map((opt) => {
                    const active = selectedCaps.has(opt.cap);
                    return (
                      <button
                        key={opt.cap}
                        type="button"
                        aria-pressed={active}
                        className={
                          active ? `${styles.capChip} ${styles.capChipActive}` : styles.capChip
                        }
                        onClick={() => toggleCap(opt.cap)}
                      >
                        {isAr ? opt.ar : opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.actions}>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={busy}
                  data-testid="add-recipe-submit"
                >
                  {busy
                    ? isAr
                      ? "جاري الحفظ..."
                      : "Saving..."
                    : isAr
                      ? "حفظ الوصفة"
                      : "Save Recipe"}
                </Button>
                <Button type="button" variant="secondary" size="md" onClick={onClose}>
                  {isAr ? "إلغاء" : "Cancel"}
                </Button>
              </div>
            </form>
          ) : (
            <form className={styles.form} onSubmit={(e) => void handleImportSubmit(e)}>
              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "رابط وصفة من يوتيوب" : "YouTube Recipe URL"}
                </span>
                <input
                  type="url"
                  className={styles.input}
                  value={youtubeUrl}
                  data-testid="import-youtube-url"
                  placeholder="https://www.youtube.com/watch?v=..."
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "اسم الوصفة (للرابط)" : "Dish Name (for YouTube link)"}
                </span>
                <input
                  type="text"
                  className={styles.input}
                  value={titleEn}
                  placeholder={isAr ? "مثال: High-Protein Chicken Bowl" : "e.g., High-Protein Chicken Bowl"}
                  onChange={(e) => setTitleEn(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "أو الصق حزمة وصفات JSON" : "Or Paste Recipe Bundle JSON"}
                </span>
                <textarea
                  className={styles.textarea}
                  rows={5}
                  value={bundleJson}
                  data-testid="import-bundle-json"
                  placeholder='{"bundle_version":"1.0","region":"CUSTOM","ingredients":[],"components":[],"meals":[]}'
                  onChange={(e) => setBundleJson(e.target.value)}
                />
              </label>

              <div className={styles.actions}>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={busy}
                  data-testid="import-recipe-submit"
                >
                  {busy
                    ? isAr
                      ? "جاري الاستيراد..."
                      : "Importing..."
                    : isAr
                      ? "استيراد وحفظ"
                      : "Import & Save"}
                </Button>
                <Button type="button" variant="secondary" size="md" onClick={onClose}>
                  {isAr ? "إلغاء" : "Cancel"}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
