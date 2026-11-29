import { useEffect, useMemo, useRef, useState } from "react";
import type { LowBatteryShiftResult } from "food-core";
import type { StoragePort } from "storage-local";
import { Button, Card, MetricPill, ProgressBar } from "../components/index.js";
import {
  buildTodayViewModel,
  ensureRetentionWorkspaceReady,
  getStoragePortKey,
  logMealAteThis,
  triggerTodayLowBatteryRescue,
  type ReadyRetentionWorkspace,
} from "../state/todayBatchModel.js";
import styles from "./TodayCommandView.module.css";

export interface TodayCommandViewProps {
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
  readonly onNavigateBatch?: () => void;
}

function readInitialDayIndex(): number {
  if (typeof window === "undefined") {
    return 0;
  }
  const param = new URLSearchParams(window.location.search).get("day");
  if (!param) {
    return 0;
  }
  const parsed = Number(param);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 6 ? parsed : 0;
}

function formatDayOption(dayIndex: number, locale: "en" | "ar"): string {
  const waveTag =
    dayIndex <= 2
      ? locale === "ar"
        ? "الموجة أ"
        : "Wave A"
      : locale === "ar"
        ? "الموجة ب"
        : "Wave B";
  return locale === "ar"
    ? `اليوم ${dayIndex + 1} (${waveTag})`
    : `Day ${dayIndex + 1} (${waveTag})`;
}

/**
 * Strict 3-Card Daily Execution Workbench (Next Assembly <=10m, Protein Floor Bar, Dessert Reward).
 */
export function TodayCommandView({ storagePort, locale, onNavigateBatch }: TodayCommandViewProps) {
  return (
    <TodayCommandSession
      key={getStoragePortKey(storagePort)}
      storagePort={storagePort}
      locale={locale}
      onNavigateBatch={onNavigateBatch}
    />
  );
}

function TodayCommandSession({ storagePort, locale, onNavigateBatch }: TodayCommandViewProps) {
  const [readyState, setReadyState] = useState<ReadyRetentionWorkspace | null>(null);
  const [dayIndex, setDayIndex] = useState<number>(() => readInitialDayIndex());
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [shiftNotice, setShiftNotice] = useState<LowBatteryShiftResult | null>(null);
  const inFlightRef = useRef(false);

  const isAr = locale === "ar";

  useEffect(() => {
    let cancelled = false;
    void ensureRetentionWorkspaceReady(storagePort)
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setStorageError(`${res.error.code}: ${res.error.message}`);
          return;
        }
        setReadyState(res.value);
        setStorageError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStorageError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      cancelled = true;
    };
  }, [storagePort]);

  const vmResult = useMemo(() => {
    if (!readyState) return null;
    return buildTodayViewModel(readyState.snapshot, readyState.activePlan, dayIndex);
  }, [readyState, dayIndex]);

  const runMutation = async (task: (current: ReadyRetentionWorkspace) => Promise<void>) => {
    const current = readyState;
    if (!current || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setStorageError(null);
    try {
      await task(current);
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : String(error));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleAtePrimary = () => {
    const target = vmResult && vmResult.ok ? vmResult.value.nextMeal : null;
    if (!target) return;

    void runMutation(async (current) => {
      const res = await logMealAteThis({
        port: storagePort,
        snapshot: current.snapshot,
        meal: target.entry.meal,
        dayIndex,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setReadyState((prev) =>
        prev
          ? {
              ...prev,
              snapshot: {
                ...prev.snapshot,
                mealHistory: res.value.history,
              },
            }
          : prev,
      );
    });
  };

  const handleAteDessert = () => {
    const dessert = vmResult && vmResult.ok ? vmResult.value.dessert : null;
    if (!dessert || dessert.consumed) return;

    void runMutation(async (current) => {
      const res = await logMealAteThis({
        port: storagePort,
        snapshot: current.snapshot,
        meal: dessert.entry.meal,
        dayIndex,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setReadyState((prev) =>
        prev
          ? {
              ...prev,
              snapshot: {
                ...prev.snapshot,
                mealHistory: res.value.history,
              },
            }
          : prev,
      );
    });
  };

  const handleLowBattery = () => {
    const target = vmResult && vmResult.ok ? vmResult.value.nextMeal : null;
    if (!target) return;

    void runMutation(async (current) => {
      const res = await triggerTodayLowBatteryRescue({
        port: storagePort,
        snapshot: current.snapshot,
        activePlan: current.activePlan,
        dayIndex,
        slot: target.entry.meal.slot,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setShiftNotice(res.value.shiftResult);
      setReadyState((prev) =>
        prev
          ? {
              ...prev,
              activePlan: res.value.planRecord,
              snapshot: {
                ...prev.snapshot,
                activePlan: res.value.planRecord,
              },
            }
          : prev,
      );
    });
  };

  if (!readyState || !vmResult) {
    return (
      <main className={styles.viewRoot} data-testid="today-command-view">
        {storageError ? (
          <div className={styles.errorBanner} role="alert" data-testid="today-storage-error">
            {storageError}
          </div>
        ) : (
          <Card
            surface="inset"
            padding="md"
            title={isAr ? "جاري تحميل خطة اليوم" : "Loading Today View"}
          >
            <p className={styles.completeNote} dir="auto">
              {isAr
                ? "يتم تحضير الوجبات من التخزين المحلي..."
                : "Restoring schedule from IndexedDB..."}
            </p>
          </Card>
        )}
      </main>
    );
  }

  if (!vmResult.ok) {
    return (
      <main className={styles.viewRoot} data-testid="today-command-view">
        <div className={styles.errorBanner} role="alert" data-testid="today-storage-error">
          {vmResult.error.code}: {vmResult.error.message}
        </div>
      </main>
    );
  }

  const vm = vmResult.value;
  const nextMeal = vm.nextMeal;
  const dessert = vm.dessert;

  const proteinRemainingText = isAr
    ? vm.remainingProteinToFloorG > 0
      ? `متبقي ${vm.remainingProteinToFloorG} جم للهدف · المخطط ${vm.plannedProteinG} جم`
      : `تم بلوغ هدف البروتين اليومي · المخطط ${vm.plannedProteinG} جم`
    : vm.remainingProteinToFloorG > 0
      ? `${vm.remainingProteinToFloorG} g to floor · Planned ${vm.plannedProteinG} g`
      : `Daily protein floor met · Planned ${vm.plannedProteinG} g`;

  return (
    <main className={styles.viewRoot} data-testid="today-command-view">
      <div className={styles.commandToolbar}>
        <div className={styles.dayControlGroup}>
          <label htmlFor="today-day-select" className={styles.dayLabel} dir="auto">
            {isAr ? "يوم التنفيذ" : "Active Day"}
          </label>
          <select
            id="today-day-select"
            data-testid="today-day-select"
            className={styles.daySelect}
            value={dayIndex}
            onChange={(e) => {
              setDayIndex(Number(e.target.value));
              setShiftNotice(null);
            }}
          >
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
              <option key={idx} value={idx}>
                {formatDayOption(idx, locale)}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.toolbarActions}>
          {vm.zenMode ? (
            <MetricPill
              label={isAr ? "نمط الهدوء" : "Zen Mode"}
              value={isAr ? "مفعّل" : "On"}
              tone="sage"
              compact
            />
          ) : null}
          {onNavigateBatch ? (
            <Button
              variant="secondary"
              size="md"
              data-testid="today-open-batch-button"
              onClick={onNavigateBatch}
            >
              {isAr ? "فتح وضع التجهيز" : "Open Batch Mode"}
            </Button>
          ) : null}
        </div>
      </div>

      {storageError ? (
        <div className={styles.errorBanner} role="alert" data-testid="today-storage-error">
          {storageError}
        </div>
      ) : null}

      {shiftNotice ? (
        <div className={styles.shiftNoticeBanner} role="status" data-testid="today-shift-notice">
          <p className={styles.shiftNoticeHeadline} dir="auto">
            {isAr
              ? `تم التبديل لطاقة منخفضة (${shiftNotice.replacement_meal.name_ar ?? shiftNotice.replacement_meal.name ?? shiftNotice.replacement_meal.id})`
              : `Low-Battery Swap Active: ${shiftNotice.replacement_meal.name ?? shiftNotice.replacement_meal.id} (+${shiftNotice.marginal_grocery_delta} ${vm.currency})`}
          </p>
          {shiftNotice.shifted_components.length > 0 ? (
            <ul className={styles.shiftNoticeList}>
              {shiftNotice.shifted_components.map((notice) => (
                <li key={notice.component_id} dir="auto">
                  {isAr ? notice.prompt_message_ar : notice.prompt_message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className={styles.cardsGrid} data-testid="today-cards-grid">
        <Card
          as="section"
          surface="elevated"
          padding="lg"
          className={styles.nextAssemblyCard}
          data-testid="today-next-assembly-card"
          title={
            nextMeal
              ? isAr
                ? (nextMeal.entry.meal.name_ar ??
                  nextMeal.entry.meal.name ??
                  nextMeal.entry.meal.id)
                : (nextMeal.entry.meal.name ?? nextMeal.entry.meal.id)
              : isAr
                ? "اكتملت وجبات اليوم الرئيسية"
                : "All Primary Meals Logged Today"
          }
          subtitle={
            nextMeal
              ? isAr
                ? `التجميع التالي (١٠ د أو أقل) · ${nextMeal.entry.meal.slot === "DINNER" ? "عشاء" : nextMeal.entry.meal.slot === "LUNCH" ? "غداء" : "إفطار"}`
                : `Next Assembly <=10m · ${nextMeal.entry.meal.slot}`
              : isAr
                ? "يمكنك تسجيل تحلية اليوم أو الانتقال إلى يوم آخر"
                : "Today's savory slots are checked off — enjoy your planned treat"
          }
          headerAction={
            nextMeal ? (
              <MetricPill
                label={isAr ? "تجميع" : "Assembly"}
                value={String(nextMeal.entry.effective_assembly_min)}
                unit={isAr ? "د" : "min"}
                tone={nextMeal.playabilityStatus === "WORKAROUND_UNLOCKED" ? "amber" : "sage"}
              />
            ) : undefined
          }
        >
          {nextMeal ? (
            <>
              <div className={styles.pillRow}>
                <MetricPill
                  label={isAr ? "بروتين" : "Protein"}
                  value={String(nextMeal.proteinG)}
                  unit={isAr ? "جم" : "g"}
                  tone="sage"
                />
                <MetricPill
                  label={
                    isAr
                      ? nextMeal.entry.meal.dish_count === 1
                        ? "طبق"
                        : "أواني"
                      : nextMeal.entry.meal.dish_count === 1
                        ? "Dish"
                        : "Dishes"
                  }
                  value={String(nextMeal.entry.meal.dish_count)}
                  tone="neutral"
                />
                <MetricPill
                  label={isAr ? "تكلفة" : "Cost"}
                  value={String(nextMeal.consumeCostEgp)}
                  unit={vm.currency}
                  tone="cobalt"
                />
              </div>

              <div className={styles.componentChips}>
                {nextMeal.chips.map((chip) => (
                  <span key={chip.id} className={styles.componentChip} dir="auto">
                    {isAr ? chip.nameAr : chip.name}
                  </span>
                ))}
              </div>

              {nextMeal.workaroundCues.map((cue) => (
                <p key={cue.noteEn} className={styles.workaroundNote} dir="auto">
                  {isAr ? `بديل عملي: ${cue.noteAr}` : `Workaround: ${cue.noteEn}`}
                </p>
              ))}

              <div className={styles.actionRow}>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={busy}
                  data-testid="ate-this-button"
                  onClick={handleAtePrimary}
                >
                  {isAr ? "أكلت هذه الوجبة" : "Ate This"}
                </Button>
                <Button
                  variant="escape"
                  size="lg"
                  disabled={busy}
                  data-testid="low-battery-button"
                  onClick={handleLowBattery}
                >
                  {isAr ? "طاقة منخفضة اليوم" : "Low Battery Today"}
                </Button>
              </div>
            </>
          ) : (
            <p className={styles.completeNote} dir="auto">
              {isAr
                ? `تم تسجيل ${vm.primarySlotsConsumed} من ${vm.primarySlotsTotal} وجبات رئيسية لهذا اليوم.`
                : `Logged ${vm.primarySlotsConsumed} of ${vm.primarySlotsTotal} planned primary meals cleanly with zero manual entry.`}
            </p>
          )}
        </Card>

        <Card
          as="section"
          surface="default"
          padding="md"
          data-testid="today-protein-floor-card"
          title={isAr ? "مؤشر البروتين اليومي" : "Protein Floor Bar"}
          subtitle={
            isAr
              ? "تقدم البروتين المسجل بنقرة واحدة بدون تتبع يدوي"
              : "Neutral daily floor progress from one-tap meal completions"
          }
        >
          <ProgressBar
            label={isAr ? "هدف البروتين اليومي" : "Daily Protein Floor"}
            value={vm.consumedProteinG}
            max={Math.max(1, vm.dailyProteinFloorG)}
            valueText={
              isAr
                ? `${vm.consumedProteinG} / ${vm.dailyProteinFloorG} جم`
                : `${vm.consumedProteinG} / ${vm.dailyProteinFloorG} g`
            }
            tone="sage"
            thresholdPct={100}
            helperText={proteinRemainingText}
          />
          <div className={styles.pillRow}>
            <MetricPill
              label={isAr ? "وجبات مسجلة" : "Checked"}
              value={`${vm.consumedSlotsToday}/${vm.totalSlotsToday}`}
              tone="neutral"
              compact
            />
            <MetricPill
              label={isAr ? "هدف اليوم" : "Floor"}
              value={String(vm.dailyProteinFloorG)}
              unit={isAr ? "جم" : "g"}
              tone="sage"
              compact
            />
          </div>
        </Card>

        <Card
          as="section"
          surface="reward"
          padding="md"
          data-testid="today-dessert-reward-card"
          title={
            dessert
              ? isAr
                ? (dessert.entry.meal.name_ar ?? dessert.entry.meal.name ?? dessert.entry.meal.id)
                : (dessert.entry.meal.name ?? dessert.entry.meal.id)
              : isAr
                ? "تحلية اليوم العالية بالبروتين"
                : "Highlighted Dessert Reward"
          }
          subtitle={
            dessert
              ? dessert.timing === "MORNING"
                ? isAr
                  ? "مكافأة الصباح بدون فرن"
                  : "No-bake morning reward slot"
                : isAr
                  ? "مكافأة المساء بدون فرن"
                  : "No-bake evening reward slot"
              : undefined
          }
          headerAction={
            dessert ? (
              <MetricPill
                label={
                  dessert.timing === "MORNING"
                    ? isAr
                      ? "صباحاً"
                      : "Morning"
                    : isAr
                      ? "مساءً"
                      : "Evening"
                }
                value={String(dessert.kcal)}
                unit={isAr ? "سعرة" : "kcal"}
                tone="dessert"
              />
            ) : undefined
          }
        >
          {dessert ? (
            <>
              <div className={styles.pillRow}>
                <MetricPill
                  label={isAr ? "بروتين" : "Protein"}
                  value={String(dessert.proteinG)}
                  unit={isAr ? "جم" : "g"}
                  tone="dessert"
                />
                <MetricPill
                  label={isAr ? "دهون" : "Fat"}
                  value={String(dessert.fatG)}
                  unit={isAr ? "جم" : "g"}
                  tone="neutral"
                />
                <MetricPill
                  label={isAr ? "تحضير" : "Prep"}
                  value={String(dessert.prepMin)}
                  unit={isAr ? "د" : "min"}
                  tone="sage"
                />
              </div>
              <div className={styles.actionRow}>
                <Button
                  variant={dessert.consumed ? "quiet" : "secondary"}
                  size="md"
                  disabled={busy || dessert.consumed}
                  data-testid="dessert-ate-this-button"
                  onClick={handleAteDessert}
                >
                  {dessert.consumed
                    ? isAr
                      ? "تم الاستمتاع بالتحلية"
                      : "Dessert Logged"
                    : isAr
                      ? "أكلت التحلية"
                      : "Ate This"}
                </Button>
              </div>
            </>
          ) : (
            <p className={styles.completeNote} dir="auto">
              {isAr ? "لا توجد تحلية مجدولة لهذا اليوم." : "No dessert scheduled for this day."}
            </p>
          )}
        </Card>
      </div>
    </main>
  );
}
