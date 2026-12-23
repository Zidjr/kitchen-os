import { useState } from "react";
import { ChevronDown, Layers, Lock, RefreshCw, Shuffle, Unlock } from "lucide-react";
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
import {
  Button,
  CategoryTabs,
  HeroDisplay,
  RecipePhoto,
  resolveAssetUrl,
} from "../components/Primitives.js";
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
        eyebrow={isAr ? "باقات جاهزة + تحضير مسبق بالعلب" : "Curated Boxes · Smart Batch Prep"}
        title={isAr ? "خطة الأسبوع" : "Weekly Plan"}
        aside={isAr ? "حضّر مرتين · كل ٧ أيام" : "Cook twice · Eat 7 days"}
        subtitle={
          isAr
            ? "اختار باقة أسبوعية كاملة أو عدّل كل يوم وكرّر وجباتك المفضلة على ٣ أيام."
            : "Load a complete zero-waste meal box or customize every day and repeat dishes across 3 days."
        }
        leftImage="/recipes/meal_ln_citrus_orange_chicken_bowl.webp"
        rightImage="/recipes/meal_dn_cacciatore_chicken_lentil_bowl.webp"
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              onClick={onShuffleUnlocked}
              data-testid="shuffle-week-btn"
            >
              <Shuffle size={15} aria-hidden="true" />
              <span>{isAr ? "غيّر الوجبات غير المثبتة" : "Shuffle Unlocked"}</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={onUnlockAll}>
              <Unlock size={15} aria-hidden="true" />
              <span>{isAr ? "فك تثبيت الكل" : "Unlock All"}</span>
            </Button>
          </>
        }
      />

      {/* Curated Zero-Waste Weekly Meal Boxes */}
      <section>
        <div className={styles.sectionHeader} style={{ marginBottom: 14 }}>
          <div>
            <span className={styles.sectionEyebrow}>
              {isAr ? "باقات أسبوعية بمكونات مشتركة" : "Curated Weekly Meal Boxes"}
            </span>
            <h2 className={styles.sectionTitle}>
              {isAr ? "فعّل أسبوع كامل بضغطة واحدة" : "Activate a Full Week in One Tap"}
            </h2>
          </div>
        </div>

        <div className={styles.packGrid}>
          {CURATED_MEAL_PACKS.map((pack, idx) => {
            const isActive = plan.pack_id === pack.id;
            return (
              <article
                key={pack.id}
                className={`${styles.packCard} ${isActive ? styles.packCardFeatured : ""}`}
              >
                <img
                  src={resolveAssetUrl(pack.hero_image)}
                  alt={isAr ? pack.name_ar : pack.name_en}
                  fetchPriority={idx < 2 ? "high" : undefined}
                  decoding="sync"
                  className={styles.packImg}
                />
                <div className={styles.packContent}>
                  <div>
                    <span
                      className={`${styles.packBadge} ${isActive ? styles.packBadgeActive : ""}`}
                    >
                      {isActive
                        ? isAr
                          ? "الباقة الحالية ✓"
                          : "Active Menu ✓"
                        : isAr
                          ? pack.badge_ar
                          : pack.badge_en}
                    </span>
                    <h3 className={styles.packTitle} style={{ marginTop: 8 }}>
                      {isAr ? pack.name_ar : pack.name_en}
                    </h3>
                    <p className={styles.packTagline}>{isAr ? pack.tagline_ar : pack.tagline_en}</p>
                    <details className={styles.mobileDisclosure} style={{ marginTop: 8 }}>
                      <summary className={styles.mobileDisclosureSummary}>
                        <span>{isAr ? "مميزات الباقة" : "Box highlights"}</span>
                        <ChevronDown size={15} aria-hidden="true" />
                      </summary>
                      <ul className={styles.packBullets} style={{ paddingBottom: 8 }}>
                        {(isAr ? pack.highlights_ar : pack.highlights_en).map((h) => (
                          <li key={h}>{h}</li>
                        ))}
                      </ul>
                    </details>
                  </div>
                  <Button
                    variant={isActive ? "ghost" : "primary"}
                    size="lg"
                    fullWidth
                    showCaret
                    lang={lang}
                    onClick={() => onLoadPack(pack)}
                    data-testid={`load-pack-${pack.id}`}
                  >
                    {isActive
                      ? isAr
                        ? "أعد تحميل الباقة"
                        : "Reload Box"
                      : isAr
                        ? "تفعيل الباقة"
                        : "Load Box"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Day-by-Day Planner with Batch Stamp */}
      <section>
        <div className={styles.sectionHeader} style={{ marginBottom: 14 }}>
          <div>
            <span className={styles.sectionEyebrow}>
              {isAr ? "تخصيص الأيام وتكرار علب التحضير" : "Customize Days & Repeat Containers"}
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

        <div className={styles.mealList} style={{ marginTop: 16 }}>
          {day.slots.map((slot, idx) => {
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
                  <div
                    className={styles.mealThumbWrap}
                    onClick={() => onOpenRecipe(recipe, slot.servings, false)}
                  >
                    <RecipePhoto
                      src={recipe.image_path}
                      blobKey={recipe.photo_blob_key}
                      store={store}
                      priority={idx < 2}
                      alt={isAr ? recipe.name_ar : recipe.name_en}
                      className={styles.mealThumb}
                    />
                  </div>
                  <div className={styles.mealBody}>
                    <div className={styles.mealMetaTop}>
                      <span className={styles.slotTag}>{slotLabel(slot.slot_type, lang)}</span>
                      {slot.batch_group_id ? (
                        <span className={styles.batchTag}>
                          {isAr ? "علبة تحضير مسبق" : "Batch Prep"}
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
                        {Math.round(macros.protein_g)}g P
                      </span>
                      <span className={`${styles.macroInline} numeric`}>
                        {formatServings(slot.servings, lang)} · {macros.kcal} kcal
                      </span>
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
                    variant={slot.locked ? "success" : "ghost"}
                    size="sm"
                    onClick={() => onToggleLock(day.day_index, slot.id)}
                    data-testid={`lock-btn-${slot.slot_type}`}
                  >
                    {slot.locked ? <Lock size={14} /> : <Unlock size={14} />}
                    <span>
                      {slot.locked ? (isAr ? "مثبّتة" : "Locked") : isAr ? "تثبيت" : "Lock"}
                    </span>
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenSwap(day.day_index, slot.id)}
                  >
                    <RefreshCw size={14} />
                    <span>{isAr ? "بدّل" : "Swap"}</span>
                  </Button>

                  <Button
                    variant="blush"
                    size="sm"
                    onClick={() => onBatchStamp(day.day_index, slot.id, 3)}
                    data-testid={`batch-stamp-${slot.slot_type}`}
                  >
                    <Layers size={14} />
                    <span>{isAr ? "كررها ٣ أيام" : "Stamp 3 Days"}</span>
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
