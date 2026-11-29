import { useEffect, useRef } from "react";
import type {
  AssemblyMeal,
  BatchComponent,
  EquipmentItem,
  EquipmentUnlockSimulation,
} from "food-core";
import type { StoragePort } from "storage-local";
import { Button, Card, Icon, MetricPill } from "../components/index.js";
import { RecipePlateMedia } from "./media/RecipePlateMedia.js";
import styles from "./GearLockerView.module.css";

export interface WhatIfUnlockDrawerProps {
  readonly equipment: EquipmentItem | null;
  readonly simulation: EquipmentUnlockSimulation | null;
  readonly componentsById: ReadonlyMap<string, BatchComponent>;
  readonly mealsById: ReadonlyMap<string, AssemblyMeal>;
  readonly storagePort?: StoragePort;
  readonly locale: "en" | "ar";
  readonly busy?: boolean;
  readonly errorMessage?: string | null;
  readonly onConfirmEquip: (equipmentId: string) => void;
  readonly onClose: () => void;
}

export interface WhatIfSplitInspectorProps {
  readonly equipment: EquipmentItem | null;
  readonly simulation: EquipmentUnlockSimulation | null;
  readonly componentsById: ReadonlyMap<string, BatchComponent>;
  readonly mealsById: ReadonlyMap<string, AssemblyMeal>;
  readonly storagePort?: StoragePort;
  readonly locale: "en" | "ar";
  readonly busy?: boolean;
  readonly wishlisted?: boolean;
  readonly onConfirmEquip: (equipmentId: string) => void;
  readonly onToggleWishlist?: (equipmentId: string) => void;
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

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    "button:not([disabled])",
    "[href]",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
  ].join(", ");
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

function MealImpactRow({
  meal,
  locale,
  storagePort,
}: {
  readonly meal: AssemblyMeal;
  readonly locale: "en" | "ar";
  readonly storagePort?: StoragePort;
}) {
  const isAr = locale === "ar";
  const mealTitle = isAr ? (meal.name_ar ?? meal.name ?? meal.id) : (meal.name ?? meal.id);

  return (
    <li className={styles.impactMealCard} dir="auto">
      <div className={styles.impactThumb}>
        <RecipePlateMedia
          recipeId={meal.id}
          title={mealTitle}
          media={meal.media}
          storage={storagePort}
          lang={locale}
          slot={meal.slot}
          requiredCaps={meal.required_caps ?? []}
          hideBlueprintStamp={true}
          showCaptureControls={false}
        />
      </div>
      <div className={styles.impactMealMeta}>
        <span className={styles.impactMealTitle}>{mealTitle}</span>
        <span className={styles.impactMeta}>{localizeSlot(meal.slot, locale)}</span>
      </div>
    </li>
  );
}

function ImpactSummaryBody({
  simulation,
  componentsById,
  mealsById,
  storagePort,
  locale,
}: {
  readonly simulation: EquipmentUnlockSimulation;
  readonly componentsById: ReadonlyMap<string, BatchComponent>;
  readonly mealsById: ReadonlyMap<string, AssemblyMeal>;
  readonly storagePort?: StoragePort;
  readonly locale: "en" | "ar";
}) {
  const isAr = locale === "ar";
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
    <>
      {unlockedMeals.length > 0 ? (
        <div className={styles.impactGroup}>
          <h3 className={styles.impactHeading} dir="auto">
            {isAr ? "وجبات جديدة ستُفتح" : "Newly unlocked meals"}
          </h3>
          <ul className={styles.impactMediaList}>
            {unlockedMeals.map((meal) => (
              <MealImpactRow
                key={meal.id}
                meal={meal}
                locale={locale}
                storagePort={storagePort}
              />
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
          <ul className={styles.impactMediaList}>
            {upgradedMeals.map((meal) => (
              <MealImpactRow
                key={meal.id}
                meal={meal}
                locale={locale}
                storagePort={storagePort}
              />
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
    </>
  );
}

/**
 * Permanent right-hand split inspector displayed on wide desktop workspaces alongside the pegboard.
 */
export function WhatIfSplitInspector({
  equipment,
  simulation,
  componentsById,
  mealsById,
  storagePort,
  locale,
  busy = false,
  wishlisted = false,
  onConfirmEquip,
  onToggleWishlist,
}: WhatIfSplitInspectorProps) {
  const isAr = locale === "ar";

  if (!equipment || !simulation) {
    return (
      <aside
        className={styles.desktopInspector}
        data-testid="desktop-what-if-inspector"
        aria-label={isAr ? "معاينة الترقية الفورية" : "What-If Unlock Inspector"}
      >
        <Card
          as="div"
          surface="elevated"
          padding="lg"
          title={isAr ? "معاينة الترقية (+1)" : "What-If Unlock Inspector"}
          subtitle={
            isAr
              ? "اختر أي جهاز غير مملوك لمعاينة الوصفات التي ستُفتح فوراً"
              : "Focus or click any blueprint upgrade to inspect unlocked recipes before equipping"
          }
        >
          <p className={styles.emptyNotice} dir="auto">
            {isAr
              ? "جميع أجهزة الكتالوج مفعلة بالفعل في مطبخك."
              : "Every catalog appliance is currently equipped on your pegboard."}
          </p>
        </Card>
      </aside>
    );
  }

  const displayName = isAr ? (equipment.name_ar ?? equipment.name) : equipment.name;
  const secondaryName = isAr ? (equipment.name_ar ? equipment.name : undefined) : equipment.name_ar;

  return (
    <aside
      className={styles.desktopInspector}
      data-testid="desktop-what-if-inspector"
      aria-label={isAr ? "معاينة الترقية الفورية" : "What-If Unlock Inspector"}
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
          <span className={styles.inspectorEyebrow}>
            {isAr ? "معاينة الترقية (+1)" : "What-If Unlock Preview"}
          </span>
          <h2 className={styles.drawerTitle} dir="auto">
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
            label={isAr ? "وصفات مفتوحة" : "Recipes unlocked"}
            value={`+${simulation.newly_unlocked_meal_ids.length}`}
            tone={simulation.newly_unlocked_meal_ids.length > 0 ? "sage" : "neutral"}
          />
          <MetricPill
            label={isAr ? "ترقية بدون بديل" : "Native upgrades"}
            value={String(simulation.upgraded_meal_ids.length)}
            tone={simulation.upgraded_meal_ids.length > 0 ? "amber" : "neutral"}
          />
          <MetricPill
            label={isAr ? "تحضير أسرع" : "Batch faster"}
            value={String(simulation.accelerated_component_ids.length)}
            tone={simulation.accelerated_component_ids.length > 0 ? "cobalt" : "neutral"}
          />
        </div>

        <div className={styles.drawerDetails}>
          <ImpactSummaryBody
            simulation={simulation}
            componentsById={componentsById}
            mealsById={mealsById}
            storagePort={storagePort}
            locale={locale}
          />
        </div>

        <div className={styles.drawerActions}>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={busy}
            data-testid="inspector-equip-button"
            onClick={() => onConfirmEquip(equipment.id)}
          >
            {isAr ? "إضافة إلى أدوات المطبخ" : "Equip in Locker"}
          </Button>
          {onToggleWishlist ? (
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              data-testid="inspector-wishlist-button"
              aria-pressed={wishlisted}
              onClick={() => onToggleWishlist(equipment.id)}
            >
              <Icon name="bookmark" size="sm" rtl="never" />
              <span>
                {wishlisted
                  ? isAr
                    ? "محفوظ في الرغبات"
                    : "Pinned to Wishlist"
                  : isAr
                    ? "حفظ في الرغبات"
                    : "Pin to Wishlist"}
              </span>
            </Button>
          ) : null}
        </div>
      </Card>
    </aside>
  );
}

/**
 * Accessible bottom/side preview dialog quantifying unlocked and upgraded recipes before equipping.
 * Animates with Cozy Drawer Settle (zero bounce) and traps Tab strictly across Equip & Keep Unowned.
 */
export function WhatIfUnlockDrawer({
  equipment,
  simulation,
  componentsById,
  mealsById,
  storagePort,
  locale,
  busy = false,
  errorMessage = null,
  onConfirmEquip,
  onClose,
}: WhatIfUnlockDrawerProps) {
  const isOpen = equipment !== null && simulation !== null;
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (dialogRef.current) {
      const focusables = getFocusableElements(dialogRef.current);
      focusables[0]?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) return;

        const active =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const currentIndex = active ? focusables.indexOf(active) : -1;
        const nextIndex = event.shiftKey
          ? currentIndex <= 0
            ? focusables.length - 1
            : currentIndex - 1
          : currentIndex < 0 || currentIndex >= focusables.length - 1
            ? 0
            : currentIndex + 1;

        event.preventDefault();
        focusables[nextIndex]!.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      const trigger = previousFocusRef.current;
      previousFocusRef.current = null;
      if (trigger && trigger.isConnected) {
        trigger.focus();
      }
    };
  }, [isOpen, equipment?.id]);

  if (!equipment || !simulation) {
    return null;
  }

  const isAr = locale === "ar";
  const displayName = isAr ? (equipment.name_ar ?? equipment.name) : equipment.name;
  const secondaryName = isAr ? (equipment.name_ar ? equipment.name : undefined) : equipment.name_ar;

  return (
    <div className={styles.drawerBackdrop} data-testid="what-if-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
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
            <ImpactSummaryBody
              simulation={simulation}
              componentsById={componentsById}
              mealsById={mealsById}
              storagePort={storagePort}
              locale={locale}
            />
          </div>

          {errorMessage ? (
            <Card
              as="div"
              surface="warning"
              padding="sm"
              data-testid="storage-error-banner"
              title={isAr ? "تعذر حفظ التعديلات" : "Storage sync issue"}
            >
              <p className={styles.statusText} dir="auto">
                {errorMessage}
              </p>
            </Card>
          ) : null}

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
