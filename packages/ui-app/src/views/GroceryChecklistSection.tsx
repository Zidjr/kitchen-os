import { useState, type FormEvent } from "react";
import type { CurrencyCode, Ingredient, ShoppingAisle } from "food-core";
import { Button, Card, MetricPill, ProgressBar } from "../components/index.js";
import {
  validateLocalEgpPrice,
  type AisleChecklistGroup,
  type WeeklyTelemetrySummary,
} from "../state/weeklyPlannerModel.js";
import styles from "./WeeklyPlannerView.module.css";

export interface GroceryChecklistSectionProps {
  readonly aisleGroups: readonly AisleChecklistGroup[];
  readonly totalShoppingItems: number;
  readonly checkedShoppingItemsCount: number;
  readonly telemetry: WeeklyTelemetrySummary;
  readonly priceOverridesEgp: Readonly<Record<string, number>>;
  readonly ingredientsById: ReadonlyMap<string, Ingredient>;
  readonly locale: "en" | "ar";
  readonly priceSyncNonces?: Readonly<Record<string, number>>;
  readonly busy?: boolean;
  readonly onToggleChecked: (ingredientId: string, nextChecked: boolean) => void;
  readonly onApplyPriceOverride: (ingredientId: string, pricePerKgEgp: number | null) => void;
}

function localizeAisle(aisle: ShoppingAisle, locale: "en" | "ar"): string {
  if (locale === "ar") {
    switch (aisle) {
      case "PRODUCE":
        return "الخضروات والفاكهة";
      case "DAIRY_AND_EGGS":
        return "الألبان والبيض";
      case "MEAT_POULTRY_FISH":
        return "اللحوم والدواجن والأسماك";
      case "PANTRY_DRY_GOODS":
        return "البقوليات والمخزن الجاف";
      case "SPICES_AND_OILS":
        return "التوابل والزيوت";
    }
  }
  switch (aisle) {
    case "PRODUCE":
      return "Produce";
    case "DAIRY_AND_EGGS":
      return "Dairy & Eggs";
    case "MEAT_POULTRY_FISH":
      return "Meat, Poultry & Fish";
    case "PANTRY_DRY_GOODS":
      return "Pantry & Dry Goods";
    case "SPICES_AND_OILS":
      return "Spices & Oils";
  }
}

function formatCurrencyUnit(currency: CurrencyCode, locale: "en" | "ar"): string {
  if (locale === "ar" && currency === "EGP") {
    return "ج.م";
  }
  return currency;
}

interface IngredientChecklistRowProps {
  readonly item: AisleChecklistGroup["items"][number];
  readonly basePricePerKg: number;
  readonly overridePriceEgp: number | undefined;
  readonly locale: "en" | "ar";
  readonly priceSyncNonce: number;
  readonly busy: boolean;
  readonly onToggleChecked: (ingredientId: string, nextChecked: boolean) => void;
  readonly onApplyPriceOverride: (ingredientId: string, pricePerKgEgp: number | null) => void;
}

function IngredientChecklistRow({
  item,
  basePricePerKg,
  overridePriceEgp,
  locale,
  priceSyncNonce,
  busy,
  onToggleChecked,
  onApplyPriceOverride,
}: IngredientChecklistRowProps) {
  const effectivePricePerKg = overridePriceEgp ?? basePricePerKg;
  const syncKey = `${effectivePricePerKg}:${priceSyncNonce}`;
  const [draftState, setDraftState] = useState<{
    readonly syncedKey: string;
    readonly raw: string;
  }>(() => ({
    syncedKey: syncKey,
    raw: String(effectivePricePerKg),
  }));
  const [validationState, setValidationState] = useState<{
    readonly syncedKey: string;
    readonly message: string | null;
  }>({
    syncedKey: syncKey,
    message: null,
  });

  const draftPrice =
    draftState.syncedKey === syncKey ? draftState.raw : String(effectivePricePerKg);
  const validationError = validationState.syncedKey === syncKey ? validationState.message : null;

  const isAr = locale === "ar";
  const displayName = isAr && item.name_ar ? item.name_ar : item.name;
  const currencyUnit = formatCurrencyUnit(item.currency, locale);

  const handlePriceSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const res = validateLocalEgpPrice(draftPrice);
    if (!res.ok) {
      setValidationState({
        syncedKey: syncKey,
        message: isAr
          ? "أدخل سعراً صحيحاً لا يقل عن ٠ ج.م/كجم"
          : "Enter a valid non-negative price (EGP/kg).",
      });
      return;
    }
    setValidationState({ syncedKey: syncKey, message: null });
    setDraftState({ syncedKey: syncKey, raw: draftPrice });
    onApplyPriceOverride(item.ingredient_id, res.value);
  };

  return (
    <div
      className={`${styles.checklistRow} ${item.already_have ? styles.checklistRowChecked : ""}`}
      data-testid={`grocery-item-${item.ingredient_id}`}
    >
      <label className={styles.checkboxTarget}>
        <input
          type="checkbox"
          className={styles.checkboxControl}
          data-testid={`cross-off-${item.ingredient_id}`}
          checked={item.already_have}
          disabled={busy}
          aria-label={
            isAr ? `متوفر بالمنزل: ${displayName}` : `Already have at home: ${displayName}`
          }
          onChange={(event) => onToggleChecked(item.ingredient_id, event.target.checked)}
        />
        <span className={styles.checklistItemBody}>
          <span
            className={`${styles.checklistName} ${item.already_have ? styles.struckText : ""}`}
            dir="auto"
          >
            {displayName}
          </span>
          <span className={styles.checklistMeta} dir="auto">
            {isAr
              ? `${Math.round(item.adjusted_grams)} جم · ${item.packs_to_buy} عبوة (${item.std_pack_g} جم) · ${item.meal_use_count} وجبات`
              : `${Math.round(item.adjusted_grams)}g total · ${item.packs_to_buy} pack(s) × ${item.std_pack_g}g · ${item.meal_use_count} meal uses`}
          </span>
        </span>
      </label>

      <div className={styles.checklistControls}>
        <span
          className={styles.spendTag}
          dir="auto"
          data-testid={`grocery-spend-${item.ingredient_id}`}
        >
          <span className={styles.numericValue} dir="ltr">
            {item.estimated_spend.toFixed(1)}
          </span>{" "}
          {currencyUnit}
        </span>

        <form
          className={styles.priceForm}
          noValidate
          data-testid={`price-form-${item.ingredient_id}`}
          onSubmit={handlePriceSubmit}
        >
          <label className={styles.priceInputLabel}>
            <span className={styles.srOnly}>
              {isAr
                ? `سعر الكيلو بالجنيه: ${displayName}`
                : `Local price per kg (EGP): ${displayName}`}
            </span>
            <input
              type="number"
              step="0.5"
              min="0"
              className={`${styles.priceInput} ${styles.numericValue}`}
              dir="ltr"
              value={draftPrice}
              disabled={busy}
              data-testid={`price-input-${item.ingredient_id}`}
              onChange={(event) => {
                setDraftState({ syncedKey: syncKey, raw: event.target.value });
                if (validationError) {
                  setValidationState({ syncedKey: syncKey, message: null });
                }
              }}
            />
          </label>
          <span className={styles.priceSuffix} dir="auto">
            {isAr ? "ج.م/كجم" : "EGP/kg"}
          </span>
          <Button
            type="submit"
            variant="secondary"
            size="md"
            disabled={busy}
            data-testid={`price-apply-${item.ingredient_id}`}
          >
            {isAr ? "تطبيق" : "Apply"}
          </Button>
          {overridePriceEgp !== undefined ? (
            <Button
              type="button"
              variant="quiet"
              size="md"
              disabled={busy}
              data-testid={`price-reset-${item.ingredient_id}`}
              onClick={() => {
                setValidationState({ syncedKey: syncKey, message: null });
                onApplyPriceOverride(item.ingredient_id, null);
              }}
            >
              {isAr ? "افتراضي" : "Reset"}
            </Button>
          ) : null}
        </form>

        {validationError ? (
          <p
            className={styles.inlineValidationError}
            role="alert"
            dir="auto"
            data-testid={`price-error-${item.ingredient_id}`}
          >
            {validationError}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Renders the AISLE_ORDER-grouped offline grocery list with Pre-Shop Cross-Off and EGP price inputs.
 */
export function GroceryChecklistSection({
  aisleGroups,
  totalShoppingItems,
  checkedShoppingItemsCount,
  telemetry,
  priceOverridesEgp,
  ingredientsById,
  locale,
  priceSyncNonces = {},
  busy = false,
  onToggleChecked,
  onApplyPriceOverride,
}: GroceryChecklistSectionProps) {
  const isAr = locale === "ar";
  const currencyUnit = formatCurrencyUnit(telemetry.currency, locale);
  const absBudgetDelta = Math.abs(Math.round(telemetry.budgetDelta));

  return (
    <section className={styles.checklistSection} data-testid="grocery-checklist-section">
      <Card
        surface="elevated"
        padding="lg"
        title={isAr ? "قائمة المشتريات الذكية" : "Pre-Shop Cross-Off Grocery Checklist"}
        subtitle={
          isAr
            ? "علّم على المتوفر بالمنزل لخصمه من الفاتورة أو حدّث سعر الكيلو المحلي دون تغيير البروتين اليومي"
            : "Cross off staples you already own or update local EGP/kg prices without altering daily macros"
        }
        headerAction={
          <MetricPill
            data-testid="grocery-overlap-pill"
            label={isAr ? "تداخل المكونات" : "Perishable overlap"}
            value={
              telemetry.allPerishablesOverlapOk
                ? "100%"
                : String(telemetry.flaggedSingleUsePerishableIds.length)
            }
            {...(!telemetry.allPerishablesOverlapOk ? { unit: isAr ? "منفرد" : "flagged" } : {})}
            tone={telemetry.allPerishablesOverlapOk ? "sage" : "amber"}
          />
        }
      >
        <div className={styles.checklistHeaderStats} data-testid="grocery-economics-summary">
          <ProgressBar
            data-testid="checklist-progress"
            label={isAr ? "تم شطب المتوفر بالمنزل" : "Pantry cross-off progress"}
            value={checkedShoppingItemsCount}
            max={Math.max(1, totalShoppingItems)}
            valueText={`${checkedShoppingItemsCount} / ${totalShoppingItems} ${isAr ? "أصناف" : "items"}`}
            tone="sage"
            helperText={
              isAr
                ? `${telemetry.withinBudget ? `أقل من الميزانية بـ ${absBudgetDelta}` : `تجاوز الميزانية بـ ${absBudgetDelta}`} ${currencyUnit} · توفير هدر ${Math.round(telemetry.wasteAvoidedG)} جم`
                : `${telemetry.withinBudget ? `${absBudgetDelta} ${currencyUnit} under cap` : `${absBudgetDelta} ${currencyUnit} over cap`} · ${Math.round(telemetry.wasteAvoidedG)}g waste avoided via wave pooling`
            }
          />
        </div>
      </Card>

      <div className={styles.aisleGrid}>
        {aisleGroups.map((group) => (
          <Card
            key={group.aisle}
            surface="default"
            padding="md"
            data-testid={`grocery-aisle-${group.aisle}`}
            title={localizeAisle(group.aisle, locale)}
            headerAction={
              <MetricPill
                label={isAr ? "أصناف" : "Items"}
                value={String(group.items.length)}
                tone="neutral"
              />
            }
          >
            <div className={styles.aisleRows}>
              {group.items.map((item) => {
                const basePrice = ingredientsById.get(item.ingredient_id)?.region_price_per_kg ?? 0;
                const overridePrice = priceOverridesEgp[item.ingredient_id];
                return (
                  <IngredientChecklistRow
                    key={item.ingredient_id}
                    item={item}
                    basePricePerKg={basePrice}
                    overridePriceEgp={overridePrice}
                    locale={locale}
                    priceSyncNonce={priceSyncNonces[item.ingredient_id] ?? 0}
                    busy={busy}
                    onToggleChecked={onToggleChecked}
                    onApplyPriceOverride={onApplyPriceOverride}
                  />
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
