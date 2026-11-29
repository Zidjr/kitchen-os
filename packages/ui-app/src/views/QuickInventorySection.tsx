import { useMemo, useState } from "react";
import type { BatchComponent, Ingredient, WeeklyPlanResult } from "food-core";
import { Button, Card, Icon, MetricPill } from "../components/index.js";
import styles from "./QuickInventorySection.module.css";

export interface FridgeBaseStatus {
  readonly remainingPortions: number;
  readonly frozen: boolean;
}

export interface FridgeBaseViewItem {
  readonly componentId: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly plannedPortions: number;
  readonly remainingPortions: number;
  readonly fridgeLifeDays: number;
  readonly freezerSafe: boolean;
  readonly frozen: boolean;
}

const FRIDGE_STORAGE_PREFIX = "kitchen-os:fridge-bases:";

export function loadFridgeBaseStates(
  weekKey: string,
): Readonly<Record<string, FridgeBaseStatus>> {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(`${FRIDGE_STORAGE_PREFIX}${weekKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, FridgeBaseStatus>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveFridgeBaseStates(
  weekKey: string,
  state: Readonly<Record<string, FridgeBaseStatus>>,
): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(`${FRIDGE_STORAGE_PREFIX}${weekKey}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

export function deriveFridgeBaseItems(
  effectivePlan: WeeklyPlanResult,
  componentsById: ReadonlyMap<string, BatchComponent>,
  overrides: Readonly<Record<string, FridgeBaseStatus>>,
): readonly FridgeBaseViewItem[] {
  const counts = new Map<string, number>();
  for (const entry of effectivePlan.entries) {
    for (const compId of entry.meal.component_ids) {
      counts.set(compId, (counts.get(compId) ?? 0) + 1);
    }
    if (entry.meal.sauce_id) {
      counts.set(entry.meal.sauce_id, (counts.get(entry.meal.sauce_id) ?? 0) + 1);
    }
  }

  const orderedIds = Array.from(
    new Set([
      ...effectivePlan.waves.flatMap((w) => w.batch_component_ids),
      ...Array.from(counts.keys()),
    ]),
  );

  const items: FridgeBaseViewItem[] = [];
  for (const compId of orderedIds) {
    const comp = componentsById.get(compId);
    if (!comp) continue;
    const planned = Math.max(1, counts.get(compId) ?? 1);
    const saved = overrides[compId];
    items.push({
      componentId: compId,
      nameEn: comp.name ?? compId,
      nameAr: comp.name_ar ?? comp.name ?? compId,
      plannedPortions: planned,
      remainingPortions: saved ? Math.max(0, saved.remainingPortions) : planned,
      fridgeLifeDays: comp.fridge_life_days,
      freezerSafe: comp.freezer_safe,
      frozen: saved?.frozen ?? false,
    });
  }

  return items;
}

export interface QuickInventorySectionProps {
  readonly weekKey: string;
  readonly effectivePlan: WeeklyPlanResult;
  readonly componentsById: ReadonlyMap<string, BatchComponent>;
  readonly ingredients: readonly Ingredient[];
  readonly checkedIngredientIds: ReadonlySet<string>;
  readonly locale: "en" | "ar";
  readonly busy?: boolean;
  readonly onToggleStaple: (ingredientId: string, haveIt: boolean) => void;
}

/**
 * Lightweight Quick Inventory tab (strictly NO gram-level pantry tracking):
 * 1) Fridge Prepped Bases: auto-synced portion counters from active waves + 1-tap -1 portion / Freeze.
 * 2) Quick Staples: binary on/off toggles for pantry staples that auto-cross-off matching grocery items.
 */
export function QuickInventorySection({
  weekKey,
  effectivePlan,
  componentsById,
  ingredients,
  checkedIngredientIds,
  locale,
  busy = false,
  onToggleStaple,
}: QuickInventorySectionProps) {
  const isAr = locale === "ar";
  const [overrides, setOverrides] = useState<Readonly<Record<string, FridgeBaseStatus>>>(() =>
    loadFridgeBaseStates(weekKey),
  );

  const fridgeItems = useMemo(
    () => deriveFridgeBaseItems(effectivePlan, componentsById, overrides),
    [effectivePlan, componentsById, overrides],
  );

  const stapleIngredients = useMemo(
    () =>
      ingredients.filter(
        (ing) =>
          ing.shelf_type === "STABLE" ||
          ing.aisle === "SPICES_AND_OILS" ||
          ing.aisle === "PANTRY_DRY_GOODS",
      ),
    [ingredients],
  );

  const updateFridgeItem = (
    item: FridgeBaseViewItem,
    updater: (prev: FridgeBaseStatus) => FridgeBaseStatus,
  ) => {
    setOverrides((prev) => {
      const current: FridgeBaseStatus = prev[item.componentId] ?? {
        remainingPortions: item.plannedPortions,
        frozen: false,
      };
      const next = {
        ...prev,
        [item.componentId]: updater(current),
      };
      saveFridgeBaseStates(weekKey, next);
      return next;
    });
  };

  return (
    <section className={styles.inventoryRoot} data-testid="quick-inventory-section">
      <Card
        surface="elevated"
        padding="lg"
        title={isAr ? "المُحضّر في التلاجة" : "Fridge Prepped Bases"}
        subtitle={
          isAr
            ? "حصص التحضير المسبق متزامنة مع خطة الأسبوع — خصم حصة أو تجميد بضغطة واحدة."
            : "Prep-ahead portions synced from your active week — 1-tap portion checkoff or freeze."
        }
      >
        <div className={styles.fridgeGrid} data-testid="fridge-bases-list">
          {fridgeItems.map((item) => (
            <article
              key={item.componentId}
              className={
                item.frozen
                  ? `${styles.fridgeCard} ${styles.fridgeCardFrozen}`
                  : item.remainingPortions === 0
                    ? `${styles.fridgeCard} ${styles.fridgeCardEmpty}`
                    : styles.fridgeCard
              }
              data-testid={`fridge-base-${item.componentId}`}
            >
              <div className={styles.fridgeHeader}>
                <strong className={styles.fridgeTitle} dir="auto">
                  {isAr ? item.nameAr : item.nameEn}
                </strong>
                <MetricPill
                  data-testid={`fridge-portions-${item.componentId}`}
                  label={isAr ? "متبقي" : "Left"}
                  value={`${item.remainingPortions}/${item.plannedPortions}`}
                  tone={item.remainingPortions > 0 ? "sage" : "neutral"}
                  compact
                />
              </div>

              <div className={styles.fridgeMetaRow}>
                <span className={styles.freshnessBadge} dir="auto">
                  <Icon name={item.frozen ? "sparkles" : "fridge"} size="sm" rtl="never" />
                  <span>
                    {item.frozen
                      ? isAr
                        ? "مجمّد في الفريزر"
                        : "Frozen"
                      : isAr
                        ? `صالح ${item.fridgeLifeDays} أيام في التلاجة`
                        : `${item.fridgeLifeDays}d fridge freshness`}
                  </span>
                </span>
              </div>

              <div className={styles.fridgeActions}>
                <Button
                  variant="primary"
                  size="md"
                  disabled={item.remainingPortions <= 0}
                  data-testid={`fridge-decrement-${item.componentId}`}
                  onClick={() =>
                    updateFridgeItem(item, (cur) => ({
                      ...cur,
                      remainingPortions: Math.max(0, cur.remainingPortions - 1),
                    }))
                  }
                >
                  {isAr ? "-١ حصة" : "-1 portion"}
                </Button>
                <Button
                  variant="quiet"
                  size="md"
                  disabled={item.remainingPortions >= item.plannedPortions}
                  data-testid={`fridge-reset-${item.componentId}`}
                  onClick={() =>
                    updateFridgeItem(item, (cur) => ({
                      ...cur,
                      remainingPortions: Math.min(item.plannedPortions, cur.remainingPortions + 1),
                    }))
                  }
                >
                  {isAr ? "+١" : "+1"}
                </Button>
                {item.freezerSafe ? (
                  <Button
                    variant={item.frozen ? "secondary" : "quiet"}
                    size="md"
                    aria-pressed={item.frozen}
                    data-testid={`fridge-freeze-${item.componentId}`}
                    onClick={() =>
                      updateFridgeItem(item, (cur) => ({
                        ...cur,
                        frozen: !cur.frozen,
                      }))
                    }
                  >
                    {item.frozen
                      ? isAr
                        ? "في التلاجة"
                        : "Unfreeze"
                      : isAr
                        ? "تجميد"
                        : "Freeze"}
                  </Button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </Card>

      <Card
        surface="default"
        padding="lg"
        title={isAr ? "الأساسيات المتوفرة" : "Quick Staples"}
        subtitle={
          isAr
            ? "علّم الموجود في مطبخك دلوقتي (توابل، شوفان، طحينة، بقوليات) عشان يتشال تلقائي من قائمة المشتريات."
            : "Simple on/off switches for pantry staples — toggling Have It auto-crosses off your grocery list."
        }
      >
        <div className={styles.staplesGrid} data-testid="quick-staples-grid">
          {stapleIngredients.map((ing) => {
            const haveIt = checkedIngredientIds.has(ing.id);
            const label = isAr && ing.name_ar ? ing.name_ar : ing.name;
            return (
              <button
                key={ing.id}
                type="button"
                role="switch"
                aria-checked={haveIt}
                disabled={busy}
                data-testid={`staple-toggle-${ing.id}`}
                className={
                  haveIt ? `${styles.stapleTile} ${styles.stapleTileActive}` : styles.stapleTile
                }
                onClick={() => onToggleStaple(ing.id, !haveIt)}
              >
                <span className={styles.stapleName} dir="auto">
                  {label}
                </span>
                <span className={styles.stapleState}>
                  {haveIt ? (isAr ? "موجود" : "Have it") : isAr ? "محتاج شراء" : "Need it"}
                </span>
              </button>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
