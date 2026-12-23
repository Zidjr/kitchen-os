import { useState } from "react";
import { Layers, Lock, RefreshCw, Shuffle, Unlock } from "lucide-react";
import {
  computeDayMacros,
  computeRecipeMacros,
  formatPriceRange,
  type Ingredient,
  type MealPack,
  type Recipe,
  type UserProfile,
  type WeeklyPlan,
} from "food-core";
import { CURATED_MEAL_PACKS, type KitchenStore } from "storage-local";
import { Button, CategoryTabs, HeroDisplay, RecipePhoto } from "../components/Primitives.js";
import { dayName, formatServings, slotLabel } from "../i18n.js";
import styles from "./views.module.css";

export function PlanView({
  plan,
  profile,
  recipesMap,
  ingredientsMap,
  priceOverrides,
  store,
  onLoadPack,
  onShuffleUnlocked,
  onUnlockAll,
  onToggleLock,
  onOpenSwap,
  onBatchStamp,
  onOpenRecipe,
}: {
  readonly plan: WeeklyPlan;
  readonly profile: UserProfile;
  readonly recipesMap: ReadonlyMap<string, Recipe>;
  readonly ingredientsMap: ReadonlyMap<string, Ingredient>;
  readonly priceOverrides: Readonly<Record<string, number>>;
  readonly store: KitchenStore;
  readonly onLoadPack: (pack: MealPack) => void;
  readonly onShuffleUnlocked: () => void;
  readonly onUnlockAll: () => void;
  readonly onToggleLock: (dayIndex: number, slotId: string) => void;
  readonly onOpenSwap: (dayIndex: number, slotId: string) => void;
  readonly onBatchStamp: (dayIndex: number, slotId: string, countDays: number) => void;
  readonly onOpenRecipe: (recipe: Recipe, servings: number, startCookMode?: boolean) => void;
}) {
  const [activeDay, setActiveDay] = useState(0);
  const lang = profile.language;
  const isAr = lang === "ar";
  const day = plan.days[activeDay] ?? plan.days[0]!;
  const hidePrices = profile.price_mode === "hidden";
  const daySummary = computeDayMacros(
    day,
    recipesMap,
    ingredientsMap,
    priceOverrides,
    profile.price_mode,
  );

  const dayTabs = plan.days.map((d) => ({
    id: String(d.day_index),
    label: dayName(d.day_index, lang),
    count: d.slots.length,
  }));

  return (
    <main className={styles.page} data-testid="plan-view">
      <HeroDisplay
        eyebrow={isAr ? "باقات بدون هدر + تكرار علب الجيم" : "ZERO-WASTE PACKS + BATCH STAMP"}
        title={isAr ? "خطة الأسبوع" : "WEEKLY PLAN"}
        aside={isAr ? "(حضّر مرتين · كل ٧ أيام)" : "(COOK TWICE · EAT 7 DAYS)"}
        leftImage="/recipes/meal_ln_citrus_orange_chicken_bowl.webp"
        rightImage="/recipes/meal_dn_cacciatore_chicken_lentil_bowl.webp"
        actions={
          <>
            <Button variant="primary" onClick={onShuffleUnlocked} data-testid="shuffle-week-btn">
              <Shuffle size={15} aria-hidden="true" />
              <span>{isAr ? "غيّر الوجبات غير المثبتة" : "SHUFFLE UNLOCKED"}</span>
            </Button>
            <Button variant="ghost" onClick={onUnlockAll}>
              <Unlock size={15} aria-hidden="true" />
              <span>{isAr ? "فك تثبيت الكل" : "UNLOCK ALL"}</span>
            </Button>
          </>
        }
      />

      {/* Curated Zero-Waste Meal Packs (Sorted Sidekick pattern + Impossible 38px feature card) */}
      <section>
        <div className={styles.sectionHeader} style={{ marginBottom: 16 }}>
          <div>
            <span className={styles.sectionEyebrow}>
              {isAr ? "◂ باقات جاهزة بمكونات مشتركة ▸" : "◂ CURATED ZERO-WASTE PACKS ▸"}
            </span>
            <h2 className={styles.sectionTitle}>
              {isAr ? "فعّل أسبوع كامل بضغطة واحدة" : "LOAD A COMPLETE WEEK IN ONE TAP"}
            </h2>
          </div>
        </div>

        <div className={styles.packGrid}>
          {CURATED_MEAL_PACKS.map((pack, idx) => {
            const isActive = plan.pack_id === pack.id;
            return (
              <article
                key={pack.id}
                className={`${styles.packCard} ${idx === 0 || isActive ? styles.packCardFeatured : ""}`}
              >
                <img
                  src={pack.hero_image}
                  alt={isAr ? pack.name_ar : pack.name_en}
                  className={styles.packImg}
                />
                <div className={styles.packContent}>
                  <div>
                    <span className={styles.packBadge}>
                      {isActive
                        ? isAr
                          ? "الباقة الحالية ✓"
                          : "ACTIVE PACK ✓"
                        : isAr
                          ? pack.badge_ar
                          : pack.badge_en}
                    </span>
                    <h3 className={styles.packTitle} style={{ marginTop: 8 }}>
                      {isAr ? pack.name_ar : pack.name_en}
                    </h3>
                    <p className={styles.packTagline}>{isAr ? pack.tagline_ar : pack.tagline_en}</p>
                    <ul className={styles.packBullets} style={{ marginTop: 8 }}>
                      {(isAr ? pack.highlights_ar : pack.highlights_en).map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <Button
                    variant={isActive ? "ghost" : "primary"}
                    size="sm"
                    fullWidth
                    showCaret
                    lang={lang}
                    onClick={() => onLoadPack(pack)}
                    data-testid={`load-pack-${pack.id}`}
                  >
                    {isActive
                      ? isAr
                        ? "أعد تحميل الباقة"
                        : "RELOAD PACK"
                      : isAr
                        ? "تفعيل الباقة"
                        : "LOAD PACK"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Day-by-Day Planner with Batch Stamp */}
      <section>
        <div className={styles.sectionHeader} style={{ marginBottom: 16 }}>
          <div>
            <span className={styles.sectionEyebrow}>
              {isAr
                ? "◂ تحكّم في كل يوم وكرّر علب التحضير ▸"
                : "◂ CUSTOMIZE & STAMP BATCH CONTAINERS ▸"}
            </span>
            <h2 className={styles.sectionTitle}>
              {`${dayName(day.day_index, lang)} · ${daySummary.planned.kcal} kcal · ${Math.round(daySummary.planned.protein_g)}g P`}
            </h2>
          </div>
          {!hidePrices ? (
            <span className={`${styles.statChip} ${styles.statChipStrong} numeric`}>
              {formatPriceRange(
                daySummary.planned.cost_low_egp,
                daySummary.planned.cost_high_egp,
                profile.currency,
                lang,
              )}
            </span>
          ) : null}
        </div>

        <CategoryTabs
          items={dayTabs}
          activeId={String(activeDay)}
          onSelect={(id) => setActiveDay(Number(id))}
        />

        <div className={styles.mealList} style={{ marginTop: 20 }}>
          {day.slots.map((slot) => {
            const recipe = recipesMap.get(slot.recipe_id);
            if (!recipe) return null;
            const macros = computeRecipeMacros(
              recipe,
              ingredientsMap,
              slot.servings,
              priceOverrides,
              profile.price_mode,
            );

            return (
              <article key={slot.id} className={styles.mealCard}>
                <div className={styles.mealCardTop}>
                  <div onClick={() => onOpenRecipe(recipe, slot.servings, false)}>
                    <RecipePhoto
                      src={recipe.image_path}
                      blobKey={recipe.photo_blob_key}
                      store={store}
                      alt={isAr ? recipe.name_ar : recipe.name_en}
                      className={styles.mealThumb}
                    />
                  </div>
                  <div className={styles.mealBody}>
                    <div className={styles.mealMetaTop}>
                      <span className={styles.slotTag}>{slotLabel(slot.slot_type, lang)}</span>
                      {slot.batch_group_id ? (
                        <span className={styles.batchTag}>
                          {isAr ? "علبة تحضير مسبق" : "BATCH PREP"}
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      className={styles.mealNameBtn}
                      onClick={() => onOpenRecipe(recipe, slot.servings, false)}
                    >
                      {isAr ? recipe.name_ar : recipe.name_en}
                    </button>

                    <div className={styles.statChips}>
                      <span className={`${styles.statChip} ${styles.statChipStrong} numeric`}>
                        {formatServings(slot.servings, lang)}
                      </span>
                      <span className={`${styles.statChip} numeric`}>
                        {Math.round(macros.protein_g)}g P
                      </span>
                      <span className={`${styles.statChip} numeric`}>{macros.kcal} kcal</span>
                      {!hidePrices ? (
                        <span className={`${styles.statChip} numeric`}>
                          {formatPriceRange(
                            macros.cost_low_egp,
                            macros.cost_high_egp,
                            profile.currency,
                            lang,
                          )}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className={styles.mealFooter}>
                  <Button
                    variant={slot.locked ? "primary" : "ghost"}
                    size="sm"
                    onClick={() => onToggleLock(day.day_index, slot.id)}
                    data-testid={`lock-btn-${slot.slot_type}`}
                  >
                    {slot.locked ? <Lock size={14} /> : <Unlock size={14} />}
                    <span>
                      {slot.locked ? (isAr ? "مثبّتة" : "LOCKED") : isAr ? "تثبيت" : "LOCK"}
                    </span>
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenSwap(day.day_index, slot.id)}
                  >
                    <RefreshCw size={14} />
                    <span>{isAr ? "بدّل" : "SWAP"}</span>
                  </Button>

                  <Button
                    variant="blush"
                    size="sm"
                    onClick={() => onBatchStamp(day.day_index, slot.id, 3)}
                    data-testid={`batch-stamp-${slot.slot_type}`}
                  >
                    <Layers size={14} />
                    <span>{isAr ? "كررها ٣ أيام" : "STAMP 3 DAYS"}</span>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
