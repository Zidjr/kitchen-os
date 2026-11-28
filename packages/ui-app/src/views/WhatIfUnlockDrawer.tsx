import { useEffect } from "react";
import type {
  AssemblyMeal,
  BatchComponent,
  EquipmentItem,
  EquipmentUnlockSimulation,
} from "food-core";
import { Button, Card, MetricPill } from "../components/index.js";
import styles from "./GearLockerView.module.css";

export interface WhatIfUnlockDrawerProps {
  readonly equipment: EquipmentItem | null;
  readonly simulation: EquipmentUnlockSimulation | null;
  readonly componentsById: ReadonlyMap<string, BatchComponent>;
  readonly mealsById: ReadonlyMap<string, AssemblyMeal>;
  readonly locale: "en" | "ar";
  readonly busy?: boolean;
  readonly onConfirmEquip: (equipmentId: string) => void;
  readonly onClose: () => void;
}

function localizeSlot(slot: AssemblyMeal["slot"], locale: "en" | "ar"): string {
  if (locale === "ar") {
    switch (slot) {
      case "BREAKFAST":
        return "إفطار";
      case "LUNCH":
        return "غداء";
      case "DINNER":
        return "عشاء";
      case "DESSERT":
        return "تحلية";
    }
  }
  return slot.charAt(0) + slot.slice(1).toLowerCase();
}

/**
 * Preview bottom/side drawer quantifying recipes unlocked or upgraded before equipping an appliance.
 */
export function WhatIfUnlockDrawer({
  equipment,
  simulation,
  componentsById,
  mealsById,
  locale,
  busy = false,
  onConfirmEquip,
  onClose,
}: WhatIfUnlockDrawerProps) {
  useEffect(() => {
    if (!equipment) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [equipment, onClose]);

  if (!equipment || !simulation) {
    return null;
  }

  const isAr = locale === "ar";
  const displayName = isAr ? (equipment.name_ar ?? equipment.name) : equipment.name;
  const secondaryName = isAr ? (equipment.name_ar ? equipment.name : undefined) : equipment.name_ar;

  const unlockedMeals = simulation.newly_unlocked_meal_ids
    .map((id) => mealsById.get(id))
    .filter((meal): meal is AssemblyMeal => meal !== undefined);
  const upgradedMeals = simulation.upgraded_meal_ids
    .map((id) => mealsById.get(id))
    .filter((meal): meal is AssemblyMeal => meal !== undefined);
  const acceleratedComponents = simulation.accelerated_component_ids
    .map((id) => componentsById.get(id))
    .filter((comp): comp is BatchComponent => comp !== undefined);

  const hasAnyImpact =
    unlockedMeals.length > 0 || upgradedMeals.length > 0 || acceleratedComponents.length > 0;

  return (
    <div className={styles.drawerBackdrop} data-testid="what-if-backdrop" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="what-if-drawer-title"
        data-testid="what-if-drawer"
        className={styles.drawerContainer}
        onClick={(event) => event.stopPropagation()}
      >
        <Card
          as="div"
          surface="elevated"
          padding="lg"
          headerAction={
            equipment.est_price_egp !== undefined ? (
              <MetricPill
                label={isAr ? "تقدير السعر" : "Est. retail"}
                value={String(equipment.est_price_egp)}
                unit={isAr ? "جنيه" : "EGP"}
                tone="cobalt"
              />
            ) : undefined
          }
        >
          <div className={styles.drawerHeader}>
            <h2 id="what-if-drawer-title" className={styles.drawerTitle} dir="auto">
              {displayName}
            </h2>
            {secondaryName ? (
              <p className={styles.drawerSubtitle}>
                <span dir="auto">{secondaryName}</span>
              </p>
            ) : null}
          </div>

          <div className={styles.pillRow}>
            <MetricPill
              data-testid="drawer-unlock-count"
              label={isAr ? "وصفات مفتوحة" : "Recipes unlocked"}
              value={`+${simulation.newly_unlocked_meal_ids.length}`}
              tone={simulation.newly_unlocked_meal_ids.length > 0 ? "sage" : "neutral"}
            />
            <MetricPill
              data-testid="drawer-upgrade-count"
              label={isAr ? "ترقية بدون بديل" : "Native upgrades"}
              value={String(simulation.upgraded_meal_ids.length)}
              tone={simulation.upgraded_meal_ids.length > 0 ? "amber" : "neutral"}
            />
            <MetricPill
              data-testid="drawer-accelerate-count"
              label={isAr ? "تحضير أسرع" : "Batch faster"}
              value={String(simulation.accelerated_component_ids.length)}
              tone={simulation.accelerated_component_ids.length > 0 ? "cobalt" : "neutral"}
            />
            <MetricPill
              label={isAr ? "شعلات التسخين" : "Heat lanes"}
              value={`+${equipment.heat_lanes}`}
              tone="neutral"
            />
          </div>

          <div className={styles.drawerDetails} data-testid="drawer-affected-list">
            {unlockedMeals.length > 0 ? (
              <div className={styles.impactGroup}>
                <h3 className={styles.impactHeading} dir="auto">
                  {isAr ? "وجبات جديدة ستُفتح" : "Newly unlocked meals"}
                </h3>
                <ul className={styles.impactList}>
                  {unlockedMeals.map((meal) => (
                    <li key={meal.id} className={styles.impactItem} dir="auto">
                      <span>
                        {isAr ? (meal.name_ar ?? meal.name ?? meal.id) : (meal.name ?? meal.id)}
                      </span>
                      <span className={styles.impactMeta}>{localizeSlot(meal.slot, locale)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {upgradedMeals.length > 0 ? (
              <div className={styles.impactGroup}>
                <h3 className={styles.impactHeading} dir="auto">
                  {isAr
                    ? "وجبات تتحول للطريقة المباشرة بدلاً من بديل الطاسة"
                    : "Meals upgraded from covered-pan workaround"}
                </h3>
                <ul className={styles.impactList}>
                  {upgradedMeals.map((meal) => (
                    <li key={meal.id} className={styles.impactItem} dir="auto">
                      <span>
                        {isAr ? (meal.name_ar ?? meal.name ?? meal.id) : (meal.name ?? meal.id)}
                      </span>
                      <span className={styles.impactMeta}>{localizeSlot(meal.slot, locale)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {acceleratedComponents.length > 0 ? (
              <div className={styles.impactGroup}>
                <h3 className={styles.impactHeading} dir="auto">
                  {isAr ? "مكونات أسرع في التحضير المسبق" : "Accelerated batch components"}
                </h3>
                <ul className={styles.impactList}>
                  {acceleratedComponents.map((comp) => (
                    <li key={comp.id} className={styles.impactItem} dir="auto">
                      <span>
                        {isAr ? (comp.name_ar ?? comp.name ?? comp.id) : (comp.name ?? comp.id)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {!hasAnyImpact ? (
              <p className={styles.emptyNotice} dir="auto">
                {isAr
                  ? "كل وصفات البداية متاحة بالفعل بأدواتك الأساسية على الشعلة والطاسة المغطاة، وإضافة هذه القطعة تحافظ على خطة أسبوعية متوافقة بالكامل."
                  : "All starter recipes already run on your baseline hotplate and covered pan. Adding this appliance preserves a 0% uncookable weekly plan."}
              </p>
            ) : null}
          </div>

          <div className={styles.drawerActions}>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              disabled={busy}
              data-testid="drawer-equip-button"
              onClick={() => onConfirmEquip(equipment.id)}
            >
              {isAr ? "إضافة إلى أدوات المطبخ" : "Equip in Locker"}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              data-testid="drawer-close-button"
              onClick={onClose}
            >
              {isAr ? "إغلاق المعاينة" : "Keep Unowned"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
