import { useEffect, useMemo, useRef, useState } from "react";
import type { LowBatteryShiftResult, MasteryLevel, RecipeMedia } from "food-core";
import type { StoragePort } from "storage-local";
import { Button, Card, Icon, MetricPill } from "../components/index.js";
import { NumericStat } from "../design/NumericStat.js";
import { useTactileAudio } from "../design/useTactileAudio.js";
import {
  buildTodayViewModel,
  ensureRetentionWorkspaceReady,
  getStoragePortKey,
  logMealAteThis,
  triggerTodayLowBatteryRescue,
  type ReadyRetentionWorkspace,
} from "../state/todayBatchModel.js";
import { DishCard } from "./media/DishCard.js";
import styles from "./TodayCommandView.module.css";

export interface TodayCommandViewProps {
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
  readonly onNavigateBatch?: () => void;
  readonly onNavigateCodex?: () => void;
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
 * Strict 3-Card Daily Execution Workbench:
 * 1) Plated Next Assembly (4:3 DishCard, 1:1 Batch Base tiles, 3D Pushable CTA, Low-Battery Escape)
 * 2) Sunken Clay Daily Protein Trough (4 dividers, 80% brass Dessert Unlock notch, isolated NumericStat)
 * 3) Honey-Cream Daily Dessert Reward (cocoa-berry rim, stamp-unlock flip on protein threshold)
 */
export function TodayCommandView({
  storagePort,
  locale,
  onNavigateBatch,
  onNavigateCodex,
}: TodayCommandViewProps) {
  return (
    <TodayCommandSession
      key={getStoragePortKey(storagePort)}
      storagePort={storagePort}
      locale={locale}
      onNavigateBatch={onNavigateBatch}
      onNavigateCodex={onNavigateCodex}
    />
  );
}

function TodayCommandSession({
  storagePort,
  locale,
  onNavigateBatch,
  onNavigateCodex,
}: TodayCommandViewProps) {
  const [readyState, setReadyState] = useState<ReadyRetentionWorkspace | null>(null);
  const [dayIndex, setDayIndex] = useState<number>(() => readInitialDayIndex());
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [shiftNotice, setShiftNotice] = useState<LowBatteryShiftResult | null>(null);
  const [lastProteinGainG, setLastProteinGainG] = useState<number | null>(null);
  const [localMediaOverrides, setLocalMediaOverrides] = useState<
    Readonly<Record<string, RecipeMedia>>
  >({});
  const inFlightRef = useRef(false);
  const audio = useTactileAudio();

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
    const prevPct =
      vmResult && vmResult.ok
        ? (vmResult.value.consumedProteinG / Math.max(1, vmResult.value.dailyProteinFloorG)) * 100
        : 0;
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
      setLastProteinGainG(target.proteinG);
      const nextPct =
        ((vmResult && vmResult.ok ? vmResult.value.consumedProteinG : 0) + target.proteinG) /
        Math.max(1, current.snapshot.profile.daily_protein_floor_g) *
        100;
      if (prevPct < 80 && nextPct >= 80) {
        audio.playCue("dessertUnlock");
      } else {
        audio.playCue("stepComplete");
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
      setLastProteinGainG(dessert.proteinG);
      audio.playCue("dessertUnlock");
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
      audio.playCue("gearToggle");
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

  const proteinPct = Math.min(
    100,
    Math.max(0, Math.round((vm.consumedProteinG / Math.max(1, vm.dailyProteinFloorG)) * 100)),
  );
  const dessertUnlocked = proteinPct >= 80 || Boolean(dessert?.consumed);

  const nextMealMastery: MasteryLevel = nextMeal
    ? ((readyState.masteryMap[nextMeal.entry.meal.id]?.level ??
        readyState.masteryMap[nextMeal.entry.meal.component_ids[0] ?? ""]?.level ??
        1) as MasteryLevel)
    : 1;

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
              setLastProteinGainG(null);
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
          <MetricPill
            label={isAr ? "الموجة" : "Wave"}
            value={dayIndex <= 2 ? (isAr ? "أ" : "A") : isAr ? "ب" : "B"}
            tone="sage"
            compact
          />
          {vm.zenMode ? (
            <MetricPill
              label={isAr ? "نمط الهدوء" : "Zen Mode"}
              value={isAr ? "مفعّل" : "On"}
              tone="sage"
              compact
            />
          ) : null}
          {onNavigateCodex ? (
            <Button
              variant="quiet"
              size="md"
              data-testid="today-open-codex-button"
              onClick={onNavigateCodex}
            >
              {isAr ? "دليل الوصفات" : "Recipe Codex"}
            </Button>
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
        <section className={styles.nextAssemblyCard} data-testid="today-next-assembly-card">
          {nextMeal ? (
            <DishCard
              recipeId={nextMeal.entry.meal.id}
              title={
                isAr
                  ? (nextMeal.entry.meal.name_ar ??
                    nextMeal.entry.meal.name ??
                    nextMeal.entry.meal.id)
                  : (nextMeal.entry.meal.name ?? nextMeal.entry.meal.id)
              }
              prepMin={nextMeal.entry.effective_assembly_min}
              proteinG={nextMeal.proteinG}
              fatG={nextMeal.fatG}
              costEgp={nextMeal.consumeCostEgp}
              currency={vm.currency}
              masteryLevel={nextMealMastery}
              playabilityStatus={nextMeal.playabilityStatus}
              requiredCaps={nextMeal.entry.meal.required_caps ?? []}
              slot={nextMeal.entry.meal.slot}
              media={localMediaOverrides[nextMeal.entry.meal.id] ?? nextMeal.entry.meal.media}
              storage={storagePort}
              lang={locale}
              showCaptureControls={true}
              onPhotoUnlocked={(nextMedia) => {
                audio.playCue("stepComplete");
                setLocalMediaOverrides((prev) => ({
                  ...prev,
                  [nextMeal.entry.meal.id]: nextMedia,
                }));
              }}
            >
              {nextMeal.chips.length > 0 ? (
                <div className={styles.batchBaseShelf} data-testid="today-batch-base-shelf">
                  {nextMeal.chips.map((chip) => (
                    <div key={chip.id} className={styles.batchBaseTile}>
                      <span className={styles.batchBaseRole}>
                        {chip.role === "PROTEIN"
                          ? isAr
                            ? "بروتين"
                            : "BASE"
                          : chip.role === "SAUCE"
                            ? isAr
                              ? "صوص"
                              : "SAUCE"
                            : isAr
                              ? "أساس"
                              : "GRAIN"}
                      </span>
                      <span className={styles.batchBaseName} dir="auto">
                        {isAr ? chip.nameAr : chip.name}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              {nextMeal.workaroundCues.map((cue) => (
                <p key={cue.noteEn} className={styles.workaroundNote} dir="auto">
                  {isAr ? `بديل عملي: ${cue.noteAr}` : `Workaround: ${cue.noteEn}`}
                </p>
              ))}

              <div className={styles.actionRow}>
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={busy}
                  data-testid="ate-this-button"
                  onClick={handleAtePrimary}
                >
                  {isAr ? "أكلت هذه الوجبة" : "Ate This"}
                </Button>
                <div className={styles.escapeWrap}>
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
              </div>
            </DishCard>
          ) : (
            <Card
              as="div"
              surface="elevated"
              padding="lg"
              title={
                isAr ? "اكتملت وجبات اليوم الرئيسية" : "All Primary Meals Logged Today"
              }
              subtitle={
                isAr
                  ? "يمكنك تسجيل تحلية اليوم أو الانتقال إلى يوم آخر"
                  : "Today's savory slots are checked off — enjoy your planned treat"
              }
            >
              <p className={styles.completeNote} dir="auto">
                {isAr
                  ? `تم تسجيل ${vm.primarySlotsConsumed} من ${vm.primarySlotsTotal} وجبات رئيسية لهذا اليوم.`
                  : `Logged ${vm.primarySlotsConsumed} of ${vm.primarySlotsTotal} planned primary meals cleanly with zero manual entry.`}
              </p>
            </Card>
          )}
        </section>

        <Card
          as="section"
          surface="default"
          padding="md"
          data-testid="today-protein-floor-card"
          title={isAr ? "مؤشر البروتين اليومي" : "Daily Protein Trough"}
          subtitle={
            isAr
              ? "أرقام محايدة بنقرة واحدة بدون تتبع يدوي"
              : "Neutral daily floor progress from one-tap meal checkoffs"
          }
        >
          <div className={styles.proteinHeaderRow}>
            <span className={styles.proteinReadout}>
              <NumericStat
                value={vm.consumedProteinG}
                lang={locale}
              />{" "}
              / <NumericStat value={vm.dailyProteinFloorG} unit={isAr ? "جم" : "g"} lang={locale} />
            </span>
            {lastProteinGainG !== null ? (
              <span className={styles.proteinGainPill} data-testid="protein-gain-pill">
                +<NumericStat value={lastProteinGainG} unit={isAr ? "جم" : "g"} lang={locale} />
              </span>
            ) : null}
          </div>

          <div
            className={styles.proteinTrough}
            role="progressbar"
            aria-label={isAr ? "هدف البروتين اليومي" : "Daily Protein Floor"}
            aria-valuemin={0}
            aria-valuemax={Math.max(1, vm.dailyProteinFloorG)}
            aria-valuenow={vm.consumedProteinG}
            data-testid="daily-protein-trough"
          >
            <div className={styles.proteinFill} style={{ inlineSize: `${proteinPct}%` }} />
            <div className={styles.troughDividers} aria-hidden="true">
              <span className={styles.troughSegment} />
              <span className={styles.troughSegment} />
              <span className={styles.troughSegment} />
              <span className={styles.troughSegment} />
            </div>
            <span
              className={styles.dessertNotch}
              data-testid="dessert-unlock-notch"
              aria-hidden="true"
            />
          </div>

          <div className={styles.troughMeta}>
            <span dir="auto">{proteinRemainingText}</span>
            <span dir="auto">
              {isAr ? "فتح التحلية عند 80%" : "Dessert unlock at 80%"}
            </span>
          </div>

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

        <section
          className={styles.dessertFlipStage}
          data-testid="today-dessert-reward-card"
          data-dessert-unlocked={dessertUnlocked ? "true" : "false"}
        >
          <div
            className={
              dessertUnlocked
                ? `${styles.dessertCardInner} ${styles.dessertUnlocked}`
                : styles.dessertCardInner
            }
          >
            <div className={styles.dessertHeader}>
              <div>
                <h2 className={styles.dessertTitle} dir="auto">
                  {dessert
                    ? isAr
                      ? (dessert.entry.meal.name_ar ??
                        dessert.entry.meal.name ??
                        dessert.entry.meal.id)
                      : (dessert.entry.meal.name ?? dessert.entry.meal.id)
                    : isAr
                      ? "تحلية اليوم العالية بالبروتين"
                      : "Highlighted Dessert Reward"}
                </h2>
                {dessert ? (
                  <p className={styles.dessertSubtitle} dir="auto">
                    {dessert.timing === "MORNING"
                      ? isAr
                        ? "مكافأة الصباح بدون فرن"
                        : "No-bake morning reward slot"
                      : isAr
                        ? "مكافأة المساء بدون فرن"
                        : "No-bake evening reward slot"}
                  </p>
                ) : null}
              </div>

              {dessert ? (
                <span className={styles.dessertUnlockChip}>
                  <Icon name="sparkles" size="sm" rtl="never" />
                  <NumericStat value={dessert.kcal} unit={isAr ? "سعرة" : "kcal"} lang={locale} />
                </span>
              ) : null}
            </div>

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
          </div>
        </section>
      </div>
    </main>
  );
}
