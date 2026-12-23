import { Check, ChevronDown, Flame, RefreshCw, Zap } from "lucide-react";
import {
  computeDayMacros,
  computeRecipeMacros,
  formatPriceRange,
  type Ingredient,
  type PlannedMealSlot,
  type Recipe,
  type UserProfile,
  type WeeklyPlan,
} from "food-core";
import type { KitchenStore } from "storage-local";
import { Button, FilterPill, HeroDisplay, RecipePhoto } from "../components/Primitives.js";
import { dayName, formatServings, slotLabel } from "../i18n.js";
import styles from "./views.module.css";

export function TodayView({
  plan,
  selectedDay,
  profile,
  recipesMap,
  ingredientsMap,
  priceOverrides,
  store,
  notice,
  onDismissNotice,
  onSelectDay,
  onToggleEaten,
  onChangeServings,
  onOpenSwap,
  onOpenRecipe,
  onFiveMinRescue,
}: {
  readonly plan: WeeklyPlan;
  readonly selectedDay: number;
  readonly profile: UserProfile;
  readonly recipesMap: ReadonlyMap<string, Recipe>;
  readonly ingredientsMap: ReadonlyMap<string, Ingredient>;
  readonly priceOverrides: Readonly<Record<string, number>>;
  readonly store: KitchenStore;
  readonly notice: string | null;
  readonly onDismissNotice: () => void;
  readonly onSelectDay: (dayIndex: number) => void;
  readonly onToggleEaten: (dayIndex: number, slotId: string) => void;
  readonly onChangeServings: (dayIndex: number, slotId: string, delta: number) => void;
  readonly onOpenSwap: (dayIndex: number, slotId: string) => void;
  readonly onOpenRecipe: (recipe: Recipe, servings: number, startCookMode?: boolean) => void;
  readonly onFiveMinRescue: (dayIndex: number, slotId: string) => void;
}) {
  const lang = profile.language;
  const isAr = lang === "ar";
  const day = plan.days[selectedDay] ?? plan.days[0]!;
  const hidePrices = profile.price_mode === "hidden";
  const summary = computeDayMacros(
    day,
    recipesMap,
    ingredientsMap,
    priceOverrides,
    profile.price_mode,
  );

  const nextUneatenSlot: PlannedMealSlot | undefined =
    day.slots.find((s) => !s.eaten && (s.slot_type === "dinner" || s.slot_type === "lunch")) ??
    day.slots.find((s) => !s.eaten);

  const pct = (val: number, target: number) =>
    Math.min(100, Math.round((val / Math.max(1, target)) * 100));

  const heroLeft = day.slots[0] ? recipesMap.get(day.slots[0].recipe_id)?.image_path : undefined;
  const heroRight = day.slots[day.slots.length - 1]
    ? recipesMap.get(day.slots[day.slots.length - 1]!.recipe_id)?.image_path
    : undefined;

  return (
    <main className={styles.page} data-testid="today-view">
      <HeroDisplay
        eyebrow={
          isAr
            ? `${dayName(day.day_index, lang)} · منيو اليوم`
            : `${dayName(day.day_index, lang)} · Today's Menu`
        }
        title={isAr ? "وجبات النهاردة" : "Today's Meals"}
        aside={`${Math.round(summary.planned.protein_g)}g ${isAr ? "بروتين" : "protein"}`}
        subtitle={
          isAr
            ? "سجّل كل وجبة بضغطة، بدّل بأي طبق تاني، أو افتح خطوات التحضير فوراً."
            : "Check off meals in one tap, swap any dish, or jump straight into step-by-step cook mode."
        }
        leftImage={heroLeft}
        rightImage={heroRight}
        actions={
          nextUneatenSlot ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onFiveMinRescue(day.day_index, nextUneatenSlot.id)}
              data-testid="five-min-rescue-btn"
            >
              <Zap size={15} aria-hidden="true" />
              <span>{isAr ? "مستعجل؟ بدّل لوجبة ٥ دقايق" : "In a rush? 5-Min Swap"}</span>
            </Button>
          ) : null
        }
      />

      {notice ? (
        <div className={styles.noticeBanner} role="status">
          <span>{notice}</span>
          <Button variant="ghost" size="sm" onClick={onDismissNotice}>
            {isAr ? "تم" : "OK"}
          </Button>
        </div>
      ) : null}

      {/* Day Switcher Pills */}
      <div
        className={styles.dayStrip}
        role="tablist"
        aria-label={isAr ? "أيام الأسبوع" : "Weekdays"}
      >
        {plan.days.map((d) => (
          <FilterPill
            key={d.day_index}
            active={d.day_index === selectedDay}
            onClick={() => onSelectDay(d.day_index)}
            data-testid={`day-pill-${d.day_index}`}
          >
            {dayName(d.day_index, lang)}
          </FilterPill>
        ))}
      </div>

      {/* 4-Column Bright Macro Strip */}
      <section
        className={styles.macroStrip}
        aria-label={isAr ? "ملخص الماكروز" : "Daily Macros"}
        data-testid="today-macro-strip"
      >
        <div className={styles.macroBox}>
          <span className={styles.macroLabel}>{isAr ? "السعرات" : "Calories"}</span>
          <div className={styles.macroValueRow}>
            <span className={`${styles.macroValue} numeric`}>{summary.eaten.kcal}</span>
            <span className={`${styles.macroTarget} numeric`}>
              / {summary.planned.kcal} ({profile.calories_target})
            </span>
          </div>
          <div className={styles.macroBarTrack}>
            <div
              className={styles.macroBarFillNeutral}
              style={{ width: `${pct(summary.eaten.kcal, profile.calories_target)}%` }}
            />
          </div>
        </div>

        <div className={styles.macroBox}>
          <span className={styles.macroLabel}>{isAr ? "البروتين" : "Protein"}</span>
          <div className={styles.macroValueRow}>
            <span className={`${styles.macroValue} numeric`}>
              {Math.round(summary.eaten.protein_g)}g
            </span>
            <span className={`${styles.macroTarget} numeric`}>
              / {Math.round(summary.planned.protein_g)}g ({profile.protein_target_g}g)
            </span>
          </div>
          <div className={styles.macroBarTrack}>
            <div
              className={styles.macroBarFill}
              style={{ width: `${pct(summary.eaten.protein_g, profile.protein_target_g)}%` }}
            />
          </div>
        </div>

        <div className={styles.macroBox}>
          <span className={styles.macroLabel}>{isAr ? "الكارب" : "Carbs"}</span>
          <div className={styles.macroValueRow}>
            <span className={`${styles.macroValue} numeric`}>
              {Math.round(summary.eaten.carbs_g)}g
            </span>
            <span className={`${styles.macroTarget} numeric`}>
              / {Math.round(summary.planned.carbs_g)}g
            </span>
          </div>
          <div className={styles.macroBarTrack}>
            <div
              className={styles.macroBarFillAccent}
              style={{ width: `${pct(summary.eaten.carbs_g, profile.carbs_target_g)}%` }}
            />
          </div>
        </div>

        <div className={styles.macroBox}>
          <span className={styles.macroLabel}>
            {hidePrices ? (isAr ? "الدهون" : "Fat") : isAr ? "الدهون · التكلفة" : "Fat · Est."}
          </span>
          <div className={styles.macroValueRow}>
            <span className={`${styles.macroValue} numeric`}>
              {Math.round(summary.planned.fat_g)}g
            </span>
            {!hidePrices ? (
              <span className={`${styles.macroTarget} numeric`}>
                {formatPriceRange(
                  summary.planned.cost_low_egp,
                  summary.planned.cost_high_egp,
                  profile.currency,
                  lang,
                )}
              </span>
            ) : null}
          </div>
          <div className={styles.macroBarTrack}>
            <div
              className={styles.macroBarFillNeutral}
              style={{ width: `${pct(summary.eaten.fat_g, profile.fat_target_g)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Bright Restaurant-Menu Meal Cards */}
      <section className={styles.mealList}>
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
          const totalMin = recipe.prep_min + recipe.cook_min;

          return (
            <article
              key={slot.id}
              data-testid={`today-meal-${slot.slot_type}`}
              className={`${styles.mealCard} ${slot.eaten ? styles.mealCardEaten : ""}`}
            >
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
                  <div className={styles.photoBadgeRow}>
                    <span className={`${styles.photoGlassBadge} numeric`}>
                      {totalMin} {isAr ? "د" : "min"}
                    </span>
                  </div>
                </div>

                <div className={styles.mealBody}>
                  <div className={styles.mealMetaTop}>
                    <span className={styles.slotTag}>{slotLabel(slot.slot_type, lang)}</span>
                    <span className={`${styles.statChip} numeric`}>
                      {formatServings(slot.servings, lang)}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={styles.mealNameBtn}
                    onClick={() => onOpenRecipe(recipe, slot.servings, false)}
                    data-testid={`today-meal-open-${slot.slot_type}`}
                  >
                    {isAr ? recipe.name_ar : recipe.name_en}
                  </button>

                  <div className={styles.statChips}>
                    <span className={`${styles.statChip} ${styles.statChipStrong} numeric`}>
                      {Math.round(macros.protein_g)}g {isAr ? "بروتين" : "Protein"}
                    </span>
                    <span className={`${styles.macroInline} numeric`}>{macros.kcal} kcal</span>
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

              <details className={styles.mobileDisclosure}>
                <summary className={styles.mobileDisclosureSummary}>
                  <span>
                    {isAr
                      ? `تعديل الحصة والماكروز · ${Math.round(macros.carbs_g)}C · ${Math.round(macros.fat_g)}F`
                      : `Portion & details · ${Math.round(macros.carbs_g)}C · ${Math.round(macros.fat_g)}F`}
                  </span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className={styles.mobileDisclosureBody}>
                  <div
                    className={styles.servingStepper}
                    aria-label={isAr ? "تعديل الحصة" : "Adjust servings"}
                  >
                    <button
                      type="button"
                      className={styles.stepMiniBtn}
                      onClick={() => onChangeServings(day.day_index, slot.id, -0.25)}
                      aria-label={isAr ? "تقليل الحصة" : "Decrease serving"}
                    >
                      −
                    </button>
                    <span
                      className="numeric"
                      style={{ fontSize: 13, fontWeight: 700, paddingInline: 6 }}
                    >
                      {formatServings(slot.servings, lang)}
                    </span>
                    <button
                      type="button"
                      className={styles.stepMiniBtn}
                      onClick={() => onChangeServings(day.day_index, slot.id, 0.25)}
                      aria-label={isAr ? "زيادة الحصة" : "Increase serving"}
                    >
                      +
                    </button>
                  </div>
                  <span className={styles.mutedText}>
                    {isAr
                      ? `صلاحية التلاجة: ${recipe.fridge_days} أيام`
                      : `Fridge life: ${recipe.fridge_days}d`}
                  </span>
                </div>
              </details>

              <div className={styles.mealFooter}>
                <Button
                  variant={slot.eaten ? "success" : "primary"}
                  size="sm"
                  onClick={() => onToggleEaten(day.day_index, slot.id)}
                  data-testid={`ate-btn-${slot.slot_type}`}
                >
                  <Check size={15} aria-hidden="true" />
                  <span>
                    {slot.eaten ? (isAr ? "تم الأكل" : "Eaten") : isAr ? "أكلتها" : "Ate It"}
                  </span>
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenSwap(day.day_index, slot.id)}
                  data-testid={`swap-btn-${slot.slot_type}`}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  <span>{isAr ? "بدّل" : "Swap"}</span>
                </Button>

                <Button
                  variant="blush"
                  size="sm"
                  onClick={() => onOpenRecipe(recipe, slot.servings, true)}
                >
                  <Flame size={14} aria-hidden="true" />
                  <span>{isAr ? "الطريقة" : "Cook"}</span>
                </Button>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
