import { useEffect, useMemo, useRef, useState } from "react";
import type {
  AssemblyMeal,
  BatchComponent,
  LowBatteryShiftResult,
  MasteryLevel,
  MealSlot,
  RecipeMedia,
  ScheduledMealEntry,
} from "food-core";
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
import { persistRecipeMediaUpdate } from "../storage/workspaceStorage.js";
import {
  commitMealSwap,
  getFallbackCompatibleSwapsForSlot,
  getRankedMealSwapsForSlot,
} from "../state/weeklyPlannerModel.js";
import { MealSwapDrawer } from "./MealSwapDrawer.js";
import { deriveFridgeBaseItems, loadFridgeBaseStates } from "./QuickInventorySection.js";
import {
  buildComponentDetailTarget,
  buildMealDetailTarget,
  RecipeDetailDrawer,
  type RecipeDetailTarget,
} from "./RecipeDetailDrawer.js";
import { DishCard } from "./media/DishCard.js";
import { RecipePlateMedia } from "./media/RecipePlateMedia.js";
import styles from "./TodayCommandView.module.css";

export interface TodayCommandViewProps {
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
  readonly onNavigateBatch?: () => void;
  readonly onNavigateCodex?: () => void;
  readonly onNavigatePlanner?: () => void;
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

function localizeSlotShort(slot: MealSlot, isAr: boolean): string {
  if (isAr) {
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

/**
 * Daily Execution Workbench:
 * Balanced 2-column desktop layout (strictly 3 direct grid children):
 * 1) Left column: Plated Next Meal (clickable 4:3 DishCard + Prep Base chips + Remaining Meals today)
 * 2) Right top: Sunken Clay Daily Protein Goal Trough
 * 3) Right bottom stack: Daily Sweet Treat Reward Card (clickable) + Fridge Prepped Bases (clickable)
 */
export function TodayCommandView({
  storagePort,
  locale,
  onNavigateBatch,
  onNavigateCodex,
  onNavigatePlanner,
}: TodayCommandViewProps) {
  return (
    <TodayCommandSession
      key={getStoragePortKey(storagePort)}
      storagePort={storagePort}
      locale={locale}
      onNavigateBatch={onNavigateBatch}
      onNavigateCodex={onNavigateCodex}
      onNavigatePlanner={onNavigatePlanner}
    />
  );
}

function TodayCommandSession({
  storagePort,
  locale,
  onNavigateBatch,
  onNavigateCodex,
  onNavigatePlanner,
}: TodayCommandViewProps) {
  const [readyState, setReadyState] = useState<ReadyRetentionWorkspace | null>(null);
  const [dayIndex, setDayIndex] = useState<number>(() => readInitialDayIndex());
  const [swapSlot, setSwapSlot] = useState<MealSlot | null>(null);
  const [inspectedRecipe, setInspectedRecipe] = useState<RecipeDetailTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [shiftNotice, setShiftNotice] = useState<LowBatteryShiftResult | null>(null);
  const [swapNotice, setSwapNotice] = useState<string | null>(null);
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

  const componentsById = useMemo(
    () => new Map(readyState?.snapshot.components.map((c) => [c.id, c]) ?? []),
    [readyState],
  );

  const mealsById = useMemo(
    () => new Map(readyState?.snapshot.meals.map((m) => [m.id, m]) ?? []),
    [readyState],
  );

  const ingredientsById = useMemo(
    () => new Map(readyState?.snapshot.ingredients.map((i) => [i.id, i]) ?? []),
    [readyState],
  );

  const fridgeBases = useMemo(() => {
    if (!readyState) return [];
    const savedStates = loadFridgeBaseStates(readyState.activePlan.week_key);
    return deriveFridgeBaseItems(readyState.activePlan.plan, componentsById, savedStates);
  }, [readyState, componentsById]);

  const handleRecipePhotoUnlocked = (recipeId: string, nextMedia: RecipeMedia) => {
    setLocalMediaOverrides((prev) => ({ ...prev, [recipeId]: nextMedia }));
    const current = readyState;
    if (!current) return;
    void persistRecipeMediaUpdate({
      port: storagePort,
      snapshot: current.snapshot,
      recipeId,
      nextMedia,
    }).then((res) => {
      if (!res.ok) return;
      const nextSnap = res.value;
      setReadyState((prev) =>
        prev
          ? {
              ...prev,
              snapshot: nextSnap,
              activePlan: nextSnap.activePlan ?? prev.activePlan,
            }
          : prev,
      );
    });
  };

  const openMealDetail = (meal: AssemblyMeal) => {
    if (!readyState) return;
    const liveMeal = mealsById.get(meal.id) ?? meal;
    setInspectedRecipe(
      buildMealDetailTarget({
        meal: liveMeal,
        componentsById,
        ingredientsById,
        currency: readyState.snapshot.profile.currency,
        mediaOverride: localMediaOverrides[liveMeal.id],
      }),
    );
  };

  const openComponentDetail = (comp: BatchComponent | undefined) => {
    if (!comp) return;
    setInspectedRecipe(
      buildComponentDetailTarget({
        component: comp,
        ingredientsById,
        mediaOverride: localMediaOverrides[comp.id],
      }),
    );
  };

  const swapDrawerState = useMemo(() => {
    if (!swapSlot || !readyState) {
      return {
        targetEntry: null,
        candidates: [] as const,
        fallbackCandidates: [] as const,
      };
    }
    const found = readyState.activePlan.plan.entries.find(
      (e) => e.day_index === dayIndex && e.meal.slot === swapSlot,
    );
    if (!found) {
      return {
        targetEntry: null,
        candidates: [] as const,
        fallbackCandidates: [] as const,
      };
    }
    const targetEntry: ScheduledMealEntry = {
      day_index: found.day_index,
      meal: mealsById.get(found.meal.id) ?? found.meal,
    };
    const rankedRes = getRankedMealSwapsForSlot({
      snapshot: readyState.snapshot,
      activePlan: readyState.activePlan,
      dayIndex,
      slot: swapSlot,
    });
    const strictCandidates = rankedRes.ok ? rankedRes.value : [];
    const excludeIds = new Set(strictCandidates.map((c) => c.candidate.meal.id));
    const fallbackCandidates = getFallbackCompatibleSwapsForSlot({
      snapshot: readyState.snapshot,
      activePlan: readyState.activePlan,
      dayIndex,
      slot: swapSlot,
      excludeMealIds: excludeIds,
    });
    return {
      targetEntry,
      candidates: strictCandidates,
      fallbackCandidates,
    };
  }, [swapSlot, readyState, dayIndex, mealsById]);

  const runMutation = async (task: (current: ReadyRetentionWorkspace) => Promise<void>) => {
    const current = readyState;
    if (!current || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setStorageError(null);
    setSwapNotice(null);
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
        (((vmResult && vmResult.ok ? vmResult.value.consumedProteinG : 0) + target.proteinG) /
          Math.max(1, current.snapshot.profile.daily_protein_floor_g)) *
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

  const handleApplyTodaySwap = (replacementMealId: string, relaxed = false) => {
    const activeSlot = swapSlot;
    if (!activeSlot) return;

    void runMutation(async (current) => {
      const res = await commitMealSwap({
        port: storagePort,
        snapshot: current.snapshot,
        activePlan: current.activePlan,
        dayIndex,
        slot: activeSlot,
        replacementMealId,
        allowRelaxedConstraints: relaxed,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      audio.playCue("stepComplete");
      setSwapSlot(null);
      setReadyState((prev) =>
        prev
          ? {
              ...prev,
              activePlan: res.value,
              snapshot: {
                ...prev.snapshot,
                activePlan: res.value,
              },
            }
          : prev,
      );
      setSwapNotice(
        isAr
          ? "تم تبديل الوجبة وتحديث خطة الأسبوع وقائمة المشتريات."
          : "Meal swapped — Today, weekly macros, and grocery list updated.",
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
          <Card surface="inset" padding="md" title={isAr ? "جاري تجهيز يومك" : "Loading Today"}>
            <p className={styles.completeNote} dir="auto">
              {isAr ? "بنجهّز وجبات اليوم من جهازك..." : "Loading your planned meals..."}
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
  const currencyUnit = isAr && vm.currency === "EGP" ? "ج.م" : vm.currency;

  const otherDayMeals = readyState.activePlan.plan.entries
    .filter(
      (entry) =>
        entry.day_index === dayIndex &&
        entry.meal.slot !== "DESSERT" &&
        entry.meal.id !== nextMeal?.entry.meal.id,
    )
    .map((entry) => {
      const liveMeal = mealsById.get(entry.meal.id);
      return liveMeal ? { ...entry, meal: liveMeal } : entry;
    });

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
      ? `باقي ${vm.remainingProteinToFloorG} جم على هدف اليوم · المخطط ${vm.plannedProteinG} جم`
      : `حققت هدف البروتين اليومي · المخطط ${vm.plannedProteinG} جم`
    : vm.remainingProteinToFloorG > 0
      ? `${vm.remainingProteinToFloorG} g left to daily goal · Planned ${vm.plannedProteinG} g`
      : `Daily protein goal reached · Planned ${vm.plannedProteinG} g`;

  return (
    <main className={styles.viewRoot} data-testid="today-command-view">
      <div className={styles.commandToolbar}>
        <div className={styles.dayControlGroup}>
          <label htmlFor="today-day-select" className={styles.dayLabel} dir="auto">
            {isAr ? "اليوم" : "Active Day"}
          </label>
          <select
            id="today-day-select"
            data-testid="today-day-select"
            className={styles.daySelect}
            value={dayIndex}
            onChange={(e) => {
              setDayIndex(Number(e.target.value));
              setShiftNotice(null);
              setSwapNotice(null);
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
            label={isAr ? "نشطة" : "Active"}
            value={dayIndex <= 2 ? (isAr ? "الموجة أ" : "Wave A") : isAr ? "الموجة ب" : "Wave B"}
            tone="sage"
            compact
          />
          {vm.zenMode ? (
            <MetricPill
              label={isAr ? "وضع الهدوء" : "Zen Mode"}
              value={isAr ? "شغّال" : "On"}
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
              {isAr ? "الوصفات" : "Recipes"}
            </Button>
          ) : null}
          {onNavigateBatch ? (
            <Button
              variant="secondary"
              size="md"
              data-testid="today-open-batch-button"
              onClick={onNavigateBatch}
            >
              {isAr ? "وضع الطبخ" : "Cook Mode"}
            </Button>
          ) : null}
        </div>
      </div>

      {storageError && !swapSlot ? (
        <div className={styles.errorBanner} role="alert" data-testid="today-storage-error">
          {storageError}
        </div>
      ) : null}

      {swapNotice ? (
        <div className={styles.swapNoticeBanner} role="status" data-testid="today-swap-notice">
          <p className={styles.swapNoticeText} dir="auto">
            {swapNotice}
          </p>
        </div>
      ) : null}

      {shiftNotice ? (
        <div className={styles.shiftNoticeBanner} role="status" data-testid="today-shift-notice">
          <p className={styles.shiftNoticeHeadline} dir="auto">
            {isAr
              ? `تم التبديل لوجبة 5 دقايق (${shiftNotice.replacement_meal.name_ar ?? shiftNotice.replacement_meal.name ?? shiftNotice.replacement_meal.id})`
              : `5-Min Meal Active: ${shiftNotice.replacement_meal.name ?? shiftNotice.replacement_meal.id} (+${shiftNotice.marginal_grocery_delta} ${vm.currency})`}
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
              onOpenDetails={() => openMealDetail(nextMeal.entry.meal)}
              onPhotoUnlocked={(nextMedia) => {
                audio.playCue("stepComplete");
                handleRecipePhotoUnlocked(nextMeal.entry.meal.id, nextMedia);
              }}
            >
              {nextMeal.chips.length > 0 ? (
                <div className={styles.batchBaseShelf} data-testid="today-batch-base-shelf">
                  {nextMeal.chips.map((chip) => {
                    const linkedComp = componentsById.get(chip.id);
                    const compTitle = isAr ? chip.nameAr : chip.name;
                    const compMedia = localMediaOverrides[chip.id] ?? linkedComp?.media;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        className={styles.batchBaseTile}
                        onClick={() => openComponentDetail(linkedComp)}
                      >
                        <span
                          className={styles.batchBaseThumb}
                          data-testid={`today-batch-thumb-${chip.id}`}
                        >
                          <RecipePlateMedia
                            recipeId={chip.id}
                            title={compTitle}
                            media={compMedia}
                            storage={storagePort}
                            lang={locale}
                            role={chip.role}
                            requiredCaps={linkedComp?.required_caps}
                            hideBlueprintStamp={true}
                            variant="square"
                          />
                        </span>
                        <span className={styles.batchBaseCopy}>
                          <span className={styles.batchBaseRole}>
                            {chip.role === "PROTEIN"
                              ? isAr
                                ? "تحضير مسبق"
                                : "PREP BASE"
                              : chip.role === "SAUCE"
                                ? isAr
                                  ? "صوص"
                                  : "SAUCE"
                                : isAr
                                  ? "أساس"
                                  : "SIDE"}
                          </span>
                          <span className={styles.batchBaseName} dir="auto">
                            {compTitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {nextMeal.workaroundCues.map((cue) => (
                <p key={cue.noteEn} className={styles.workaroundNote} dir="auto">
                  {isAr ? `طريقة بديلة على الطاسة: ${cue.noteAr}` : `Stovetop tip: ${cue.noteEn}`}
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
                  {isAr ? "أكلت الوجبة دي" : "Ate This"}
                </Button>

                <div className={styles.secondaryActionPair}>
                  <Button
                    variant="secondary"
                    size="md"
                    fullWidth
                    disabled={busy}
                    data-testid="today-swap-meal-button"
                    onClick={() => {
                      setStorageError(null);
                      setSwapSlot(nextMeal.entry.meal.slot);
                    }}
                  >
                    {isAr ? "تبديل الوجبة" : "Swap Meal"}
                  </Button>

                  {onNavigateBatch ? (
                    <Button
                      variant="secondary"
                      size="md"
                      fullWidth
                      disabled={busy}
                      data-testid="today-start-cook-button"
                      onClick={onNavigateBatch}
                    >
                      <Icon name="chef-hat" size="sm" rtl="never" />
                      <span>{isAr ? "ابدأ الطبخ" : "Start Cooking"}</span>
                    </Button>
                  ) : null}
                </div>

                <div className={styles.escapeWrap}>
                  <Button
                    variant="escape"
                    size="lg"
                    fullWidth
                    disabled={busy}
                    data-testid="low-battery-button"
                    onClick={handleLowBattery}
                  >
                    {isAr ? "تعبان النهاردة؟ وجبات 5 دقايق" : "Low Energy? 5-Min Meals"}
                  </Button>
                </div>
              </div>
            </DishCard>
          ) : (
            <Card
              as="div"
              surface="elevated"
              padding="lg"
              title={isAr ? "خلصت وجبات النهاردة الرئيسية" : "All Main Meals Logged Today"}
              subtitle={
                isAr
                  ? "فاضل مكافأة الحلو اليومية أو تقدر تشوف يوم تاني"
                  : "Today's main meals are checked off — enjoy your daily sweet treat"
              }
            >
              <p className={styles.completeNote} dir="auto">
                {isAr
                  ? `سجّلت ${vm.primarySlotsConsumed} من ${vm.primarySlotsTotal} وجبات رئيسية بضغطة واحدة.`
                  : `Checked off ${vm.primarySlotsConsumed} of ${vm.primarySlotsTotal} planned meals with zero manual logging.`}
              </p>
            </Card>
          )}

          {otherDayMeals.length > 0 ? (
            <Card
              as="div"
              surface="default"
              padding="md"
              title={isAr ? "باقي وجبات اليوم" : "Later Today"}
              subtitle={
                isAr
                  ? "اضغط على أي وجبة تشوف مكوناتها وخطواتها بالأدوات"
                  : "Tap any meal to see full step-by-step tool instructions"
              }
            >
              <div className={styles.laterMealsList}>
                {otherDayMeals.map((entry) => {
                  const mealName = isAr
                    ? (entry.meal.name_ar ?? entry.meal.name ?? entry.meal.id)
                    : (entry.meal.name ?? entry.meal.id);
                  return (
                    <div
                      key={`${entry.day_index}-${entry.meal.slot}`}
                      className={styles.laterMealRow}
                    >
                      <button
                        type="button"
                        className={styles.laterMealBtn}
                        data-testid={`today-later-meal-${entry.meal.slot}`}
                        onClick={() => openMealDetail(entry.meal)}
                      >
                        <span className={styles.laterMealSlot}>
                          {localizeSlotShort(entry.meal.slot, isAr)}
                        </span>
                        <span className={styles.laterMealTitle} dir="auto">
                          {mealName}
                        </span>
                        <span className={styles.laterMealMeta}>
                          <NumericStat
                            value={entry.effective_assembly_min}
                            unit={isAr ? "د" : "min"}
                            lang={locale}
                          />
                        </span>
                      </button>
                      <Button
                        variant="quiet"
                        size="md"
                        disabled={busy}
                        onClick={() => {
                          setStorageError(null);
                          setSwapSlot(entry.meal.slot);
                        }}
                      >
                        {isAr ? "تبديل" : "Swap"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : null}
        </section>

        <Card
          as="section"
          surface="default"
          padding="md"
          data-testid="today-protein-floor-card"
          title={isAr ? "هدف البروتين اليومي" : "Daily Protein Goal"}
          subtitle={
            isAr
              ? "بيتحدث تلقائي مع كل وجبة بدون تسجيل يدوي"
              : "Updates automatically with one-tap meal checkoffs"
          }
        >
          <div className={styles.proteinHeaderRow}>
            <span className={styles.proteinReadout}>
              <NumericStat value={vm.consumedProteinG} lang={locale} /> /{" "}
              <NumericStat value={vm.dailyProteinFloorG} unit={isAr ? "جم" : "g"} lang={locale} />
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
            aria-label={isAr ? "هدف البروتين اليومي" : "Daily Protein Goal"}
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
              {isAr ? "مكافأة الحلو تفتح عند 80%" : "Sweet treat unlocks at 80%"}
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
              label={isAr ? "الهدف اليومي" : "Daily Goal"}
              value={String(vm.dailyProteinFloorG)}
              unit={isAr ? "جم" : "g"}
              tone="sage"
              compact
            />
          </div>
        </Card>

        <div className={styles.rightRailStack} data-testid="today-right-rail-stack">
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
              {dessert ? (
                <>
                  <div
                    className={
                      dessertUnlocked
                        ? `${styles.dessertAmbientBg} ${styles.dessertAmbientBgUnlocked}`
                        : styles.dessertAmbientBg
                    }
                    aria-hidden="true"
                    data-testid="today-dessert-ambient-media"
                  >
                    <RecipePlateMedia
                      recipeId={dessert.entry.meal.id}
                      title={
                        isAr
                          ? (dessert.entry.meal.name_ar ??
                            dessert.entry.meal.name ??
                            dessert.entry.meal.id)
                          : (dessert.entry.meal.name ?? dessert.entry.meal.id)
                      }
                      media={
                        localMediaOverrides[dessert.entry.meal.id] ?? dessert.entry.meal.media
                      }
                      storage={storagePort}
                      lang={locale}
                      slot="DESSERT"
                      requiredCaps={dessert.entry.meal.required_caps}
                      hideBlueprintStamp={true}
                      variant="ambient"
                    />
                  </div>
                  <div className={styles.dessertAmbientScrim} aria-hidden="true" />
                </>
              ) : null}

              <div className={styles.dessertContent}>
                <div className={styles.dessertHeader}>
                  <div className={styles.dessertTitleGroup}>
                    {dessert ? (
                      <button
                        type="button"
                        className={styles.dessertTitleBtn}
                        data-testid="today-dessert-open-recipe"
                        onClick={() => openMealDetail(dessert.entry.meal)}
                      >
                        <h2 className={styles.dessertTitle} dir="auto">
                          {isAr
                            ? (dessert.entry.meal.name_ar ??
                              dessert.entry.meal.name ??
                              dessert.entry.meal.id)
                            : (dessert.entry.meal.name ?? dessert.entry.meal.id)}
                        </h2>
                      </button>
                    ) : (
                      <h2 className={styles.dessertTitle} dir="auto">
                        {isAr ? "مكافأة الحلو اليومية" : "Daily Sweet Treat"}
                      </h2>
                    )}
                    {dessert ? (
                      <p className={styles.dessertSubtitle} dir="auto">
                        {dessert.timing === "MORNING"
                          ? isAr
                            ? "مكافأة الحلو الصباحية بدون فرن"
                            : "No-bake morning sweet treat"
                          : isAr
                            ? "مكافأة الحلو اليومية بدون فرن"
                            : "No-bake evening sweet treat"}
                      </p>
                    ) : null}
                  </div>

                  {dessert ? (
                    <span className={styles.dessertUnlockChip}>
                      <Icon name="sparkles" size="sm" rtl="never" />
                      <NumericStat
                        value={dessert.kcal}
                        unit={isAr ? "سعرة" : "kcal"}
                        lang={locale}
                      />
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
                        label={isAr ? "الوقت" : "Prep"}
                        value={String(dessert.prepMin)}
                        unit={isAr ? "د" : "min"}
                        tone="sage"
                      />
                    </div>
                    <div className={styles.dessertActionRow}>
                      <Button
                        variant={dessert.consumed ? "quiet" : "secondary"}
                        size="md"
                        fullWidth
                        disabled={busy || dessert.consumed}
                        data-testid="dessert-ate-this-button"
                        onClick={handleAteDessert}
                      >
                        {dessert.consumed
                          ? isAr
                            ? "تم الاستمتاع بالحلو"
                            : "Sweet Treat Logged"
                          : isAr
                            ? "أكلت الحلو"
                            : "Ate This"}
                      </Button>
                      <Button
                        variant="secondary"
                        size="md"
                        fullWidth
                        onClick={() => openMealDetail(dessert.entry.meal)}
                      >
                        {isAr ? "شوف الوصفة" : "View Recipe"}
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className={styles.completeNote} dir="auto">
                    {isAr ? "مفيش حلو مجدول لليوم ده." : "No sweet treat scheduled for today."}
                  </p>
                )}
              </div>
            </div>
          </section>

          {fridgeBases.length > 0 ? (
            <Card
              as="section"
              surface="inset"
              padding="md"
              data-testid="today-fridge-summary"
              title={isAr ? "المُحضّر في التلاجة" : "Fridge Prepped Bases"}
              subtitle={
                isAr
                  ? "اضغط على أي أساس تشوف طريقة تحضيره وحصصه"
                  : "Tap any prep base to view its stovetop instructions"
              }
              headerAction={
                onNavigatePlanner ? (
                  <Button variant="quiet" size="md" onClick={onNavigatePlanner}>
                    {isAr ? "إدارة المخزون" : "Manage Inventory"}
                  </Button>
                ) : null
              }
            >
              <div className={styles.fridgeStrip}>
                {fridgeBases.slice(0, 4).map((item) => {
                  const linkedComp = componentsById.get(item.componentId);
                  const baseTitle = isAr ? item.nameAr : item.nameEn;
                  const baseMedia = localMediaOverrides[item.componentId] ?? linkedComp?.media;
                  return (
                    <button
                      key={item.componentId}
                      type="button"
                      className={styles.fridgeMiniPill}
                      onClick={() => openComponentDetail(linkedComp)}
                    >
                      <span className={styles.fridgeMiniText}>
                        <span className={styles.fridgeMiniName} dir="auto">
                          {baseTitle}
                        </span>
                        <span className={styles.fridgeMiniMeta} dir="auto">
                          {item.frozen
                            ? isAr
                              ? "مجمّد"
                              : "Frozen"
                            : isAr
                              ? `${item.remainingPortions} حصص · ${item.fridgeLifeDays} أيام`
                              : `${item.remainingPortions} left · ${item.fridgeLifeDays}d`}
                        </span>
                      </span>
                      <span
                        className={styles.fridgeThumbFrame}
                        data-testid={`today-fridge-thumb-${item.componentId}`}
                      >
                        <RecipePlateMedia
                          recipeId={item.componentId}
                          title={baseTitle}
                          media={baseMedia}
                          storage={storagePort}
                          lang={locale}
                          role={linkedComp?.role}
                          requiredCaps={linkedComp?.required_caps}
                          hideBlueprintStamp={true}
                          variant="square"
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
          ) : null}
        </div>
      </div>

      <RecipeDetailDrawer
        recipe={inspectedRecipe}
        storagePort={storagePort}
        locale={locale}
        currency={vm.currency}
        onClose={() => setInspectedRecipe(null)}
        onStartCook={onNavigateBatch}
        onPhotoUnlocked={handleRecipePhotoUnlocked}
      />

      <MealSwapDrawer
        targetEntry={swapDrawerState.targetEntry}
        candidates={swapDrawerState.candidates}
        fallbackCandidates={swapDrawerState.fallbackCandidates}
        currencyLabel={currencyUnit}
        locale={locale}
        busy={busy}
        errorMessage={storageError}
        onApplySwap={handleApplyTodaySwap}
        onClose={() => {
          setStorageError(null);
          setSwapSlot(null);
        }}
      />
    </main>
  );
}
