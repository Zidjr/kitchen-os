import { useMemo, useState } from "react";
import { DEFAULT_EQUIPMENT_CATALOG } from "storage-local";
import { Button, Icon, ProgressBar } from "../../components/index.js";
import { resolveGearGlyphName } from "../../components/GearTile.js";
import { NumericStat } from "../../design/NumericStat.js";
import { PAN_GEOMETRY_OPTIONS, type PanGeometry } from "../../state/panSpecs.js";
import {
  BUDGET_SANDBOX_ITEMS,
  evaluateBudgetCrossOffSandbox,
  evaluateGearSandbox,
  evaluateProteinTreatSandbox,
  PROTEIN_SANDBOX_MEALS,
  SANDBOX_FEATURED_GEAR_IDS,
  SANDBOX_STARTER_GEAR_IDS,
} from "../../state/guideBrochureModel.js";
import type { GuideLocale } from "../../state/guideBrochureContent.js";
import styles from "./GuideSandboxes.module.css";

export interface SandboxCommonProps {
  readonly locale: GuideLocale;
  readonly compact?: boolean;
}

/**
 * Isolated Sandbox 1: Kitchen Gear & Pan Geometry Filter.
 * Uses pure food-core playability evaluation in local React state — NEVER writes to IndexedDB.
 */
export function GearFilterSandbox({ locale, compact = false }: SandboxCommonProps) {
  const isAr = locale === "ar";
  const [equippedIds, setEquippedIds] = useState<readonly string[]>(SANDBOX_STARTER_GEAR_IDS);
  const [panGeometry, setPanGeometry] = useState<PanGeometry>("deep_lid");

  const featuredGear = useMemo(
    () =>
      DEFAULT_EQUIPMENT_CATALOG.filter((item) => SANDBOX_FEATURED_GEAR_IDS.includes(item.id)),
    [],
  );

  const evaluation = useMemo(
    () => evaluateGearSandbox(equippedIds, panGeometry),
    [equippedIds, panGeometry],
  );

  const toggleGear = (id: string) => {
    setEquippedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const visibleDishes = compact ? evaluation.sampleDishes.slice(0, 3) : evaluation.sampleDishes;

  return (
    <div
      className={compact ? `${styles.sandboxShell} ${styles.sandboxShellCompact}` : styles.sandboxShell}
      data-testid={compact ? "brochure-sandbox-gear" : "guide-sandbox-gear"}
    >
      <div className={styles.sandboxHeader}>
        <span className={styles.sandboxBadge}>
          <Icon name="granite_pan" size="sm" rtl="never" />
          <span>{isAr ? "تجربة تفاعلية آمنة" : "Safe Sandbox"}</span>
        </span>
        <span className={styles.sandboxHint} dir="auto">
          {isAr
            ? `${evaluation.playableCount + evaluation.workaroundCount} وجبة جاهزة لمطبخك`
            : `${evaluation.playableCount + evaluation.workaroundCount} playable recipes matched`}
        </span>
      </div>

      <div className={styles.gearChipRow}>
        {featuredGear.map((item) => {
          const active = equippedIds.includes(item.id);
          const glyph = resolveGearGlyphName(item.id, item.category);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              data-testid={`sandbox-gear-toggle-${item.id}`}
              className={active ? `${styles.gearChip} ${styles.gearChipActive}` : styles.gearChip}
              onClick={() => toggleGear(item.id)}
            >
              <Icon name={glyph} size="sm" rtl="never" filled={active} />
              <span>{isAr ? (item.name_ar ?? item.name) : item.name}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.panRow}>
        <span className={styles.panLabel}>{isAr ? "نوع الطاسة:" : "Pan type:"}</span>
        {PAN_GEOMETRY_OPTIONS.map((opt) => {
          const active = panGeometry === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              data-testid={`sandbox-pan-${opt.value}`}
              className={
                active ? `${styles.panToggleBtn} ${styles.panToggleBtnActive}` : styles.panToggleBtn
              }
              onClick={() => setPanGeometry(opt.value)}
            >
              {isAr ? opt.labelAr : opt.labelEn}
            </button>
          );
        })}
      </div>

      <div className={styles.dishResultList}>
        {visibleDishes.map((dish) => {
          const isLocked = dish.status === "LOCKED";
          const isWorkaround = dish.status === "WORKAROUND_UNLOCKED";
          return (
            <div
              key={dish.id}
              data-testid={`sandbox-dish-${dish.id}`}
              data-status={dish.status}
              className={
                isLocked
                  ? `${styles.dishResultRow} ${styles.dishResultRowLocked}`
                  : styles.dishResultRow
              }
            >
              <div className={styles.dishResultMain}>
                <span className={styles.dishResultTitle} dir="auto">
                  {isAr ? dish.titleAr : dish.titleEn}
                </span>
                <span className={styles.dishResultMeta}>
                  <bdi dir="ltr">
                    {dish.proteinG}g · {dish.prepMin} min · {dish.costEgp} EGP
                  </bdi>
                </span>
              </div>
              <span
                className={`${styles.statusTag} ${
                  isLocked
                    ? styles.statusLocked
                    : isWorkaround
                      ? styles.statusWorkaround
                      : styles.statusUnlocked
                }`}
              >
                {isLocked
                  ? isAr
                    ? "مقفولة"
                    : "Locked"
                  : isWorkaround
                    ? isAr
                      ? "بديل الطاسة"
                      : "Pan Workaround"
                    : isAr
                      ? "جاهزة"
                      : "Playable"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Isolated Sandbox 2: Pre-Shop Grocery Cross-Off & EGP Budget Drop.
 */
export function BudgetCrossOffSandbox({ locale, compact = false }: SandboxCommonProps) {
  const isAr = locale === "ar";
  const [crossedIds, setCrossedIds] = useState<readonly string[]>(["ing_foul_dry"]);

  const items = compact ? BUDGET_SANDBOX_ITEMS.slice(0, 4) : BUDGET_SANDBOX_ITEMS;
  const summary = useMemo(() => evaluateBudgetCrossOffSandbox(crossedIds), [crossedIds]);

  const toggleCross = (id: string) => {
    setCrossedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div
      className={compact ? `${styles.sandboxShell} ${styles.sandboxShellCompact}` : styles.sandboxShell}
      data-testid={compact ? "brochure-sandbox-budget" : "guide-sandbox-budget"}
    >
      <div className={styles.summaryStrip}>
        <span className={styles.summaryStat}>
          {isAr ? "فاتورة السوبر ماركت:" : "Checkout Spend:"}{" "}
          <bdi dir="ltr">
            <NumericStat value={summary.checkoutEgp} unit={isAr ? "ج.م" : "EGP"} kind="price" />
          </bdi>
        </span>
        <span className={styles.summarySub}>
          {isAr ? "وفّرت من البيت:" : "Saved at home:"}{" "}
          <bdi dir="ltr">
            <NumericStat value={summary.savedEgp} unit={isAr ? "ج.م" : "EGP"} kind="price" />
          </bdi>
        </span>
      </div>

      <div className={styles.shopList}>
        {items.map((item) => {
          const crossed = crossedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={crossed}
              data-testid={`sandbox-shop-${item.id}`}
              className={
                crossed ? `${styles.shopRowBtn} ${styles.shopRowCrossed}` : styles.shopRowBtn
              }
              onClick={() => toggleCross(item.id)}
            >
              <span className={styles.shopRowLeft}>
                <span
                  className={
                    crossed
                      ? `${styles.checkSquare} ${styles.checkSquareChecked}`
                      : styles.checkSquare
                  }
                  aria-hidden="true"
                >
                  {crossed ? <Icon name="check" size="sm" rtl="never" /> : null}
                </span>
                <span className={styles.shopName} dir="auto">
                  {isAr ? item.nameAr : item.nameEn}
                </span>
              </span>
              <span className={styles.shopPack}>
                <bdi dir="ltr">
                  {item.costEgp} {isAr ? "ج.م" : "EGP"}
                </bdi>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Isolated Sandbox 3: Daily Protein Trough + 80% Sweet Treat Unlock + Low-Energy 5-Min Rescue.
 */
export function ProteinSweetTreatSandbox({ locale, compact = false }: SandboxCommonProps) {
  const isAr = locale === "ar";
  const [checkedIds, setCheckedIds] = useState<readonly string[]>(
    compact ? ["lunch", "dinner"] : ["lunch"],
  );
  const [lowEnergy, setLowEnergy] = useState(false);

  const vm = useMemo(
    () => evaluateProteinTreatSandbox(checkedIds, lowEnergy, 120),
    [checkedIds, lowEnergy],
  );

  const toggleMeal = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div
      className={compact ? `${styles.sandboxShell} ${styles.sandboxShellCompact}` : styles.sandboxShell}
      data-testid={compact ? "brochure-sandbox-treat" : "guide-sandbox-protein"}
    >
      <ProgressBar
        label={isAr ? "هدف البروتين اليومي" : "Daily Protein Goal"}
        value={vm.currentProteinG}
        max={vm.targetG}
        valueText={`${vm.currentProteinG} / ${vm.targetG} ${isAr ? "جم" : "g"} (${vm.pct}%)`}
        tone={vm.treatUnlocked ? "dessert" : "sage"}
        thresholdPct={80}
      />

      <div className={styles.mealRowGrid}>
        {PROTEIN_SANDBOX_MEALS.map((meal) => {
          const isDinner = meal.id === "dinner";
          const done = checkedIds.includes(meal.id);
          const title = isDinner
            ? isAr
              ? vm.activeDinnerTitleAr
              : vm.activeDinnerTitleEn
            : isAr
              ? meal.titleAr
              : meal.titleEn;
          const prepMin = isDinner ? vm.activeDinnerMin : meal.prepMin;
          const proteinG = isDinner && lowEnergy ? 44 : meal.proteinG;

          return (
            <button
              key={meal.id}
              type="button"
              aria-pressed={done}
              data-testid={`sandbox-meal-${meal.id}`}
              className={done ? `${styles.mealCheckBtn} ${styles.mealCheckBtnDone}` : styles.mealCheckBtn}
              onClick={() => toggleMeal(meal.id)}
            >
              <span className={styles.mealSlotTag}>
                {done ? (isAr ? "✓ أكلت " : "✓ Ate ") : ""}
                {isAr ? meal.slotAr : meal.slotEn}
              </span>
              <span className={styles.mealTitleText} dir="auto">
                {title}
              </span>
              <span className={styles.mealMetaLine}>
                <bdi dir="ltr">
                  {proteinG}g · {prepMin} min
                </bdi>
              </span>
            </button>
          );
        })}
      </div>

      {!compact ? (
        <div className={styles.escapeRow}>
          <Button
            type="button"
            variant={lowEnergy ? "primary" : "escape"}
            size="md"
            data-testid="sandbox-low-energy-toggle"
            onClick={() => setLowEnergy((prev) => !prev)}
          >
            <Icon name="battery-low" size="sm" rtl="never" />
            <span>
              {lowEnergy
                ? isAr
                  ? "وجبة 5 دقايق مفعّلة (اضغط للإلغاء)"
                  : "5-Min Rescue Active (Reset)"
                : isAr
                  ? "جرّب «تعبان النهاردة؟»"
                  : "Try Low Energy? 5-Min Swap"}
            </span>
          </Button>
          <span className={styles.sandboxHint} dir="auto">
            {lowEnergy
              ? isAr
                ? "تم تبديل العشا لـ 4 دقايق بدون تقطيع وتأجيل التحضير +24 ساعة."
                : "Dinner swapped to 4-min no-chop plate; prep pushed +24h."
              : isAr
                ? "اضغط على الغدا والعشا للوصول لـ 80% وفتح الحلو."
                : "Tap Lunch & Dinner to cross 80% and unlock dessert."}
          </span>
        </div>
      ) : null}

      <div
        className={
          vm.treatUnlocked
            ? `${styles.treatRewardBox} ${styles.treatRewardUnlocked}`
            : styles.treatRewardBox
        }
        data-testid="sandbox-treat-card"
        data-unlocked={vm.treatUnlocked ? "true" : "false"}
      >
        <img
          src="/recipes/meal_quraish_espresso_tiramisu.webp"
          alt={
            isAr
              ? "تيراميسو القهوة بالجبنة القريش بدون فرن"
              : "No-Bake Quraish Espresso Protein Tiramisu"
          }
          className={
            vm.treatUnlocked ? styles.treatThumb : `${styles.treatThumb} ${styles.treatThumbLocked}`
          }
        />
        <div className={styles.treatBody}>
          <span className={styles.treatTitle} dir="auto">
            {isAr
              ? "تيراميسو القهوة بالجبنة القريش بدون فرن"
              : "No-Bake Quraish Espresso Tiramisu"}
          </span>
          <span className={styles.mealMetaLine}>
            <bdi dir="ltr">31g protein · 4 min · 29 EGP</bdi>
          </span>
          <span
            className={
              vm.treatUnlocked
                ? styles.treatStatus
                : `${styles.treatStatus} ${styles.treatStatusLocked}`
            }
            dir="auto"
          >
            {vm.treatUnlocked
              ? isAr
                ? "مفتوح الآن! محسوب جوّه هدفك اليومي."
                : "Unlocked at 80%+! Planned inside your daily macros."
              : isAr
                ? "سجّل الوجبتين للوصول لـ 80% وفتح مكافأة الحلو."
                : "Check off both meals to cross 80% and unlock."}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Isolated Sandbox 4 (Brochure Page 3): Two-Wave Neutral Base + Daily Sauce Rotation.
 */
export function WavePrepVarietySandbox({ locale }: { readonly locale: GuideLocale }) {
  const isAr = locale === "ar";
  const [sauce, setSauce] = useState<"yogurt" | "tahini" | "rescue">("yogurt");

  const activeDish =
    sauce === "yogurt"
      ? {
          img: "/recipes/meal_baneh_yogurt_garlic_skillet.webp",
          titleEn: "Seared Chicken + Garlic Cumin Yogurt & Rice Cakes",
          titleAr: "صدور فراخ مشوية بصوص الزبادي والثوم ورايس كيك",
          meta: "46g · 6 min · 42 EGP",
        }
      : sauce === "tahini"
        ? {
            img: "/recipes/meal_baneh_adas_warm_bowl.webp",
            titleEn: "Seared Chicken + Warm Yellow Lentils & Quraish Tahini",
            titleAr: "صدور فراخ مشوية مع عدس أصفر وصوص القريش بالطحينة",
            meta: "51g · 6 min · 44 EGP",
          }
        : {
            img: "/recipes/meal_tuna_quraish_crunch_lunch.webp",
            titleEn: "5-Min Rescue: Shredded Tuna & Whipped Quraish Crunch",
            titleAr: "إنقاذ 5 دقايق: تونة مفتتة بالجبنة القريش ورايس كيك",
            meta: "38g · 4 min · 36 EGP",
          };

  return (
    <div className={styles.waveCard} data-testid="brochure-sandbox-waves">
      <div className={styles.sauceRow}>
        <button
          type="button"
          aria-pressed={sauce === "yogurt"}
          className={
            sauce === "yogurt" ? `${styles.sauceChip} ${styles.sauceChipActive}` : styles.sauceChip
          }
          onClick={() => setSauce("yogurt")}
        >
          {isAr ? "اليوم 1 · زبادي وثوم" : "Day 1 · Garlic Yogurt"}
        </button>
        <button
          type="button"
          aria-pressed={sauce === "tahini"}
          className={
            sauce === "tahini" ? `${styles.sauceChip} ${styles.sauceChipActive}` : styles.sauceChip
          }
          onClick={() => setSauce("tahini")}
        >
          {isAr ? "اليوم 2 · قريش وطحينة" : "Day 2 · Quraish Tahini"}
        </button>
        <button
          type="button"
          aria-pressed={sauce === "rescue"}
          className={
            sauce === "rescue" ? `${styles.sauceChip} ${styles.sauceChipActive}` : styles.sauceChip
          }
          onClick={() => setSauce("rescue")}
        >
          {isAr ? "تعبان؟ 5 دقايق" : "Low Energy · 4 min"}
        </button>
      </div>

      <div className={styles.wavePreviewRow}>
        <img
          src={activeDish.img}
          alt={isAr ? activeDish.titleAr : activeDish.titleEn}
          className={styles.treatThumb}
        />
        <div className={styles.treatBody}>
          <span className={styles.treatTitle} dir="auto">
            {isAr ? activeDish.titleAr : activeDish.titleEn}
          </span>
          <span className={styles.mealMetaLine}>
            <bdi dir="ltr">{activeDish.meta}</bdi>
          </span>
        </div>
      </div>
    </div>
  );
}
