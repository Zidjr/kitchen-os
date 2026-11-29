import { useEffect, useLayoutEffect, useRef } from "react";
import type { MealSlot, ScheduledMealEntry } from "food-core";
import { Button, Card, MetricPill } from "../components/index.js";
import type { SwapCandidateOption } from "../state/weeklyPlannerModel.js";
import styles from "./WeeklyPlannerView.module.css";

export interface MealSwapDrawerProps {
  readonly targetEntry: ScheduledMealEntry | null;
  readonly candidates: readonly SwapCandidateOption[];
  readonly fallbackCandidates?: readonly SwapCandidateOption[];
  readonly currencyLabel: string;
  readonly locale: "en" | "ar";
  readonly busy?: boolean;
  readonly errorMessage?: string | null;
  readonly onApplySwap: (mealId: string, relaxed?: boolean) => void;
  readonly onClose: () => void;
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

function localizeSlot(slot: MealSlot, locale: "en" | "ar"): string {
  if (locale === "ar") {
    switch (slot) {
      case "BREAKFAST":
        return "الفطار";
      case "LUNCH":
        return "الغدا";
      case "DINNER":
        return "العشا";
      case "DESSERT":
        return "الحلو";
    }
  }
  return slot.charAt(0) + slot.slice(1).toLowerCase();
}

function formatSignedDelta(
  value: number,
  currencyLabel: string,
): {
  readonly formatted: string;
  readonly unit: string;
} {
  const normalized = Object.is(value, -0) || Math.abs(value) < 0.05 ? 0 : value;
  const sign = normalized > 0 ? "+" : normalized < 0 ? "-" : "+";
  return {
    formatted: `${sign}${Math.abs(normalized).toFixed(1)}`,
    unit: currencyLabel,
  };
}

function formatSignedBoredomDelta(value: number): string {
  const normalized = Object.is(value, -0) || Math.abs(value) < 0.005 ? 0 : value;
  const sign = normalized > 0 ? "+" : normalized < 0 ? "-" : "";
  return `${sign}${Math.abs(normalized).toFixed(2)}`;
}

/**
 * Accessible dialog previewing slot swap candidates ranked by marginal grocery delta,
 * plus a "More Compatible Options" fallback list so users always have playable swaps.
 */
export function MealSwapDrawer({
  targetEntry,
  candidates,
  fallbackCandidates = [],
  currencyLabel,
  locale,
  busy = false,
  errorMessage = null,
  onApplySwap,
  onClose,
}: MealSwapDrawerProps) {
  const isOpen = targetEntry !== null;
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (dialogRef.current) {
      const focusables = getFocusableElements(dialogRef.current);
      focusables[0]?.focus();
    }

    return () => {
      if (
        previousFocusRef.current?.isConnected &&
        !previousFocusRef.current.hasAttribute("disabled")
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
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

        event.preventDefault();
        if (event.shiftKey) {
          const prevIdx = currentIndex <= 0 ? focusables.length - 1 : currentIndex - 1;
          focusables[prevIdx]?.focus();
        } else {
          const nextIdx =
            currentIndex < 0 || currentIndex >= focusables.length - 1 ? 0 : currentIndex + 1;
          focusables[nextIdx]?.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (!targetEntry) {
    return null;
  }

  const isAr = locale === "ar";
  const currentTitle =
    isAr && targetEntry.meal.name_ar
      ? targetEntry.meal.name_ar
      : (targetEntry.meal.name ?? targetEntry.meal.id);

  const renderCandidateCard = (option: SwapCandidateOption, isFallback: boolean) => {
    const { candidate } = option;
    const title =
      isAr && candidate.meal.name_ar
        ? candidate.meal.name_ar
        : (candidate.meal.name ?? candidate.meal.id);
    const deltaDisplay = formatSignedDelta(candidate.marginal_grocery_delta, currencyLabel);
    const deltaTone =
      candidate.marginal_grocery_delta < -0.05
        ? "sage"
        : candidate.marginal_grocery_delta <= 0.05
          ? "cobalt"
          : "amber";

    return (
      <div
        key={candidate.meal.id}
        className={styles.candidateCard}
        data-testid={
          isFallback
            ? `swap-fallback-candidate-${candidate.meal.id}`
            : `swap-candidate-${candidate.meal.id}`
        }
      >
        <div className={styles.candidateHeader}>
          <span className={styles.candidateTitle} dir="auto">
            {title}
          </span>
          <MetricPill
            data-testid={`swap-delta-${candidate.meal.id}`}
            label={isAr ? "فرق المشتريات" : "Grocery delta"}
            value={deltaDisplay.formatted}
            unit={deltaDisplay.unit}
            tone={deltaTone}
          />
        </div>

        <div className={styles.pillRow}>
          <MetricPill
            label={isAr ? "بروتين" : "Protein"}
            value={Math.round(option.proteinG).toString()}
            unit={isAr ? "جم" : "g"}
            tone="sage"
          />
          <MetricPill
            label={isAr ? "دهون" : "Fat"}
            value={Math.round(option.fatG).toString()}
            unit={isAr ? "جم" : "g"}
            tone="neutral"
          />
          <MetricPill
            label={isAr ? "الوقت" : "Prep"}
            value={String(option.effectiveAssemblyMin)}
            unit={isAr ? "د" : "min"}
            tone={option.playabilityStatus === "WORKAROUND_UNLOCKED" ? "amber" : "neutral"}
          />
          <MetricPill
            label={isAr ? "فرق الهدر" : "Waste delta"}
            value={`${candidate.waste_delta_g > 0 ? "+" : ""}${Math.round(candidate.waste_delta_g)}`}
            unit={isAr ? "جم" : "g"}
            tone="neutral"
          />
          <MetricPill
            label={isAr ? "تغير التكرار" : "Boredom delta"}
            value={formatSignedBoredomDelta(candidate.boredom_delta)}
            tone={candidate.boredom_delta <= 0 ? "sage" : "neutral"}
          />
        </div>

        <Button
          variant={isFallback ? "secondary" : "primary"}
          size="md"
          fullWidth
          disabled={busy}
          data-testid={
            isFallback
              ? `apply-fallback-swap-${candidate.meal.id}`
              : `apply-swap-${candidate.meal.id}`
          }
          onClick={() => onApplySwap(candidate.meal.id, isFallback)}
        >
          {isAr ? "اختيار الوجبة دي" : "Apply Swap"}
        </Button>
      </div>
    );
  };

  return (
    <div
      className={styles.drawerBackdrop}
      data-testid="swap-drawer-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={styles.drawerContainer}
        role="dialog"
        aria-modal="true"
        aria-labelledby="swap-drawer-title"
        data-testid="meal-swap-drawer"
      >
        <Card
          surface="elevated"
          padding="lg"
          headerAction={
            <Button
              variant="quiet"
              size="md"
              data-testid="swap-drawer-close"
              aria-label={isAr ? "إغلاق نافذة التبديل" : "Close swap drawer"}
              onClick={onClose}
            >
              {isAr ? "إغلاق" : "Close"}
            </Button>
          }
        >
          <div className={styles.drawerHeader}>
            <h2 id="swap-drawer-title" className={styles.drawerTitle} dir="auto">
              {isAr
                ? `تبديل ${localizeSlot(targetEntry.meal.slot, "ar")} · اليوم ${targetEntry.day_index + 1}`
                : `Swap ${localizeSlot(targetEntry.meal.slot, "en")} · Day ${targetEntry.day_index + 1}`}
            </h2>
            <p className={styles.drawerSubtitle} dir="auto">
              {isAr ? `الوجبة الحالية: ${currentTitle}` : `Current: ${currentTitle}`}
            </p>
          </div>

          {errorMessage ? (
            <Card
              surface="warning"
              padding="sm"
              data-testid="swap-drawer-error"
              title={isAr ? "معرفناش نحفظ التبديل" : "Could not save swap"}
            >
              <p className={styles.statusText} dir="auto">
                {errorMessage}
              </p>
            </Card>
          ) : null}

          {candidates.length === 0 ? (
            <p className={styles.emptyNotice} data-testid="swap-empty-state" dir="auto">
              {isAr
                ? "مفيش بدائل مطابقة لكل قيود الصلاحية وتكرار النكهات، لكن تقدر تختار من البدائل الإضافية المتاحة بمعداتك تحت."
                : "No strict replacements matched every freshness and variety rule — pick any compatible dish below."}
            </p>
          ) : (
            <div className={styles.candidateList}>
              {candidates.map((option) => renderCandidateCard(option, false))}
            </div>
          )}

          {fallbackCandidates.length > 0 ? (
            <section className={styles.fallbackSection} data-testid="swap-fallback-section">
              <div className={styles.fallbackHeader}>
                <h3 className={styles.fallbackHeading} dir="auto">
                  {isAr ? "بدائل إضافية متاحة" : "More Compatible Options"}
                </h3>
                <p className={styles.fallbackSubtitle} dir="auto">
                  {isAr
                    ? "مناسبة لمعدات مطبخك ومرتّبة حسب الأقل تكراراً والأقل فرق في المشتريات."
                    : "Playable with your kitchen gear, sorted by lowest repetition and lowest grocery delta."}
                </p>
              </div>
              <div className={styles.candidateList}>
                {fallbackCandidates.map((option) => renderCandidateCard(option, true))}
              </div>
            </section>
          ) : null}

          <div className={styles.drawerActions}>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              data-testid="swap-drawer-cancel"
              onClick={onClose}
            >
              {isAr ? "إلغاء" : "Cancel"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
