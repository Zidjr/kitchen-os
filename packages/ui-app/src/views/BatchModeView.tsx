import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import type { WaveId } from "food-core";
import type { StoragePort } from "storage-local";
import { Button, Card, Icon, MetricPill } from "../components/index.js";
import { NumericStat } from "../design/NumericStat.js";
import { useTactileAudio } from "../design/useTactileAudio.js";
import { useWakeLock } from "../pwa/useWakeLock.js";
import {
  aggregateWaveIngredients,
  buildStepInstructionText,
  computeClockwiseRingOffset,
  deriveDefaultCockpitDensity,
  formatCountdownClock,
  resolveSensoryDonenessCue,
  TIMER_RING_CIRCUMFERENCE,
  TIMER_RING_RADIUS,
  type BurnerTimerState,
  type CockpitDensityMode,
  type ServingsScale,
} from "../state/cookCockpitModel.js";
import {
  buildBatchViewProjection,
  buildWorkspaceExportPayloads,
  completeBatchWaveSession,
  ensureRetentionWorkspaceReady,
  getStoragePortKey,
  restoreWorkspaceFromJson,
  toggleDessertTimingSetting,
  toggleZenModeSetting,
  type BatchStepProjection,
  type ReadyRetentionWorkspace,
} from "../state/todayBatchModel.js";
import styles from "./BatchModeView.module.css";

export interface BatchModeViewProps {
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
}

function playGentleStepChime() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext;
  if (typeof AudioCtx !== "function") return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime ?? 0;
    const tones = [523.25, 659.25];
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.08, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.26);
    });
  } catch {
    // Ignore restricted AudioContext failures in locked browsers
  }
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 500);
}

/**
 * Wake-Locked Cook & Batch Mode Cockpit with large-type guided steps, inline scaled grams,
 * clockwise SVG floating burner timers, single-hotplate sensory doneness drawer,
 * Level 1-3 PRO_CARD mastery condensation, Zen Mode retention, and JSON/MD portability.
 */
export function BatchModeView({ storagePort, locale }: BatchModeViewProps) {
  return (
    <BatchModeSession
      key={getStoragePortKey(storagePort)}
      storagePort={storagePort}
      locale={locale}
    />
  );
}

function BatchModeSession({ storagePort, locale }: BatchModeViewProps) {
  const [readyState, setReadyState] = useState<ReadyRetentionWorkspace | null>(null);
  const [waveId, setWaveId] = useState<WaveId>("WAVE_A");
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [completedStepIds, setCompletedStepIds] = useState<ReadonlySet<string>>(() => new Set());
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [servingsScale, setServingsScale] = useState<ServingsScale>(1);
  const [densityOverride, setDensityOverride] = useState<CockpitDensityMode | null>(null);
  const [sensoryOpen, setSensoryOpen] = useState(false);
  const [struckIngredients, setStruckIngredients] = useState<ReadonlySet<string>>(() => new Set());
  const [timers, setTimers] = useState<readonly BurnerTimerState[]>([]);
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const wakeLock = useWakeLock(true);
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

  const hasRunningTimer = timers.some((t) => t.running && t.remainingSec > 0);

  useEffect(() => {
    if (!hasRunningTimer) return;
    const handle = window.setInterval(() => {
      let newlyFinished = false;
      setTimers((prev) =>
        prev.map((timer) => {
          if (!timer.running || timer.remainingSec <= 0) return timer;
          const nextRemaining = Math.max(0, timer.remainingSec - 1);
          const finishedNow = nextRemaining === 0;
          if (finishedNow) {
            newlyFinished = true;
          }
          return {
            ...timer,
            remainingSec: nextRemaining,
            running: !finishedNow,
            finished: finishedNow || timer.finished,
          };
        }),
      );
      if (newlyFinished && chimeEnabled) {
        audio.playCue("timerBell");
      }
    }, 1000);
    return () => window.clearInterval(handle);
  }, [hasRunningTimer, chimeEnabled, audio]);

  const projectionRes = useMemo(() => {
    if (!readyState) return null;
    return buildBatchViewProjection({
      planRecord: readyState.activePlan,
      waveId,
      snapshot: readyState.snapshot,
      masteryMap: readyState.masteryMap,
      streakState: readyState.streakState,
    });
  }, [readyState, waveId]);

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

  const handleToggleStepDone = (stepId: string) => {
    setCompletedStepIds((prev) => {
      const next = new Set(prev);
      const markingDone = !next.has(stepId);
      if (markingDone) {
        next.add(stepId);
        if (chimeEnabled) {
          playGentleStepChime();
        }
      } else {
        next.delete(stepId);
      }
      return next;
    });
  };

  const handleStartStepTimer = (stepCard: BatchStepProjection) => {
    const totalSec = Math.max(60, Math.round(stepCard.step.duration_min * 60));
    audio.playCue("gearToggle");
    setTimers((prev) => {
      const existing = prev.find((t) => t.id === stepCard.step.step_id);
      if (existing) {
        return prev.map((t) =>
          t.id === stepCard.step.step_id
            ? {
                ...t,
                remainingSec: t.remainingSec === 0 ? t.totalSec : t.remainingSec,
                running: true,
                finished: false,
              }
            : t,
        );
      }
      return [
        ...prev,
        {
          id: stepCard.step.step_id,
          labelEn: stepCard.componentName,
          labelAr: stepCard.componentNameAr,
          totalSec,
          remainingSec: totalSec,
          running: true,
          finished: false,
        },
      ];
    });
  };

  const handleToggleTimerRunning = (timerId: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === timerId
          ? {
              ...t,
              remainingSec: t.remainingSec === 0 ? t.totalSec : t.remainingSec,
              running: !t.running,
              finished: false,
            }
          : t,
      ),
    );
  };

  const handleResetTimer = (timerId: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === timerId
          ? {
              ...t,
              remainingSec: t.totalSec,
              running: false,
              finished: false,
            }
          : t,
      ),
    );
  };

  const handleDismissTimer = (timerId: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== timerId));
  };

  const handleToggleStrikeIngredient = (ingredientId: string) => {
    setStruckIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(ingredientId)) {
        next.delete(ingredientId);
      } else {
        next.add(ingredientId);
      }
      return next;
    });
  };

  const handleCompleteWave = () => {
    if (!projectionRes || !projectionRes.ok) return;
    const compIds = projectionRes.value.timeline.component_ids;
    if (compIds.length === 0) return;

    void runMutation(async () => {
      const res = await completeBatchWaveSession({
        port: storagePort,
        waveId,
        componentIds: compIds,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      if (chimeEnabled) {
        playGentleStepChime();
      }
      setReadyState((prev) =>
        prev
          ? {
              ...prev,
              streakState: res.value.completion.streak_state,
              masteryMap: res.value.masteryMap,
              batchSessions: res.value.batchSessions,
              snapshot: {
                ...prev.snapshot,
                profile: res.value.completion.profile,
              },
            }
          : prev,
      );
      setStatusNotice(
        isAr
          ? `تم تسجيل جلسة التجهيز (${waveId === "WAVE_A" ? "الموجة أ" : "الموجة ب"}) وتحديث مستوى الإتقان`
          : `Completed ${waveId === "WAVE_A" ? "Wave A" : "Wave B"} session; mastery & weekly continuity saved.`,
      );
    });
  };

  const handleToggleZenMode = () => {
    if (!readyState) return;
    const nextZen = !readyState.snapshot.profile.zen_mode_bool;
    void runMutation(async () => {
      const res = await toggleZenModeSetting(storagePort, nextZen);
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
                profile: res.value,
              },
            }
          : prev,
      );
    });
  };

  const handleToggleDessertTiming = () => {
    if (!readyState) return;
    const nextTiming =
      readyState.snapshot.profile.dessert_timing === "MORNING" ? "EVENING" : "MORNING";
    void runMutation(async (current) => {
      const res = await toggleDessertTimingSetting(
        storagePort,
        current.snapshot.profile,
        nextTiming,
      );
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
                profile: res.value,
              },
            }
          : prev,
      );
    });
  };

  const handleExport = (kind: "json" | "markdown") => {
    void runMutation(async () => {
      const res = await buildWorkspaceExportPayloads(storagePort);
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      if (kind === "json") {
        triggerFileDownload(res.value.jsonFilename, res.value.jsonText, "application/json");
        setStatusNotice(
          isAr
            ? `تم تصدير النسخة الاحتياطية: ${res.value.jsonFilename}`
            : `Exported lossless backup: ${res.value.jsonFilename}`,
        );
      } else {
        triggerFileDownload(res.value.markdownFilename, res.value.markdownText, "text/markdown");
        setStatusNotice(
          isAr
            ? `تم تصدير التقرير الثنائي اللغة: ${res.value.markdownFilename}`
            : `Exported bilingual Markdown plan: ${res.value.markdownFilename}`,
        );
      }
    });
  };

  const handleImportJsonFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    void file
      .text()
      .then((text) =>
        runMutation(async () => {
          const res = await restoreWorkspaceFromJson(storagePort, text);
          if (!res.ok) {
            setStorageError(`${res.error.code}: ${res.error.message}`);
            return;
          }
          const ready = await ensureRetentionWorkspaceReady(storagePort);
          if (!ready.ok) {
            setStorageError(`${ready.error.code}: ${ready.error.message}`);
            return;
          }
          setReadyState(ready.value);
          setStatusNotice(
            isAr ? "تمت استعادة مساحة العمل بنجاح" : "Restored workspace snapshot losslessly.",
          );
        }),
      )
      .catch((error: unknown) => {
        setStorageError(error instanceof Error ? error.message : String(error));
      });
  };

  const wakeStatusLabel =
    wakeLock.status === "active"
      ? isAr
        ? "قفل الشاشة نشط — تبقى الشاشة مضاءة أثناء التجهيز"
        : "Wake Lock Active — Screen Stays Awake"
      : wakeLock.status === "released"
        ? isAr
          ? "توقف قفل الشاشة مؤقتاً — المس لاستئناف الإبقاء مضاءً"
          : "Wake Lock Paused — Tap or Return to Resume"
        : isAr
          ? "مانع قفل الشاشة غير متاح — يُرجى إبقاء الشاشة مضاءة يدوياً"
          : "Wake Lock Unavailable — Keep Screen Awake Manually";

  if (!readyState || !projectionRes) {
    return (
      <main className={styles.viewRoot} data-testid="batch-mode-view">
        <div
          className={`${styles.wakeBanner} ${
            wakeLock.status === "active" ? styles.wakeBannerActive : styles.wakeBannerFallback
          }`}
          data-testid="wake-lock-banner"
        >
          <p className={styles.wakeBannerText} dir="auto">
            {wakeStatusLabel}
          </p>
        </div>
        {storageError ? (
          <div className={styles.errorBanner} role="alert" data-testid="batch-storage-error">
            {storageError}
          </div>
        ) : (
          <Card
            surface="inset"
            padding="md"
            title={isAr ? "جاري تحضير وضع التجهيز" : "Preparing Batch Mode"}
          >
            <p className={styles.proSummary} dir="auto">
              {isAr ? "يتم تحميل جدول الموجة..." : "Loading interleaved prep steps..."}
            </p>
          </Card>
        )}
      </main>
    );
  }

  if (!projectionRes.ok) {
    return (
      <main className={styles.viewRoot} data-testid="batch-mode-view">
        <div className={styles.errorBanner} role="alert" data-testid="batch-storage-error">
          {projectionRes.error.code}: {projectionRes.error.message}
        </div>
      </main>
    );
  }

  const proj = projectionRes.value;
  const dualLane = proj.timeline.total_heat_lanes >= 2;
  const defaultDensity = deriveDefaultCockpitDensity(proj.steps);
  const densityMode: CockpitDensityMode = densityOverride ?? defaultDensity;
  const safeStepIndex = Math.min(activeStepIndex, Math.max(0, proj.steps.length - 1));
  const activeStep = proj.steps[safeStepIndex] ?? null;
  const activeSensoryCue = activeStep ? resolveSensoryDonenessCue(activeStep) : null;
  const aggregatedIngredients = aggregateWaveIngredients(proj.steps, servingsScale);

  const handleAdvanceStep = () => {
    if (!activeStep) return;
    if (!completedStepIds.has(activeStep.step.step_id)) {
      handleToggleStepDone(activeStep.step.step_id);
    }
    if (safeStepIndex < proj.steps.length - 1) {
      setActiveStepIndex(safeStepIndex + 1);
      setSensoryOpen(false);
    }
  };

  const renderBurnerHudList = (inRail: boolean) =>
    timers.length > 0 ? (
      <div
        className={inRail ? styles.railTimersList : styles.floatingHudBar}
        data-testid={inRail ? "rail-burner-timers" : "floating-burner-hud"}
        aria-label={isAr ? "مؤقتات الشعلة النشطة" : "Active burner timers"}
      >
        {timers.map((timer) => {
          const offset = computeClockwiseRingOffset(timer.remainingSec, timer.totalSec);
          const label = isAr ? timer.labelAr : timer.labelEn;
          return (
            <div
              key={timer.id}
              className={
                timer.finished ? `${styles.timerCard} ${styles.timerCardDone}` : styles.timerCard
              }
              data-testid={`burner-timer-${timer.id}`}
            >
              <div className={styles.timerRingWrap} aria-hidden="true">
                <svg className={styles.timerRingSvg} viewBox="0 0 40 40">
                  <circle
                    className={styles.timerRingTrack}
                    cx="20"
                    cy="20"
                    r={TIMER_RING_RADIUS}
                    fill="none"
                    strokeWidth="3.5"
                  />
                  <circle
                    className={styles.timerRingFill}
                    cx="20"
                    cy="20"
                    r={TIMER_RING_RADIUS}
                    fill="none"
                    strokeWidth="3.5"
                    strokeDasharray={TIMER_RING_CIRCUMFERENCE}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className={styles.timerMeta}>
                <span className={styles.timerLabel} dir="auto">
                  {label}
                </span>
                <NumericStat
                  kind="timer"
                  value={formatCountdownClock(timer.remainingSec)}
                  className={styles.timerClock}
                />
              </div>
              <div className={styles.timerActions}>
                <button
                  type="button"
                  className={styles.timerIconBtn}
                  data-testid={`timer-toggle-${timer.id}`}
                  aria-label={
                    timer.running
                      ? isAr
                        ? `إيقاف مؤقت ${label}`
                        : `Pause timer for ${label}`
                      : isAr
                        ? `تشغيل مؤقت ${label}`
                        : `Start timer for ${label}`
                  }
                  onClick={() => handleToggleTimerRunning(timer.id)}
                >
                  <Icon name={timer.running ? "pause" : "play"} size="sm" rtl="never" />
                </button>
                <button
                  type="button"
                  className={styles.timerIconBtn}
                  data-testid={`timer-reset-${timer.id}`}
                  aria-label={isAr ? `إعادة ضبط مؤقت ${label}` : `Reset timer for ${label}`}
                  onClick={() => handleResetTimer(timer.id)}
                >
                  <Icon name="rotate-ccw" size="sm" rtl="never" />
                </button>
                <button
                  type="button"
                  className={styles.timerIconBtn}
                  data-testid={`timer-dismiss-${timer.id}`}
                  aria-label={isAr ? `إغلاق مؤقت ${label}` : `Dismiss timer for ${label}`}
                  onClick={() => handleDismissTimer(timer.id)}
                >
                  <Icon name="x" size="sm" rtl="never" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    ) : null;

  return (
    <main className={styles.viewRoot} data-testid="batch-mode-view">
      <div
        className={`${styles.wakeBanner} ${
          wakeLock.status === "active" ? styles.wakeBannerActive : styles.wakeBannerFallback
        }`}
        data-testid="wake-lock-banner"
      >
        <p className={styles.wakeBannerText} dir="auto">
          {wakeStatusLabel}
        </p>
        <div className={styles.wakeBannerControls}>
          {wakeLock.status !== "active" ? (
            <Button
              variant="secondary"
              size="md"
              data-testid="wake-lock-retry-button"
              onClick={() => void wakeLock.requestWakeLock()}
            >
              {isAr ? "إبقاء الشاشة مضاءة" : "Retry Wake Lock"}
            </Button>
          ) : null}
          <Button
            variant={chimeEnabled ? "primary" : "quiet"}
            size="md"
            data-testid="chime-toggle-button"
            aria-pressed={chimeEnabled}
            onClick={() => setChimeEnabled((prev) => !prev)}
          >
            {isAr
              ? chimeEnabled
                ? "نغمة الخطوات: مفعّلة"
                : "نغمة الخطوات: صامت"
              : chimeEnabled
                ? "Step Chime: On"
                : "Step Chime: Off"}
          </Button>
        </div>
      </div>

      {renderBurnerHudList(false)}

      {storageError ? (
        <div className={styles.errorBanner} role="alert" data-testid="batch-storage-error">
          {storageError}
        </div>
      ) : null}

      {statusNotice ? (
        <p
          className={styles.statusBanner}
          role="status"
          data-testid="batch-status-notice"
          dir="auto"
        >
          {statusNotice}
        </p>
      ) : null}

      <div className={styles.cockpitShell}>
        <aside
          className={styles.ingredientRail}
          data-testid="cockpit-ingredient-rail"
          aria-label={isAr ? "قائمة مكونات الموجة الموزونة" : "Scaled wave ingredient checklist"}
        >
          <Card
            as="div"
            surface="elevated"
            padding="md"
            title={isAr ? "مكونات الموجة (اضغط للشطب)" : "Wave Ingredients (Tap to Strike)"}
            subtitle={
              isAr
                ? `كميات موزونة لمضاعف ${servingsScale}x`
                : `Aggregated gram totals scaled to ${servingsScale}x`
            }
          >
            <div className={styles.scaleRow} role="group" aria-label={isAr ? "مضاعف الحصص" : "Batch scale"}>
              {([1, 2, 4] as const).map((factor) => (
                <button
                  key={factor}
                  type="button"
                  className={
                    servingsScale === factor
                      ? `${styles.scaleChip} ${styles.scaleChipActive}`
                      : styles.scaleChip
                  }
                  data-testid={`servings-scale-${factor}`}
                  aria-pressed={servingsScale === factor}
                  onClick={() => setServingsScale(factor)}
                >
                  <NumericStat value={`${factor}x`} />
                </button>
              ))}
            </div>

            <ul className={styles.strikeList}>
              {aggregatedIngredients.map((item) => {
                const struck = struckIngredients.has(item.ingredientId);
                return (
                  <li key={item.ingredientId}>
                    <button
                      type="button"
                      className={
                        struck ? `${styles.strikeRow} ${styles.strikeRowDone}` : styles.strikeRow
                      }
                      data-testid={`rail-ingredient-${item.ingredientId}`}
                      aria-pressed={struck}
                      onClick={() => handleToggleStrikeIngredient(item.ingredientId)}
                    >
                      <span className={styles.strikeCheck} aria-hidden="true">
                        {struck ? <Icon name="check" size="sm" rtl="never" /> : null}
                      </span>
                      <span className={styles.strikeName} dir="auto">
                        {isAr ? item.nameAr : item.nameEn}
                      </span>
                      <NumericStat
                        value={item.scaledGrams}
                        unit={isAr ? "جم" : "g"}
                        className={styles.strikeGrams}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>

            {renderBurnerHudList(true)}
          </Card>
        </aside>

        <div className={styles.cockpitMain}>
          <Card
            as="section"
            surface="elevated"
            padding="lg"
            title={isAr ? "منصة الطهي النشطة" : "Active Cook & Batch Stage"}
            subtitle={
              isAr
                ? "خطوات كبيرة مع الجرامات المدمجة ومؤقت الشعلة بدون تمرير"
                : "Large-type single-hotplate steps with inline scaled grams and one-tap burner timers"
            }
            headerAction={
              <button
                type="button"
                className={styles.densityPill}
                data-testid="cockpit-density-toggle"
                aria-pressed={densityMode === "PRO"}
                onClick={() => setDensityOverride(densityMode === "GUIDED" ? "PRO" : "GUIDED")}
              >
                {densityMode === "PRO"
                  ? isAr
                    ? "الوضع: Pro Card (اضغط للموجّه)"
                    : "Mode: Pro Card (Switch to Guided)"
                  : isAr
                    ? "الوضع: موجّه (اضغط لـ Pro)"
                    : "Mode: Guided (Switch to Pro)"}
              </button>
            }
          >
            {densityMode === "PRO" ? (
              <div className={styles.chefsTicket} data-testid="pro-card-chefs-ticket">
                <div className={styles.ticketHeader}>
                  <span className={styles.ticketBadge}>
                    {isAr ? "تذكرة الشيف المختصرة · PRO_CARD" : "Mastered Pro Card · Chef's Ticket"}
                  </span>
                  <span className={styles.ticketMeta}>
                    <NumericStat
                      value={proj.timeline.total_wall_clock_min}
                      unit={isAr ? "د" : "min"}
                    />
                  </span>
                </div>
                <ol className={styles.ticketList}>
                  {proj.steps.map((card, idx) => {
                    const done = completedStepIds.has(card.step.step_id);
                    const cue = resolveSensoryDonenessCue(card);
                    return (
                      <li
                        key={card.step.step_id}
                        className={done ? `${styles.ticketRow} ${styles.ticketRowDone}` : styles.ticketRow}
                      >
                        <div className={styles.ticketRowTop}>
                          <span className={styles.ticketStepNum}>
                            <NumericStat value={idx + 1} />
                          </span>
                          <span className={styles.ticketCompName} dir="auto">
                            {isAr ? card.componentNameAr : card.componentName}
                          </span>
                          <button
                            type="button"
                            className={styles.inlineTimerChip}
                            data-testid={`ticket-timer-${card.step.step_id}`}
                            onClick={() => handleStartStepTimer(card)}
                          >
                            <Icon name="clock" size="sm" rtl="never" />
                            <NumericStat
                              value={card.step.duration_min}
                              unit={isAr ? "د" : "min"}
                            />
                          </button>
                        </div>
                        <div className={styles.ticketMetaLine}>
                          <span className={styles.heatDialCompact}>
                            {isAr ? cue.heatDialAr : cue.heatDialEn}
                          </span>
                          <div className={styles.inlineGramsRow}>
                            {card.ingredientLines.map((line) => (
                              <span key={line.ingredientId} className={styles.inlineGramPill}>
                                <span dir="auto">{isAr ? line.nameAr : line.name}</span>{" "}
                                <NumericStat
                                  value={Math.round(line.gramsPerServing * servingsScale)}
                                  unit={isAr ? "جم" : "g"}
                                />
                              </span>
                            ))}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : activeStep && activeSensoryCue ? (
              <div className={styles.guidedStage} data-testid="cockpit-active-stage">
                <div className={styles.stageMetaRow}>
                  <span className={styles.stepProgressTag}>
                    {isAr ? "الخطوة" : "Step"}{" "}
                    <NumericStat value={`${safeStepIndex + 1}/${proj.steps.length}`} />
                  </span>
                  <span className={styles.heatDialPill} data-testid="heat-dial-pill">
                    <Icon name="flame" size="sm" rtl="never" />
                    <span>{isAr ? activeSensoryCue.heatDialAr : activeSensoryCue.heatDialEn}</span>
                  </span>
                  <button
                    type="button"
                    className={styles.inlineTimerChip}
                    data-testid={`inline-timer-chip-${activeStep.step.step_id}`}
                    onClick={() => handleStartStepTimer(activeStep)}
                  >
                    <Icon name="clock" size="sm" rtl="never" />
                    <span>{isAr ? "شغّل المؤقت:" : "Start Timer:"}</span>
                    <NumericStat
                      value={activeStep.step.duration_min}
                      unit={isAr ? "د" : "min"}
                    />
                  </button>
                </div>

                <h2 className={styles.stageHeading} dir="auto">
                  {isAr ? activeStep.componentNameAr : activeStep.componentName}
                </h2>

                <p className={styles.cookStepCopy} dir="auto" data-testid="cockpit-step-instruction">
                  {buildStepInstructionText(activeStep, servingsScale, locale)}
                </p>

                {activeStep.ingredientLines.length > 0 ? (
                  <div className={styles.inlineGramsBlock}>
                    <span className={styles.inlineGramsHeading}>
                      {isAr ? "المقادير المدمجة لهذه الخطوة:" : "Inline Scaled Grams (Zero Scroll-Back):"}
                    </span>
                    <div className={styles.inlineGramsRow} data-testid="inline-grams-row">
                      {activeStep.ingredientLines.map((line) => (
                        <span
                          key={line.ingredientId}
                          className={styles.inlineGramPill}
                          data-testid={`inline-gram-pill-${line.ingredientId}`}
                        >
                          <span dir="auto">{isAr ? line.nameAr : line.name}</span>{" "}
                          <NumericStat
                            value={Math.round(line.gramsPerServing * servingsScale)}
                            unit={isAr ? "جم" : "g"}
                          />
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className={styles.sensoryAccordion}>
                  <button
                    type="button"
                    className={styles.sensoryToggle}
                    data-testid="sensory-doneness-toggle"
                    aria-expanded={sensoryOpen}
                    onClick={() => setSensoryOpen((prev) => !prev)}
                  >
                    <span className={styles.sensoryToggleLabel}>
                      <Icon name="info" size="sm" rtl="never" />
                      <span>
                        {isAr ? "ما الذي تبحث عنه؟ (علامات النضج)" : "What to Look For (Sensory Doneness)"}
                      </span>
                    </span>
                    <Icon name="chevron-right" size="sm" rtl="mirror" />
                  </button>

                  {sensoryOpen ? (
                    <div className={styles.sensoryPanel} data-testid="sensory-doneness-panel">
                      <p className={styles.sensoryLine} dir="auto">
                        <strong>{isAr ? "الشكل: " : "Visual: "}</strong>
                        {isAr ? activeSensoryCue.visualAr : activeSensoryCue.visualEn}
                      </p>
                      <p className={styles.sensoryLine} dir="auto">
                        <strong>{isAr ? "الرائحة والقوام: " : "Aroma & Texture: "}</strong>
                        {isAr ? activeSensoryCue.aromaTextureAr : activeSensoryCue.aromaTextureEn}
                      </p>
                      <p className={styles.sensoryLine} dir="auto">
                        <strong>{isAr ? "نصيحة الشعلة الواحدة: " : "Single-Hotplate Cue: "}</strong>
                        {isAr ? activeSensoryCue.safetyTipAr : activeSensoryCue.safetyTipEn}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className={styles.thumbFooterBar} data-testid="cockpit-thumb-footer">
                  <button
                    type="button"
                    className={styles.prevStepButton}
                    data-testid="cockpit-prev-button"
                    disabled={safeStepIndex === 0}
                    aria-label={isAr ? "الخطوة السابقة" : "Previous step"}
                    onClick={() => {
                      setActiveStepIndex((prev) => Math.max(0, prev - 1));
                      setSensoryOpen(false);
                    }}
                  >
                    <Icon name="chevron-left" rtl="mirror" />
                  </button>

                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    data-testid="cockpit-next-button"
                    onClick={handleAdvanceStep}
                  >
                    {safeStepIndex < proj.steps.length - 1
                      ? isAr
                        ? "إنهاء الخطوة والانتقال للتالية"
                        : "Done · Next Step"
                      : isAr
                        ? "إنهاء آخر خطوة في الموجة"
                        : "Finish Final Step"}
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>

          <Card
            as="section"
            surface="inset"
            padding="md"
            title={isAr ? "جدول التجهيز المتداخل" : "Interleaved Batch Cockpit"}
            subtitle={
              isAr
                ? "المهمة الأطول أولاً مع استغلال وقت التسوية بدون حرارة"
                : "Worst Task First scheduling interleaving zero-heat steps inside passive simmer windows"
            }
          >
            <div className={styles.controlBar}>
              <div className={styles.actionRow}>
                <Button
                  variant={waveId === "WAVE_A" ? "primary" : "quiet"}
                  size="md"
                  data-testid="batch-wave-a-button"
                  onClick={() => {
                    setWaveId("WAVE_A");
                    setCompletedStepIds(new Set());
                    setActiveStepIndex(0);
                    setDensityOverride(null);
                  }}
                >
                  {isAr ? "الموجة أ (الأيام ١–٣)" : "Wave A (Days 1–3)"}
                </Button>
                <Button
                  variant={waveId === "WAVE_B" ? "primary" : "quiet"}
                  size="md"
                  data-testid="batch-wave-b-button"
                  onClick={() => {
                    setWaveId("WAVE_B");
                    setCompletedStepIds(new Set());
                    setActiveStepIndex(0);
                    setDensityOverride(null);
                  }}
                >
                  {isAr ? "الموجة ب (الأيام ٤–٧)" : "Wave B (Days 4–7)"}
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  disabled={busy || proj.timeline.component_ids.length === 0}
                  data-testid="complete-wave-button"
                  onClick={handleCompleteWave}
                >
                  {isAr ? "إنهاء جلسة التجهيز" : "Complete Wave Session"}
                </Button>
              </div>

              <div className={styles.pillRow}>
                <MetricPill
                  label={isAr ? "الزمن الفعلي" : "Wall Clock"}
                  value={String(proj.timeline.total_wall_clock_min)}
                  unit={isAr ? "د" : "min"}
                  tone="sage"
                />
                <MetricPill
                  label={isAr ? "توفير بالتداخل" : "Time Saved"}
                  value={String(proj.timeline.interleaved_time_saved_min)}
                  unit={isAr ? "د" : "min"}
                  tone="cobalt"
                />
                <MetricPill
                  label={isAr ? "مسارات الحرارة" : "Heat Lanes"}
                  value={String(proj.timeline.total_heat_lanes)}
                  tone="neutral"
                />
                {proj.retention.hide_streak_counters ? (
                  <MetricPill
                    data-testid="zen-mode-badge"
                    label={isAr ? "الاستمرارية" : "Zen Mode"}
                    value={isAr ? "هادئ" : "Active"}
                    tone="sage"
                  />
                ) : (
                  <>
                    <MetricPill
                      data-testid="batch-streak-pill"
                      label={isAr ? "أسابيع الاستمرار" : "Prep Streak"}
                      value={String(proj.retention.visible_streak_weeks ?? 0)}
                      unit={isAr ? "أسبوع" : "wks"}
                      tone="terracotta"
                    />
                    <MetricPill
                      label={isAr ? "إعفاء شهري" : "Monthly Freeze"}
                      value={String(proj.retention.visible_freezes_remaining ?? 0)}
                      tone="amber"
                    />
                  </>
                )}
              </div>

              <div className={styles.actionRow}>
                <Button
                  variant={proj.retention.zen_mode ? "primary" : "secondary"}
                  size="md"
                  disabled={busy}
                  data-testid="zen-mode-toggle"
                  aria-pressed={proj.retention.zen_mode}
                  onClick={handleToggleZenMode}
                >
                  {proj.retention.zen_mode
                    ? isAr
                      ? "نمط الهدوء: مفعّل (إخفاء العدادات)"
                      : "Zen Mode: On (Counters Hidden)"
                    : isAr
                      ? "نمط الهدوء: متوقف"
                      : "Zen Mode: Off"}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  disabled={busy}
                  data-testid="dessert-timing-toggle"
                  onClick={handleToggleDessertTiming}
                >
                  {proj.dessertTiming === "MORNING"
                    ? isAr
                      ? "توقيت التحلية: صباحاً"
                      : "Dessert Timing: Morning"
                    : isAr
                      ? "توقيت التحلية: مساءً"
                      : "Dessert Timing: Evening"}
                </Button>
              </div>
            </div>
          </Card>

          <div
            className={dualLane ? styles.stepsGridDual : styles.stepsGridSingle}
            data-testid="batch-steps-grid"
          >
            {proj.steps.map((item, idx) => {
              const isDone = completedStepIds.has(item.step.step_id);
              const masteryTone =
                item.mastery.card_mode === "PRO_CARD"
                  ? "sage"
                  : item.mastery.card_mode === "ASSISTED_QUICK"
                    ? "cobalt"
                    : "neutral";
              const masteryLabel =
                item.mastery.card_mode === "PRO_CARD"
                  ? isAr
                    ? "PRO_CARD متقن"
                    : "PRO_CARD Mastered"
                  : item.mastery.card_mode === "ASSISTED_QUICK"
                    ? isAr
                      ? "مستوى ٢ سريع"
                      : "Level 2 Quick"
                    : isAr
                      ? "مستوى ١ موجّه"
                      : "Level 1 Guided";
              const kindLabel =
                item.step.kind === "ZERO_HEAT_PREP"
                  ? isAr
                    ? "تجهيز بدون حرارة"
                    : "Zero-Heat Interleave"
                  : item.step.kind === "PASSIVE_SIMMER"
                    ? isAr
                      ? "تسوية هادئة"
                      : "Passive Simmer"
                    : isAr
                      ? "تحضير وحرارة مباشرة"
                      : "Active Heat";

              return (
                <Card
                  key={item.step.step_id}
                  as="article"
                  surface={isDone ? "inset" : item.isProCard ? "default" : "elevated"}
                  padding="md"
                  data-testid={`batch-step-card-${item.step.component_id}`}
                  title={isAr ? item.componentNameAr : item.componentName}
                  subtitle={`${kindLabel} · ${item.step.start_min}–${item.step.end_min} ${isAr ? "د" : "min"}`}
                  headerAction={
                    <MetricPill
                      label={masteryLabel}
                      value={`${item.mastery.cook_count}`}
                      unit={isAr ? "طهي" : "x"}
                      tone={masteryTone}
                    />
                  }
                >
                  <div className={styles.pillRow}>
                    <MetricPill
                      label={isAr ? "المدة" : "Duration"}
                      value={String(item.step.duration_min)}
                      unit={isAr ? "د" : "min"}
                      tone="neutral"
                      compact
                    />
                    {item.step.heat_lane_index !== null ? (
                      <MetricPill
                        label={isAr ? "شعلة" : "Lane"}
                        value={String(item.step.heat_lane_index + 1)}
                        tone="terracotta"
                        compact
                      />
                    ) : null}
                    <MetricPill
                      label={isAr ? "أواني" : "Dishes"}
                      value={String(item.step.dish_count)}
                      tone="neutral"
                      compact
                    />
                  </div>

                  {item.interleavedInsideName ? (
                    <p className={styles.proSummary} dir="auto">
                      {isAr
                        ? `ينفّذ أثناء تسوية: ${item.interleavedInsideNameAr ?? item.interleavedInsideName}`
                        : `Interleave inside simmer window of: ${item.interleavedInsideName}`}
                    </p>
                  ) : null}

                  {item.isProCard ? (
                    <p
                      className={styles.proSummary}
                      dir="auto"
                      data-testid={`pro-card-summary-${item.step.component_id}`}
                    >
                      {isAr
                        ? `ملخص المحترفين: ${item.totalStepMin} د · ${item.ingredientLines.map((l) => `${l.nameAr} ${Math.round(l.gramsPerServing * servingsScale)} جم`).join("، ")}`
                        : `PRO_CARD summary: ${item.totalStepMin} min total · ${item.ingredientLines.map((l) => `${l.name} (${Math.round(l.gramsPerServing * servingsScale)}g)`).join(", ")}`}
                    </p>
                  ) : (
                    <>
                      {item.workaroundCues.map((cue) => (
                        <p key={cue.noteEn} className={styles.workaroundNote} dir="auto">
                          {isAr ? `البديل: ${cue.noteAr}` : `Workaround: ${cue.noteEn}`}
                        </p>
                      ))}
                      {item.ingredientLines.length > 0 ? (
                        <ul className={styles.ingredientList}>
                          {item.ingredientLines.map((line) => (
                            <li key={line.ingredientId} dir="auto">
                              {isAr
                                ? `${line.nameAr}: ${Math.round(line.gramsPerServing * servingsScale)} جم`
                                : `${line.name}: ${Math.round(line.gramsPerServing * servingsScale)} g`}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </>
                  )}

                  <div className={styles.actionRow}>
                    <Button
                      variant={isDone ? "primary" : "secondary"}
                      size="md"
                      data-testid={`step-done-toggle-${idx}`}
                      aria-pressed={isDone}
                      onClick={() => handleToggleStepDone(item.step.step_id)}
                    >
                      {isDone
                        ? isAr
                          ? "تمت الخطوة"
                          : "Step Done"
                        : isAr
                          ? "إنهاء الخطوة"
                          : "Mark Step Done"}
                    </Button>
                    <button
                      type="button"
                      className={styles.inlineTimerChip}
                      onClick={() => handleStartStepTimer(item)}
                    >
                      <Icon name="clock" size="sm" rtl="never" />
                      <NumericStat
                        value={item.step.duration_min}
                        unit={isAr ? "د" : "min"}
                      />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card
            as="section"
            surface="default"
            padding="md"
            title={isAr ? "النسخ الاحتياطي وتصدير البيانات" : "Backup & Lossless Portability"}
            subtitle={
              isAr
                ? "ملكية كاملة للبيانات بدون اتصال أو سحابة"
                : "Local-first JSON snapshot & bilingual Markdown export"
            }
          >
            <div className={styles.actionRow}>
              <Button
                variant="secondary"
                size="md"
                disabled={busy}
                data-testid="export-json-button"
                onClick={() => handleExport("json")}
              >
                {isAr ? "تصدير نسخة JSON" : "Export JSON Backup"}
              </Button>
              <Button
                variant="secondary"
                size="md"
                disabled={busy}
                data-testid="export-markdown-button"
                onClick={() => handleExport("markdown")}
              >
                {isAr ? "تصدير خطة Markdown" : "Export Markdown Plan"}
              </Button>
              <label className={styles.fileRestoreLabel}>
                {isAr ? "استعادة من JSON" : "Restore JSON"}
                <input
                  type="file"
                  accept=".json,application/json"
                  className={styles.fileRestoreInput}
                  data-testid="import-json-input"
                  onChange={handleImportJsonFile}
                />
              </label>
            </div>
          </Card>
        </div>
      </div>
    </main>
  );
}
