import { useEffect, useState, type ChangeEvent } from "react";
import { Camera, Check, Flame, Pause, Play, RotateCcw, Timer } from "lucide-react";
import {
  computeRecipeMacros,
  formatHumanRecipeQuantity,
  formatPriceRange,
  type Ingredient,
  type Recipe,
  type UserProfile,
} from "food-core";
import type { KitchenStore } from "storage-local";
import { Button, FilterPill, ModalSheet, RecipePhoto } from "../components/Primitives.js";
import { gearLabel } from "../i18n.js";
import { useWakeLock } from "../pwa/useWakeLock.js";
import styles from "./views.module.css";

const SCALE_OPTIONS = [1, 1.5, 2, 3, 4, 6] as const;

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function playDoneBeep() {
  if (typeof window === "undefined") return;
  const Ctx = window.AudioContext;
  if (typeof Ctx !== "function") return;
  try {
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore audio context block
  }
}

export function RecipeDetailModal({
  recipe,
  initialServings,
  initialCookMode,
  profile,
  ingredientsMap,
  priceOverrides,
  store,
  onPhotoSaved,
  onClose,
}: {
  readonly recipe: Recipe | null;
  readonly initialServings: number;
  readonly initialCookMode: boolean;
  readonly profile: UserProfile;
  readonly ingredientsMap: ReadonlyMap<string, Ingredient>;
  readonly priceOverrides: Readonly<Record<string, number>>;
  readonly store: KitchenStore;
  readonly onPhotoSaved: (recipeId: string, blobKey: string) => void;
  readonly onClose: () => void;
}) {
  const [servings, setServings] = useState(initialServings || 1);
  const [cookMode, setCookMode] = useState(initialCookMode);
  const [doneSteps, setDoneSteps] = useState<ReadonlySet<number>>(() => new Set());
  const [activeTimer, setActiveTimer] = useState<{
    stepIdx: number;
    remaining: number;
    total: number;
    running: boolean;
  } | null>(null);
  const [uploading, setUploading] = useState(false);

  const wakeLock = useWakeLock(Boolean(recipe && cookMode));
  const lang = profile.language;
  const isAr = lang === "ar";

  useEffect(() => {
    if (!activeTimer || !activeTimer.running || activeTimer.remaining <= 0) return;
    const id = window.setInterval(() => {
      setActiveTimer((prev) => {
        if (!prev || !prev.running) return prev;
        const next = Math.max(0, prev.remaining - 1);
        if (next === 0) playDoneBeep();
        return { ...prev, remaining: next, running: next > 0 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  if (!recipe) return null;

  const hidePrices = profile.price_mode === "hidden";
  const macros = computeRecipeMacros(
    recipe,
    ingredientsMap,
    servings,
    priceOverrides,
    profile.price_mode,
  );

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const key = await store.saveRecipePhoto(recipe.id, file);
      onPhotoSaved(recipe.id, key);
    } finally {
      setUploading(false);
    }
  };

  const toggleStep = (idx: number) => {
    setDoneSteps((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <ModalSheet open={true} wide title={isAr ? recipe.name_ar : recipe.name_en} onClose={onClose}>
      {/* Top Hero Row */}
      <div className={styles.rowBetween}>
        <div className={styles.rowWrap}>
          <FilterPill
            active={!cookMode}
            onClick={() => setCookMode(false)}
            data-testid="detail-tab-overview"
          >
            {isAr ? "المكونات والماكروز" : "INGREDIENTS & MACROS"}
          </FilterPill>
          <FilterPill
            active={cookMode}
            onClick={() => setCookMode(true)}
            data-testid="detail-tab-cook"
          >
            <Flame size={14} />
            <span>{isAr ? "وضع الطبخ (شاشة شغالة)" : "COOK MODE (AWAKE)"}</span>
          </FilterPill>
        </div>

        <label className={styles.rowWrap} style={{ cursor: "pointer" }}>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => void handlePhotoUpload(e)}
            style={{ display: "none" }}
          />
          <span
            className={styles.statChip}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Camera size={14} />
            <span>{uploading ? "..." : isAr ? "غيّر الصورة" : "CHANGE PHOTO"}</span>
          </span>
        </label>
      </div>

      {/* Interactive Container / Serving Scaler */}
      <div className={styles.rowBetween} data-testid="detail-scaler">
        <span className={styles.mutedText}>
          {isAr ? "مقياس العلب / الحصص:" : "SCALE CONTAINERS / SERVINGS:"}
        </span>
        <div className={styles.rowWrap}>
          {SCALE_OPTIONS.map((mult) => (
            <FilterPill
              key={mult}
              active={Math.abs(servings - mult) < 0.01}
              onClick={() => setServings(mult)}
            >
              <span className="numeric">{mult}×</span>
            </FilterPill>
          ))}
        </div>
      </div>

      {/* Live Scaled Macros */}
      <div className={styles.macroStrip}>
        <div className={styles.macroBox}>
          <span className={styles.macroLabel}>{isAr ? "سعرات" : "KCAL"}</span>
          <span className={`${styles.macroValue} numeric`}>{macros.kcal}</span>
        </div>
        <div className={styles.macroBox}>
          <span className={styles.macroLabel}>{isAr ? "بروتين" : "PROTEIN"}</span>
          <span className={`${styles.macroValue} numeric`}>{Math.round(macros.protein_g)}g</span>
        </div>
        <div className={styles.macroBox}>
          <span className={styles.macroLabel}>{isAr ? "كارب / دهون" : "CARBS / FAT"}</span>
          <span className={`${styles.macroValue} numeric`} style={{ fontSize: 18 }}>
            {Math.round(macros.carbs_g)}g / {Math.round(macros.fat_g)}g
          </span>
        </div>
        <div className={styles.macroBox}>
          <span className={styles.macroLabel}>
            {hidePrices ? (isAr ? "الوقت" : "TIME") : isAr ? "تقديري" : "EST. COST"}
          </span>
          <span className={`${styles.macroValue} numeric`} style={{ fontSize: 18 }}>
            {hidePrices
              ? `${recipe.prep_min + recipe.cook_min} ${isAr ? "د" : "min"}`
              : formatPriceRange(macros.cost_low_egp, macros.cost_high_egp, profile.currency, lang)}
          </span>
        </div>
      </div>

      {!cookMode ? (
        <>
          <div className={styles.detailOverviewGrid}>
            <div style={{ borderRadius: 12, overflow: "hidden", aspectRatio: "4 / 3" }}>
              <RecipePhoto
                src={recipe.image_path}
                blobKey={recipe.photo_blob_key}
                store={store}
                alt={isAr ? recipe.name_ar : recipe.name_en}
                className={styles.recipeCardImg}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className={styles.statChips}>
                {recipe.gear.map((g) => (
                  <span key={g} className={styles.slotTag}>
                    {gearLabel(g, lang)}
                  </span>
                ))}
                <span className={styles.statChip}>
                  {isAr ? `تلاجة ${recipe.fridge_days} أيام` : `Fridge ${recipe.fridge_days}d`}
                </span>
              </div>

              <h3 className={styles.aisleName}>
                {isAr ? "المكونات المضبوطة" : "SCALED INGREDIENTS"}
              </h3>
              <div>
                {recipe.ingredients.map((u) => {
                  const ing = ingredientsMap.get(u.ingredient_id);
                  const grams = Math.round(u.grams * servings);
                  return (
                    <div key={u.ingredient_id} className={styles.shopRow}>
                      <span>
                        <strong>
                          {ing ? (isAr ? ing.name_ar : ing.name_en) : u.ingredient_id}
                        </strong>
                        {u.note_ar || u.note_en ? (
                          <span className={styles.mutedText}>
                            {" · "}
                            {isAr ? u.note_ar : u.note_en}
                          </span>
                        ) : null}
                      </span>
                      <span className={`${styles.statChip} ${styles.statChipStrong}`}>
                        {ing ? formatHumanRecipeQuantity(ing, grams, lang) : `${grams}g`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => setCookMode(true)}
            data-testid="start-cook-mode-btn"
          >
            <Flame size={17} />
            <span>{isAr ? "ابدأ الطبخ خطوة بخطوة" : "START HANDS-FREE COOK MODE"}</span>
          </Button>
        </>
      ) : (
        <div
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
          data-testid="cook-mode-stage"
        >
          <div className={styles.noticeBanner}>
            <span>
              {wakeLock.status === "active"
                ? isAr
                  ? "الشاشة هتفضل شغالة طول ما انت بتطبخ ✓"
                  : "Screen Wake Lock active — screen stays awake ✓"
                : isAr
                  ? "وضع الطبخ شغال — اضغط على أي خطوة عشان تعلم عليها"
                  : "Hands-free cook mode active — tap steps as you finish"}
            </span>
            {activeTimer ? (
              <div className={styles.rowWrap}>
                <strong className="numeric" style={{ fontSize: 18 }}>
                  {formatClock(activeTimer.remaining)}
                </strong>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveTimer((t) => (t ? { ...t, running: !t.running } : null))}
                >
                  {activeTimer.running ? <Pause size={14} /> : <Play size={14} />}
                </Button>
                <Button
                  variant="blush"
                  size="sm"
                  onClick={() =>
                    setActiveTimer((t) => (t ? { ...t, remaining: t.total, running: false } : null))
                  }
                >
                  <RotateCcw size={14} />
                </Button>
              </div>
            ) : null}
          </div>

          {recipe.steps.map((step, idx) => {
            const done = doneSteps.has(idx);
            return (
              <div
                key={idx}
                className={`${styles.cookStepCard} ${done ? styles.cookStepDone : ""}`}
              >
                <div className={styles.rowBetween}>
                  <span className={styles.slotTag}>
                    {isAr ? `خطوة ${idx + 1}` : `STEP ${idx + 1}`}
                  </span>
                  <div className={styles.rowWrap}>
                    {step.timer_sec ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setActiveTimer({
                            stepIdx: idx,
                            remaining: step.timer_sec!,
                            total: step.timer_sec!,
                            running: true,
                          })
                        }
                      >
                        <Timer size={14} />
                        <span className="numeric">{formatClock(step.timer_sec)}</span>
                      </Button>
                    ) : null}
                    <Button
                      variant={done ? "black" : "primary"}
                      size="sm"
                      onClick={() => toggleStep(idx)}
                    >
                      <Check size={14} />
                      <span>{done ? (isAr ? "خلصت" : "DONE") : isAr ? "تم" : "MARK DONE"}</span>
                    </Button>
                  </div>
                </div>
                <p className={styles.cookStepTextLarge}>{isAr ? step.text_ar : step.text_en}</p>
              </div>
            );
          })}
        </div>
      )}
    </ModalSheet>
  );
}
