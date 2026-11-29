import { useEffect, useMemo, useRef, useState } from "react";
import type { MealSlot, ScheduledMealEntry, WaveId } from "food-core";
import type { StoragePort } from "storage-local";
import { Button, Card, Icon, MetricPill } from "../components/index.js";
import {
  buildWeeklyPlannerViewModel,
  clearAllSlotLocks,
  commitIngredientPriceOverride,
  commitMealSwap,
  commitShoppingCrossOff,
  ensureInitialWeeklyPlan,
  getFallbackCompatibleSwapsForSlot,
  getRankedMealSwapsForSlot,
  makeSlotLockKey,
  rebuildSafeSchedulePlan,
  shuffleUnlockedSchedule,
  toggleSlotLock,
} from "../state/weeklyPlannerModel.js";
import {
  loadWorkspaceSnapshotData,
  persistRecipeMediaUpdate,
  type WorkspaceSnapshotData,
} from "../storage/workspaceStorage.js";
import { GroceryChecklistSection } from "./GroceryChecklistSection.js";
import { MealSwapDrawer } from "./MealSwapDrawer.js";
import { QuickInventorySection } from "./QuickInventorySection.js";
import {
  buildComponentDetailTarget,
  buildMealDetailTarget,
  RecipeDetailDrawer,
  type RecipeDetailTarget,
} from "./RecipeDetailDrawer.js";
import styles from "./WeeklyPlannerView.module.css";

export interface WeeklyPlannerViewProps {
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
  readonly onNavigateGear?: () => void;
  readonly onNavigateBatch?: () => void;
}

const portInstanceIds = new WeakMap<StoragePort, number>();
let nextPortInstanceId = 1;

function getStoragePortKey(port: StoragePort): number {
  const existing = portInstanceIds.get(port);
  if (existing !== undefined) {
    return existing;
  }
  const assigned = nextPortInstanceId;
  nextPortInstanceId += 1;
  portInstanceIds.set(port, assigned);
  return assigned;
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

function formatDayLabel(dayIndex: number, locale: "en" | "ar"): string {
  if (locale === "ar") {
    return `اليوم ${dayIndex + 1}`;
  }
  return `Day ${dayIndex + 1}`;
}

/**
 * Interactive Two-Wave Lock & Shuffle Weekly Planner, Aisle-Grouped Pre-Shop Grocery List,
 * and Lightweight Quick Inventory (Fridge Prepped Bases + Quick Staples).
 */
export function WeeklyPlannerView({
  storagePort,
  locale,
  onNavigateGear,
  onNavigateBatch,
}: WeeklyPlannerViewProps) {
  return (
    <WeeklyPlannerSession
      key={getStoragePortKey(storagePort)}
      storagePort={storagePort}
      locale={locale}
      onNavigateGear={onNavigateGear}
      onNavigateBatch={onNavigateBatch}
    />
  );
}

function WeeklyPlannerSession({
  storagePort,
  locale,
  onNavigateGear,
  onNavigateBatch,
}: WeeklyPlannerViewProps) {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshotData | null>(null);
  const [subTab, setSubTab] = useState<"plan_shop" | "inventory">("plan_shop");
  const [swapTarget, setSwapTarget] = useState<{
    readonly dayIndex: number;
    readonly slot: MealSlot;
  } | null>(null);
  const [inspectedRecipe, setInspectedRecipe] = useState<RecipeDetailTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [priceSyncNonces, setPriceSyncNonces] = useState<Readonly<Record<string, number>>>({});
  const inFlightRef = useRef(false);

  const isAr = locale === "ar";

  useEffect(() => {
    let cancelled = false;
    void loadWorkspaceSnapshotData(storagePort)
      .then(async (snapRes) => {
        if (cancelled) return;
        if (!snapRes.ok) {
          setStorageError(`${snapRes.error.code}: ${snapRes.error.message}`);
          return;
        }
        const snapshot = snapRes.value;
        if (snapshot.activePlan !== null) {
          setWorkspace(snapshot);
          setStorageError(null);
          return;
        }
        const ensureRes = await ensureInitialWeeklyPlan({
          port: storagePort,
          snapshot,
        });
        if (cancelled) return;
        if (!ensureRes.ok) {
          setStorageError(`${ensureRes.error.code}: ${ensureRes.error.message}`);
          return;
        }
        setWorkspace({
          ...snapshot,
          activePlan: ensureRes.value,
        });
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

  const viewModelResult = useMemo(() => {
    if (!workspace || !workspace.activePlan) return null;
    return buildWeeklyPlannerViewModel(workspace, workspace.activePlan);
  }, [workspace]);

  const componentsById = useMemo(
    () => new Map(workspace?.components.map((c) => [c.id, c]) ?? []),
    [workspace],
  );

  const ingredientsById = useMemo(
    () => new Map(workspace?.ingredients.map((i) => [i.id, i]) ?? []),
    [workspace],
  );

  const viewModel = viewModelResult && viewModelResult.ok ? viewModelResult.value : null;

  const swapDrawerState = useMemo(() => {
    if (!swapTarget || !workspace || !viewModel) {
      return {
        targetEntry: null,
        candidates: [] as const,
        fallbackCandidates: [] as const,
      };
    }
    const found = viewModel.effectivePlan.entries.find(
      (e) => e.day_index === swapTarget.dayIndex && e.meal.slot === swapTarget.slot,
    );
    if (!found) {
      return {
        targetEntry: null,
        candidates: [] as const,
        fallbackCandidates: [] as const,
      };
    }
    const targetEntry: ScheduledMealEntry = { day_index: found.day_index, meal: found.meal };
    const rankedRes = getRankedMealSwapsForSlot({
      snapshot: workspace,
      activePlan: viewModel.planRecord,
      dayIndex: swapTarget.dayIndex,
      slot: swapTarget.slot,
    });
    const strictCandidates = rankedRes.ok ? rankedRes.value : [];
    const excludeIds = new Set(strictCandidates.map((c) => c.candidate.meal.id));
    const fallbackCandidates = getFallbackCompatibleSwapsForSlot({
      snapshot: workspace,
      activePlan: viewModel.planRecord,
      dayIndex: swapTarget.dayIndex,
      slot: swapTarget.slot,
      excludeMealIds: excludeIds,
    });
    return {
      targetEntry,
      candidates: strictCandidates,
      fallbackCandidates,
    };
  }, [swapTarget, workspace, viewModel]);

  const runMutation = async (task: (current: WorkspaceSnapshotData) => Promise<void>) => {
    const current = workspace;
    if (!current || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setStorageError(null);
    setActionNotice(null);

    try {
      await task(current);
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : String(error));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleToggleLock = (dayIndex: number, slot: MealSlot) => {
    void runMutation(async (current) => {
      if (!current.activePlan) return;
      const res = await toggleSlotLock({
        port: storagePort,
        activePlan: current.activePlan,
        dayIndex,
        slot,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setWorkspace((prev) => (prev ? { ...prev, activePlan: res.value } : prev));
    });
  };

  const handleClearAllLocks = () => {
    void runMutation(async (current) => {
      if (!current.activePlan) return;
      const res = await clearAllSlotLocks({
        port: storagePort,
        activePlan: current.activePlan,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setWorkspace((prev) => (prev ? { ...prev, activePlan: res.value } : prev));
    });
  };

  const handleShuffleUnlocked = () => {
    void runMutation(async (current) => {
      if (!current.activePlan) return;
      const res = await shuffleUnlockedSchedule({
        port: storagePort,
        snapshot: current,
        activePlan: current.activePlan,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setWorkspace((prev) => (prev ? { ...prev, activePlan: res.value } : prev));
      setActionNotice(
        isAr
          ? "تم تبديل الوجبات غير المثبتة مع الحفاظ على الميزانية وتنوع الطعم"
          : "Shuffled unlocked meals within your budget, freshness, and variety targets",
      );
    });
  };

  const handleRebuildSafeSchedule = () => {
    void runMutation(async (current) => {
      const latestRes = await loadWorkspaceSnapshotData(storagePort);
      const effectiveSnapshot = latestRes.ok ? latestRes.value : current;
      const targetPlan = effectiveSnapshot.activePlan ?? current.activePlan;
      if (!targetPlan) return;
      const res = await rebuildSafeSchedulePlan({
        port: storagePort,
        snapshot: effectiveSnapshot,
        activePlan: targetPlan,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setWorkspace({
        ...effectiveSnapshot,
        activePlan: res.value,
      });
    });
  };

  const handleApplySwap = (replacementMealId: string, relaxed = false) => {
    const activeTarget = swapTarget;
    if (!activeTarget) return;
    void runMutation(async (current) => {
      if (!current.activePlan) return;
      const res = await commitMealSwap({
        port: storagePort,
        snapshot: current,
        activePlan: current.activePlan,
        dayIndex: activeTarget.dayIndex,
        slot: activeTarget.slot,
        replacementMealId,
        allowRelaxedConstraints: relaxed,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setWorkspace((prev) => (prev ? { ...prev, activePlan: res.value } : prev));
      setSwapTarget(null);
      setActionNotice(
        isAr
          ? "تم تبديل الوجبة وتحديث البروتين وقائمة المشتريات فوراً."
          : "Meal swapped — daily macros and grocery list updated.",
      );
    });
  };

  const handleToggleChecked = (ingredientId: string, nextChecked: boolean) => {
    void runMutation(async (current) => {
      if (!current.activePlan) return;
      const res = await commitShoppingCrossOff({
        port: storagePort,
        snapshot: current,
        activePlan: current.activePlan,
        ingredientId,
        checked: nextChecked,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        const reloaded = await loadWorkspaceSnapshotData(storagePort);
        if (reloaded.ok) {
          setWorkspace(reloaded.value);
        }
        return;
      }
      setWorkspace((prev) => (prev ? { ...prev, activePlan: res.value } : prev));
    });
  };

  const handleApplyPriceOverride = (ingredientId: string, pricePerKgEgp: number | null) => {
    void runMutation(async (current) => {
      if (!current.activePlan) return;
      const res = await commitIngredientPriceOverride({
        port: storagePort,
        snapshot: current,
        activePlan: current.activePlan,
        ingredientId,
        pricePerKgEgp,
      });
      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        setPriceSyncNonces((prev) => ({
          ...prev,
          [ingredientId]: (prev[ingredientId] ?? 0) + 1,
        }));
        const reloaded = await loadWorkspaceSnapshotData(storagePort);
        if (reloaded.ok) {
          setWorkspace(reloaded.value);
        }
        return;
      }
      setWorkspace((prev) => (prev ? { ...prev, activePlan: res.value } : prev));
    });
  };

  if (!workspace || !viewModel) {
    const modelError =
      viewModelResult && !viewModelResult.ok
        ? `${viewModelResult.error.code}: ${viewModelResult.error.message}`
        : null;
    const displayError = storageError ?? modelError;

    return (
      <section className={styles.loadingPanel} data-testid="weekly-planner-loading">
        {displayError ? (
          <Card
            surface="warning"
            padding="md"
            data-testid="storage-error-banner"
            title={isAr ? "تعذر تحميل خطة الأسبوع" : "Could not load weekly plan"}
          >
            <p className={styles.statusText} dir="auto">
              {displayError}
            </p>
          </Card>
        ) : (
          <Card surface="default" padding="md">
            <p className={styles.statusText} dir="auto">
              {isAr
                ? "جاري تجهيز خطة الأسبوع وقائمة المشتريات..."
                : "Preparing your weekly meal plan and grocery list..."}
            </p>
          </Card>
        )}
      </section>
    );
  }

  const { telemetry, effectivePlan, lockedSlotKeys, audit } = viewModel;
  const currencyUnit = isAr && telemetry.currency === "EGP" ? "ج.م" : telemetry.currency;
  const isModalOpen = swapDrawerState.targetEntry !== null;

  const dailyEconMap = new Map(
    effectivePlan.economics_summary.daily_summaries.map((day) => [day.day_index, day]),
  );

  return (
    <div className={styles.viewRoot} data-testid="weekly-planner-view">
      <div
        className={styles.subTabBar}
        role="tablist"
        aria-label={isAr ? "أقسام الخطة والمشتريات" : "Plan and shop sections"}
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "plan_shop"}
          data-testid="planner-subtab-plan"
          className={
            subTab === "plan_shop"
              ? `${styles.subTabBtn} ${styles.subTabBtnActive}`
              : styles.subTabBtn
          }
          onClick={() => setSubTab("plan_shop")}
        >
          {isAr ? "الخطة وقائمة المشتريات" : "Weekly Plan & Grocery List"}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "inventory"}
          data-testid="planner-subtab-inventory"
          className={
            subTab === "inventory"
              ? `${styles.subTabBtn} ${styles.subTabBtnActive}`
              : styles.subTabBtn
          }
          onClick={() => setSubTab("inventory")}
        >
          {isAr ? "المخزون السريع" : "Quick Inventory"}
        </button>
      </div>

      {storageError && !isModalOpen ? (
        <Card
          surface="warning"
          padding="md"
          data-testid="storage-error-banner"
          title={isAr ? "معرفناش نحفظ التعديل" : "Could not save changes"}
        >
          <p className={styles.statusText} dir="auto">
            {storageError}
          </p>
        </Card>
      ) : null}

      {subTab === "inventory" ? (
        <QuickInventorySection
          weekKey={viewModel.planRecord.week_key}
          effectivePlan={effectivePlan}
          componentsById={componentsById}
          ingredients={workspace.ingredients}
          checkedIngredientIds={viewModel.checkedIngredientIds}
          locale={locale}
          busy={busy}
          onToggleStaple={handleToggleChecked}
        />
      ) : (
        <>
          {audit.lockedScheduledSlots > 0 ? (
            <Card
              surface="warning"
              padding="md"
              data-testid="planner-schedule-warning"
              title={
                isAr
                  ? "بعض وجبات الخطة محتاجة معدات مش مفعلة حالياً"
                  : "Some planned meals need gear you haven't equipped"
              }
              headerAction={
                <div className={styles.actionRow}>
                  <Button
                    variant="primary"
                    size="md"
                    disabled={busy}
                    data-testid="rebuild-safe-schedule-button"
                    onClick={handleRebuildSafeSchedule}
                  >
                    {isAr ? "تحديث الخطة لمعداتك" : "Rebuild Safe Schedule"}
                  </Button>
                  {onNavigateGear ? (
                    <Button variant="secondary" size="md" onClick={onNavigateGear}>
                      {isAr ? "معدات المطبخ" : "My Kitchen Gear"}
                    </Button>
                  ) : null}
                </div>
              }
            >
              <p className={styles.statusText} dir="auto">
                {isAr
                  ? "عدّلت معدات مطبخك وبعض الوجبات المحفوظة بقت مش متاحة. حدّث الخطة عشان كل وجباتك تناسب مطبخك."
                  : `${audit.uncookablePct}% of scheduled meals need gear you don't own yet. Rebuild so 100% of meals fit your kitchen.`}
              </p>
            </Card>
          ) : null}

          <Card
            surface="elevated"
            padding="lg"
            title={isAr ? "خطة الأسبوع على موجتين" : "Weekly Plan (Lock & Shuffle)"}
            subtitle={
              isAr
                ? `الأسبوع ${viewModel.planRecord.week_key} · ثبّت وجباتك المفضلة وبدّل الباقي بأقل فرق في المشتريات`
                : `Week ${viewModel.planRecord.week_key} · Lock favorites and shuffle the rest within budget and freshness`
            }
          >
            <div className={styles.telemetryStrip} data-testid="planner-telemetry-strip">
              <MetricPill
                data-testid="telemetry-weekly-cost"
                label={isAr ? "تكلفة الأسبوع" : "Weekly Cost"}
                value={String(Math.round(telemetry.weeklyGroceryCost))}
                unit={currencyUnit}
                tone={telemetry.withinBudget ? "sage" : "terracotta"}
              />
              <MetricPill
                data-testid="telemetry-avg-protein"
                label={isAr ? "متوسط البروتين" : "Avg Protein"}
                value={telemetry.avgDailyProteinG.toFixed(1)}
                unit={isAr ? "جم/يوم" : "g/d"}
                tone="cobalt"
              />
              <MetricPill
                data-testid="telemetry-package-waste"
                label={isAr ? "هدر العبوات" : "Package Waste"}
                value={String(Math.round(telemetry.packageWasteAdjustedG))}
                unit={isAr ? "جم" : "g"}
                tone={telemetry.allPerishablesOverlapOk ? "sage" : "amber"}
              />
              <MetricPill
                data-testid="telemetry-active-prep"
                label={isAr ? "وقت التحضير" : "Active Prep"}
                value={String(Math.round(telemetry.activePrepWallClockMin))}
                unit={isAr ? "د" : "min"}
                tone="neutral"
              />
            </div>

            <div className={styles.actionRow}>
              <Button
                variant="primary"
                size="md"
                disabled={busy}
                data-testid="shuffle-unlocked-button"
                onClick={handleShuffleUnlocked}
              >
                {isAr ? "تبديل الوجبات غير المثبتة" : "Shuffle Unlocked"}
              </Button>

              {lockedSlotKeys.size > 0 ? (
                <Button
                  variant="secondary"
                  size="md"
                  disabled={busy}
                  data-testid="clear-locks-button"
                  onClick={handleClearAllLocks}
                >
                  {isAr
                    ? `فك تثبيت الكل (${lockedSlotKeys.size})`
                    : `Unlock All (${lockedSlotKeys.size})`}
                </Button>
              ) : null}
            </div>

            <p
              className={styles.plannerBudgetSummary}
              data-testid="planner-budget-summary"
              dir="auto"
            >
              {isAr
                ? `الميزانية ${Math.round(telemetry.weeklyBudgetCap)} ${currencyUnit} · وفّرت ${Math.round(telemetry.wasteAvoidedG)} جم هدر · ${lockedSlotKeys.size} وجبة مثبتة`
                : `Budget cap ${Math.round(telemetry.weeklyBudgetCap)} ${currencyUnit} · ${Math.round(telemetry.wasteAvoidedG)}g waste avoided · ${lockedSlotKeys.size} locked slot(s)`}
            </p>

            {actionNotice ? (
              <p className={styles.actionNotice} dir="auto">
                {actionNotice}
              </p>
            ) : null}
          </Card>

          <div className={styles.wavesGrid} data-testid="waves-grid">
            {(["WAVE_A", "WAVE_B"] as readonly WaveId[]).map((waveId) => {
              const waveMeta = effectivePlan.waves.find((w) => w.wave === waveId);
              const waveTimeline = effectivePlan.wave_timelines[waveId];
              const dayIndices =
                waveMeta?.served_day_indices ?? (waveId === "WAVE_A" ? [0, 1, 2] : [3, 4, 5, 6]);
              const prepDayNum = (waveMeta?.prep_day_index ?? (waveId === "WAVE_A" ? 0 : 3)) + 1;

              return (
                <Card
                  key={waveId}
                  surface="default"
                  padding="md"
                  data-testid={`wave-card-${waveId}`}
                  title={
                    waveId === "WAVE_A"
                      ? isAr
                        ? "الموجة أ · الأيام ١–٣"
                        : "Wave A · Days 1–3"
                      : isAr
                        ? "الموجة ب · الأيام ٤–٧"
                        : "Wave B · Days 4–7"
                  }
                  subtitle={
                    isAr
                      ? `تحضير مسبق يوم ${prepDayNum} · ${waveTimeline.total_wall_clock_min} دقيقة على شعلة واحدة`
                      : `Prep Ahead Day ${prepDayNum} · ${waveTimeline.total_wall_clock_min} min total (${waveTimeline.total_heat_lanes} burner)`
                  }
                  headerAction={
                    <div className={styles.waveHeaderActions}>
                      <MetricPill
                        label={isAr ? "تحضير مسبق" : "Prep Bases"}
                        value={String(waveMeta?.batch_component_ids.length ?? 0)}
                        tone="cobalt"
                        compact
                      />
                      {onNavigateBatch ? (
                        <Button
                          variant="quiet"
                          size="md"
                          data-testid={`wave-cook-${waveId}`}
                          onClick={onNavigateBatch}
                        >
                          <Icon name="chef-hat" size="sm" rtl="never" />
                          <span>{isAr ? "ابدأ الطبخ" : "Cook"}</span>
                        </Button>
                      ) : null}
                    </div>
                  }
                >
                  <div className={styles.waveBody}>
                    <div className={styles.waveComponentsRow}>
                      {(waveMeta?.batch_component_ids ?? []).map((compId) => {
                        const comp = componentsById.get(compId);
                        const compTitle =
                          isAr && comp?.name_ar ? comp.name_ar : (comp?.name ?? compId);
                        return (
                          <button
                            key={compId}
                            type="button"
                            className={styles.componentChip}
                            dir="auto"
                            onClick={() => {
                              if (!comp) return;
                              setInspectedRecipe(
                                buildComponentDetailTarget({
                                  component: comp,
                                  ingredientsById,
                                }),
                              );
                            }}
                          >
                            {compTitle}
                          </button>
                        );
                      })}
                    </div>

                    <div className={styles.daysColumn}>
                      {dayIndices.map((dayIndex) => {
                        const dayEntries = effectivePlan.entries.filter(
                          (e) => e.day_index === dayIndex,
                        );
                        const dayEcon = dailyEconMap.get(dayIndex);

                        return (
                          <section
                            key={dayIndex}
                            className={styles.dayGroup}
                            data-testid={`day-card-${dayIndex}`}
                          >
                            <div className={styles.dayHeaderRow}>
                              <h3 className={styles.dayHeading} dir="auto">
                                {formatDayLabel(dayIndex, locale)}
                              </h3>
                              {dayEcon ? (
                                <span
                                  className={`${styles.dayProteinReadout} ${isAr ? "" : styles.numericValue}`}
                                  dir={isAr ? "auto" : "ltr"}
                                >
                                  {isAr
                                    ? `${Math.round(dayEcon.protein_g)} جم بروتين · ${Math.round(dayEcon.fat_g)} جم دهون`
                                    : `${Math.round(dayEcon.protein_g)}g P · ${Math.round(dayEcon.fat_g)}g F`}
                                </span>
                              ) : null}
                            </div>

                            <div className={styles.slotList}>
                              {dayEntries.map((entry) => {
                                const slotKey = makeSlotLockKey(dayIndex, entry.meal.slot);
                                const isLocked = lockedSlotKeys.has(slotKey);
                                const mealTitle =
                                  isAr && entry.meal.name_ar
                                    ? entry.meal.name_ar
                                    : (entry.meal.name ?? entry.meal.id);
                                const mealEval = dayEcon?.meals.find(
                                  (m) => m.slot === entry.meal.slot && m.meal_id === entry.meal.id,
                                );

                                return (
                                  <div
                                    key={slotKey}
                                    className={`${styles.slotCard} ${entry.meal.slot === "DESSERT" ? styles.slotCardDessert : ""} ${isLocked ? styles.slotCardLocked : ""}`}
                                    data-testid={`slot-row-${dayIndex}-${entry.meal.slot}`}
                                    data-meal-id={entry.meal.id}
                                  >
                                    <button
                                      type="button"
                                      className={styles.slotInfoTrigger}
                                      data-testid={`inspect-slot-${dayIndex}-${entry.meal.slot}`}
                                      onClick={() =>
                                        setInspectedRecipe(
                                          buildMealDetailTarget({
                                            meal: entry.meal,
                                            componentsById,
                                            ingredientsById,
                                            currency: telemetry.currency,
                                          }),
                                        )
                                      }
                                    >
                                      <div className={styles.slotTitleLine}>
                                        <span className={styles.slotBadge} dir="auto">
                                          {localizeSlot(entry.meal.slot, locale)}
                                        </span>
                                        {entry.playability_status === "WORKAROUND_UNLOCKED" ? (
                                          <span className={styles.workaroundBadge} dir="auto">
                                            {isAr ? "بطريقة بديلة" : "Stovetop Swap"}
                                          </span>
                                        ) : null}
                                      </div>
                                      <strong className={styles.slotTitle} dir="auto">
                                        {mealTitle}
                                      </strong>
                                      <span className={styles.slotMeta} dir="auto">
                                        {isAr
                                          ? `${entry.effective_assembly_min} د · ${entry.meal.dish_count} أواني · ${Math.round(mealEval?.protein_g ?? 0)} جم بروتين · ${Math.round(mealEval?.consumed_cost ?? 0)} ${currencyUnit}`
                                          : `${entry.effective_assembly_min}m · ${entry.meal.dish_count} dish(es) · ${Math.round(mealEval?.protein_g ?? 0)}g P · ${Math.round(mealEval?.consumed_cost ?? 0)} ${currencyUnit}`}
                                      </span>
                                    </button>

                                    <div className={styles.slotActions}>
                                      <Button
                                        variant={isLocked ? "primary" : "secondary"}
                                        size="md"
                                        disabled={busy}
                                        aria-pressed={isLocked}
                                        data-testid={`lock-slot-${dayIndex}-${entry.meal.slot}`}
                                        onClick={() => handleToggleLock(dayIndex, entry.meal.slot)}
                                      >
                                        {isLocked
                                          ? isAr
                                            ? "مثبت"
                                            : "Locked"
                                          : isAr
                                            ? "تثبيت"
                                            : "Lock"}
                                      </Button>
                                      <Button
                                        variant="quiet"
                                        size="md"
                                        disabled={busy}
                                        data-testid={`swap-slot-${dayIndex}-${entry.meal.slot}`}
                                        onClick={() => {
                                          setStorageError(null);
                                          setSwapTarget({ dayIndex, slot: entry.meal.slot });
                                        }}
                                      >
                                        {isAr ? "تبديل الوجبة" : "Swap Meal"}
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <GroceryChecklistSection
            aisleGroups={viewModel.aisleGroups}
            totalShoppingItems={viewModel.totalShoppingItems}
            checkedShoppingItemsCount={viewModel.checkedShoppingItemsCount}
            telemetry={telemetry}
            priceOverridesEgp={viewModel.priceOverridesEgp}
            ingredientsById={ingredientsById}
            locale={locale}
            priceSyncNonces={priceSyncNonces}
            busy={busy}
            onToggleChecked={handleToggleChecked}
            onApplyPriceOverride={handleApplyPriceOverride}
          />
        </>
      )}

      <RecipeDetailDrawer
        recipe={inspectedRecipe}
        storagePort={storagePort}
        locale={locale}
        currency={telemetry.currency}
        onClose={() => setInspectedRecipe(null)}
        onStartCook={onNavigateBatch}
        onPhotoUnlocked={(recipeId, nextMedia) => {
          void persistRecipeMediaUpdate({
            port: storagePort,
            snapshot: workspace,
            recipeId,
            nextMedia,
          }).then((res) => {
            if (res.ok) {
              setWorkspace(res.value);
            }
          });
        }}
      />

      <MealSwapDrawer
        targetEntry={swapDrawerState.targetEntry}
        candidates={swapDrawerState.candidates}
        fallbackCandidates={swapDrawerState.fallbackCandidates}
        currencyLabel={currencyUnit}
        locale={locale}
        busy={busy}
        errorMessage={storageError}
        onApplySwap={handleApplySwap}
        onClose={() => {
          setStorageError(null);
          setSwapTarget(null);
        }}
      />
    </div>
  );
}
