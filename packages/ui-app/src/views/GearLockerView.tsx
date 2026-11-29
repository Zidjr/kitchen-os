import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_STARTER_PROFILE, type StoragePort } from "storage-local";
import { Button, Card, GearTile, MetricPill, ProgressBar } from "../components/index.js";
import { NumericStat } from "../design/NumericStat.js";
import { useTactileAudio } from "../design/useTactileAudio.js";
import {
  loadWorkspaceSnapshotData,
  type WorkspaceSnapshotData,
} from "../storage/workspaceStorage.js";
import {
  buildGearLockerViewModel,
  commitEquipmentSelection,
  formatUpgradeBadgeText,
  verifyPlayableSchedulePlan,
  type ScheduleSyncStatus,
} from "../state/gearLockerModel.js";
import {
  applyPanSpecsToCatalog,
  describePanCapabilityImpact,
  formatPanSpecSummary,
  PAN_DIAMETER_OPTIONS,
  PAN_GEOMETRY_OPTIONS,
  PAN_MATERIAL_OPTIONS,
  PRIMARY_PAN_EQUIPMENT_ID,
  readPanSpecs,
  writePanSpecs,
  type PanSpecifications,
} from "../state/panSpecs.js";
import { WhatIfSplitInspector, WhatIfUnlockDrawer } from "./WhatIfUnlockDrawer.js";
import styles from "./GearLockerView.module.css";

export interface GearLockerViewProps {
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
}

type PegboardFilter = "ALL" | "EQUIPPED" | "UPGRADES" | "WISHLIST";

const WISHLIST_STORAGE_KEY = "kitchen-os:gear-wishlist";

function readWishlistIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is string => typeof entry === "string")
      : [];
  } catch {
    return [];
  }
}

function writeWishlistIds(ids: readonly string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore restricted localStorage environments.
  }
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

/**
 * Interactive Kitchen Daylight Pegboard and What-If Unlock Inspector synced to StoragePort.
 */
export function GearLockerView({ storagePort, locale }: GearLockerViewProps) {
  return (
    <GearLockerSession
      key={getStoragePortKey(storagePort)}
      storagePort={storagePort}
      locale={locale}
    />
  );
}

function GearLockerSession({ storagePort, locale }: GearLockerViewProps) {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshotData | null>(null);
  const [selectedUpgradeId, setSelectedUpgradeId] = useState<string | null>(null);
  const [inspectedUpgradeId, setInspectedUpgradeId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<PegboardFilter>("ALL");
  const [wishlistIds, setWishlistIds] = useState<readonly string[]>(() => readWishlistIds());
  const [panSpecs, setPanSpecs] = useState<PanSpecifications>(() => readPanSpecs());
  const [panSpecsOpen, setPanSpecsOpen] = useState(false);
  const [storedSessionIds, setStoredSessionIds] = useState<ReadonlySet<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [scheduleStatus, setScheduleStatus] = useState<ScheduleSyncStatus>("NO_PLAN");
  const [scheduleWarning, setScheduleWarning] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const audio = useTactileAudio();
  const isAr = locale === "ar";

  useEffect(() => {
    let cancelled = false;
    void loadWorkspaceSnapshotData(storagePort)
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setStorageError(`${res.error.code}: ${res.error.message}`);
          return;
        }
        setWorkspace(res.value);
        setStorageError(null);
        setScheduleStatus(res.value.activePlan ? "UNCHANGED" : "NO_PLAN");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStorageError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      cancelled = true;
    };
  }, [storagePort]);

  const effectiveCatalog = useMemo(() => {
    if (!workspace) return [];
    return applyPanSpecsToCatalog(workspace.equipment, panSpecs);
  }, [workspace, panSpecs]);

  const viewModel = useMemo(() => {
    if (!workspace) return null;
    return buildGearLockerViewModel({
      catalog: effectiveCatalog,
      components: workspace.components,
      meals: workspace.meals,
      profile: workspace.profile,
      activePlan: workspace.activePlan,
    });
  }, [workspace, effectiveCatalog]);

  const componentsById = useMemo(
    () => new Map(workspace?.components.map((c) => [c.id, c]) ?? []),
    [workspace],
  );

  const mealsById = useMemo(
    () => new Map(workspace?.meals.map((m) => [m.id, m]) ?? []),
    [workspace],
  );

  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const toggleWishlist = (equipmentId: string) => {
    audio.playCue("gearToggle");
    setWishlistIds((prev) => {
      const next = prev.includes(equipmentId)
        ? prev.filter((id) => id !== equipmentId)
        : [...prev, equipmentId];
      writeWishlistIds(next);
      return next;
    });
  };

  const applyOwnedEquipmentIds = async (
    nextOwnedIds: readonly string[],
    parkedId?: string,
    equippedId?: string,
  ) => {
    const current = workspace;
    if (!current || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setStorageError(null);

    try {
      const outcome = await commitEquipmentSelection({
        port: storagePort,
        catalog: effectiveCatalog,
        components: current.components,
        ingredients: current.ingredients,
        meals: current.meals,
        profile: current.profile,
        mealHistory: current.mealHistory,
        nextOwnedIds,
      });

      if (!outcome.ok) {
        setStorageError(`${outcome.error.code}: ${outcome.error.message}`);
        const reconciled = await loadWorkspaceSnapshotData(storagePort);
        if (reconciled.ok) {
          setWorkspace(reconciled.value);
        }
        return;
      }

      audio.playCue("gearToggle");
      if (parkedId) {
        setStoredSessionIds((prev) => new Set([...prev, parkedId]));
      }
      if (equippedId) {
        setStoredSessionIds((prev) => {
          const next = new Set(prev);
          next.delete(equippedId);
          return next;
        });
      }

      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              profile: outcome.value.profile,
              activePlan: outcome.value.activePlan,
            }
          : prev,
      );
      setScheduleStatus(outcome.value.scheduleStatus);
      setScheduleWarning(outcome.value.scheduleWarning ?? null);
      setSelectedUpgradeId(null);
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : String(error));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleUnequip = (equipmentId: string) => {
    if (!viewModel || inFlightRef.current) return;
    const nextOwnedIds = viewModel.loadout.owned_equipment_ids.filter((id) => id !== equipmentId);
    void applyOwnedEquipmentIds(nextOwnedIds, equipmentId);
  };

  const handleEquipFromDrawer = (equipmentId: string) => {
    if (!viewModel || inFlightRef.current) return;
    const nextOwnedIds = [...viewModel.loadout.owned_equipment_ids, equipmentId];
    void applyOwnedEquipmentIds(nextOwnedIds, undefined, equipmentId);
  };

  const handleRestoreStarter = () => {
    setStoredSessionIds(new Set());
    void applyOwnedEquipmentIds(DEFAULT_STARTER_PROFILE.owned_equipment_ids);
  };

  const handleVerifyWeeklyPlan = async () => {
    const current = workspace;
    if (!current || !viewModel || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setStorageError(null);

    try {
      const filteredProfile = {
        ...current.profile,
        owned_equipment_ids: viewModel.loadout.owned_equipment_ids,
      };
      const res = await verifyPlayableSchedulePlan({
        port: storagePort,
        catalog: effectiveCatalog,
        components: current.components,
        ingredients: current.ingredients,
        meals: current.meals,
        profile: filteredProfile,
        currentPlan: current.activePlan,
        mealHistory: current.mealHistory,
      });

      if (!res.ok) {
        setStorageError(`${res.error.code}: ${res.error.message}`);
        return;
      }

      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              profile: filteredProfile,
              activePlan: res.value.activePlan,
            }
          : prev,
      );
      setScheduleStatus(res.value.scheduleStatus);
      setScheduleWarning(res.value.scheduleWarning ?? null);
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : String(error));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const handleUpdatePanSpecs = async (patch: Partial<PanSpecifications>) => {
    const nextSpecs: PanSpecifications = { ...panSpecs, ...patch };
    setPanSpecs(nextSpecs);
    writePanSpecs(nextSpecs);
    audio.playCue("gearToggle");

    const current = workspace;
    if (!current || !current.activePlan || inFlightRef.current) return;
    const nextCatalog = applyPanSpecsToCatalog(current.equipment, nextSpecs);
    inFlightRef.current = true;
    setBusy(true);
    try {
      const res = await verifyPlayableSchedulePlan({
        port: storagePort,
        catalog: nextCatalog,
        components: current.components,
        ingredients: current.ingredients,
        meals: current.meals,
        profile: current.profile,
        currentPlan: current.activePlan,
        mealHistory: current.mealHistory,
      });
      if (res.ok) {
        setWorkspace((prev) => (prev ? { ...prev, activePlan: res.value.activePlan } : prev));
        setScheduleStatus(res.value.scheduleStatus);
        setScheduleWarning(res.value.scheduleWarning ?? null);
      }
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  if (!workspace || !viewModel) {
    return (
      <section className={styles.loadingPanel} data-testid="gear-locker-loading">
        {storageError ? (
          <Card
            surface="warning"
            padding="md"
            data-testid="storage-error-banner"
            title={isAr ? "تعذر تحميل بيانات المطبخ" : "Workspace storage error"}
          >
            <p className={styles.statusText} dir="auto">
              {storageError}
            </p>
          </Card>
        ) : (
          <Card surface="default" padding="md">
            <p className={styles.statusText} dir="auto">
              {isAr ? "جاري تحميل أدوات المطبخ..." : "Loading kitchen hardware loadout..."}
            </p>
          </Card>
        )}
      </section>
    );
  }

  const totalCatalog = effectiveCatalog.length;
  const totalMeals = workspace.meals.length;
  const playableMealsCount = viewModel.playableMealIds.length;
  const hasScheduleIssue =
    scheduleStatus === "INFEASIBLE" || viewModel.activeScheduleAudit.lockedScheduledSlots > 0;
  const guardTone = hasScheduleIssue ? "terracotta" : "sage";
  const guardValue = hasScheduleIssue ? `${viewModel.activeScheduleAudit.uncookablePct}%` : "0%";

  const selectedEquipment =
    selectedUpgradeId !== null
      ? (effectiveCatalog.find((item) => item.id === selectedUpgradeId) ?? null)
      : null;
  const selectedSimulation =
    selectedUpgradeId !== null
      ? (viewModel.upgradePreviewsById.get(selectedUpgradeId) ?? null)
      : null;

  const activeDesktopUpgradeId =
    inspectedUpgradeId && viewModel.unownedItems.some((item) => item.id === inspectedUpgradeId)
      ? inspectedUpgradeId
      : (viewModel.unownedItems[0]?.id ?? null);

  const desktopEquipment =
    activeDesktopUpgradeId !== null
      ? (effectiveCatalog.find((item) => item.id === activeDesktopUpgradeId) ?? null)
      : null;
  const desktopSimulation =
    activeDesktopUpgradeId !== null
      ? (viewModel.upgradePreviewsById.get(activeDesktopUpgradeId) ?? null)
      : null;

  const panEquipped = viewModel.equippedItems.some((item) => item.id === PRIMARY_PAN_EQUIPMENT_ID);
  const panSummaryText = formatPanSpecSummary(panSpecs, locale);
  const panImpact = describePanCapabilityImpact(panSpecs, locale);

  const visibleUnownedItems =
    activeFilter === "WISHLIST"
      ? viewModel.unownedItems.filter((item) => wishlistSet.has(item.id))
      : viewModel.unownedItems;

  const showEquippedSection = activeFilter === "ALL" || activeFilter === "EQUIPPED";
  const showUnownedSection =
    activeFilter === "ALL" || activeFilter === "UPGRADES" || activeFilter === "WISHLIST";

  const wishlistedUnownedCount = viewModel.unownedItems.filter((item) =>
    wishlistSet.has(item.id),
  ).length;

  return (
    <div className={styles.viewRoot} data-testid="gear-locker-view">
      {storageError && !selectedEquipment ? (
        <Card
          surface="warning"
          padding="md"
          data-testid="storage-error-banner"
          title={isAr ? "تعذر حفظ التعديلات" : "Storage sync issue"}
        >
          <p className={styles.statusText} dir="auto">
            {storageError}
          </p>
        </Card>
      ) : null}

      {hasScheduleIssue ? (
        <Card
          surface="warning"
          padding="md"
          data-testid="schedule-warning-card"
          title={
            isAr
              ? "الأدوات الحالية غير كافية لبناء خطة أسبوعية صالحة"
              : "Insufficient hardware for a valid weekly schedule"
          }
          headerAction={
            <Button
              variant="primary"
              size="md"
              data-testid="restore-starter-loadout"
              disabled={busy}
              onClick={handleRestoreStarter}
            >
              {isAr ? "استعادة أدوات البداية" : "Restore Starter Loadout"}
            </Button>
          }
        >
          <p className={styles.statusText} dir="auto">
            {scheduleWarning ??
              (isAr
                ? "بعض وجبات الأسبوع تتطلب أدوات تم تعطيلها. أعد تفعيل أداة طهي أو حضّر بالأدوات الأساسية."
                : "Your active schedule requires removed hardware capabilities. Re-equip baseline hardware or restore the starter kit.")}
          </p>
        </Card>
      ) : null}

      <section className={styles.pegboardHeaderBar} data-testid="pegboard-summary-bar">
        <div className={styles.pegboardTitleGroup}>
          <h1 className={styles.pegboardHeading} dir="auto">
            {isAr ? "لوحة أدوات المطبخ" : "Daylight Gear Pegboard"}
          </h1>
          <p className={styles.pegboardSummaryLine} dir="auto">
            <NumericStat value={viewModel.loadout.owned_equipment_ids.length} />{" "}
            <span>{isAr ? "مفعّلة" : "Equipped"}</span>
            <span aria-hidden="true"> · </span>
            <NumericStat value={playableMealsCount} />{" "}
            <span>{isAr ? "وصفة متاحة للطهي" : "Playable Recipes"}</span>
          </p>
        </div>

        <div
          className={styles.filterChipRow}
          role="group"
          aria-label={isAr ? "تصفية أدوات المطبخ" : "Filter hardware sockets"}
        >
          <button
            type="button"
            className={
              activeFilter === "ALL" ? `${styles.filterChip} ${styles.filterChipActive}` : styles.filterChip
            }
            data-testid="gear-filter-all"
            aria-pressed={activeFilter === "ALL"}
            onClick={() => setActiveFilter("ALL")}
          >
            {isAr ? "كل الأدوات" : "All Gear"}
          </button>
          <button
            type="button"
            className={
              activeFilter === "EQUIPPED"
                ? `${styles.filterChip} ${styles.filterChipActive}`
                : styles.filterChip
            }
            data-testid="gear-filter-equipped"
            aria-pressed={activeFilter === "EQUIPPED"}
            onClick={() => setActiveFilter("EQUIPPED")}
          >
            {isAr ? "المفعّلة" : "Equipped"}
          </button>
          <button
            type="button"
            className={
              activeFilter === "UPGRADES"
                ? `${styles.filterChip} ${styles.filterChipActive}`
                : styles.filterChip
            }
            data-testid="gear-filter-upgrades"
            aria-pressed={activeFilter === "UPGRADES"}
            onClick={() => setActiveFilter("UPGRADES")}
          >
            {isAr ? "ترقيات +1" : "+1 Upgrades"}
          </button>
          <button
            type="button"
            className={
              activeFilter === "WISHLIST"
                ? `${styles.filterChip} ${styles.filterChipActive}`
                : styles.filterChip
            }
            data-testid="gear-filter-wishlist"
            aria-pressed={activeFilter === "WISHLIST"}
            onClick={() => setActiveFilter("WISHLIST")}
          >
            {isAr ? `الرغبات (${wishlistedUnownedCount})` : `Wishlist (${wishlistedUnownedCount})`}
          </button>
        </div>
      </section>

      <Card
        surface="elevated"
        padding="lg"
        title={isAr ? "إعداد معدات المطبخ في ٦٠ ثانية" : "60-Second Kitchen Setup"}
        subtitle={
          isAr
            ? "اختار الأجهزة اللي عندك فعلياً عشان نعرضلك الوصفات اللي تقدر تعملها دلوقتي"
            : "Pick the appliances you actually own so only cookable recipes enter your weekly plan"
        }
      >
        <div className={styles.telemetryStrip}>
          <MetricPill
            data-testid="equipped-count"
            label={isAr ? "أدوات مفعلة" : "Equipped"}
            value={`${viewModel.loadout.owned_equipment_ids.length}/${totalCatalog}`}
            tone="sage"
          />
          <MetricPill
            data-testid="heat-lanes-count"
            label={isAr ? "شعلات الطهي" : "Heat lanes"}
            value={String(viewModel.loadout.total_heat_lanes)}
            tone="neutral"
          />
          <MetricPill
            data-testid="playable-meals-count"
            label={isAr ? "وجبات متاحة" : "Playable meals"}
            value={`${playableMealsCount}/${totalMeals}`}
            tone="cobalt"
          />
          <MetricPill
            data-testid="workaround-count"
            label={isAr ? "بطريقة بديلة" : "Stovetop workarounds"}
            value={String(viewModel.workaroundMealCount)}
            tone="amber"
          />
          <MetricPill
            data-testid="schedule-guard-pill"
            label={isAr ? "وجبات مش متاحة" : "Uncookable slots"}
            value={guardValue}
            tone={guardTone}
          />
        </div>

        <ProgressBar
          label={isAr ? "تغطية الوصفات المتاحة" : "Playable Recipe Coverage"}
          value={playableMealsCount}
          max={Math.max(1, totalMeals)}
          valueText={`${playableMealsCount} / ${totalMeals} ${isAr ? "وصفة" : "recipes"}`}
          tone="sage"
          helperText={
            scheduleStatus === "REPLANNED"
              ? isAr
                ? "تم تحديث خطة الأسبوع تلقائياً للحفاظ على ٠٪ وجبات معطلة"
                : "Active weekly plan automatically re-solved to keep 0% uncookable slots"
              : isAr
                ? "المخطط يستبعد أي وصفة تتطلب جهازاً غير متاح تلقائياً"
                : "Locked recipes never enter an active schedule without verified workarounds"
          }
        />

        <div className={styles.actionRow}>
          <Button
            variant="secondary"
            size="md"
            disabled={busy}
            data-testid="verify-weekly-plan-button"
            onClick={() => void handleVerifyWeeklyPlan()}
          >
            {isAr ? "فحص توافق خطة الأسبوع" : "Verify Weekly Pool (0% Locked)"}
          </Button>
          {!hasScheduleIssue ? (
            <Button
              variant="quiet"
              size="md"
              disabled={busy}
              data-testid="restore-starter-loadout"
              onClick={handleRestoreStarter}
            >
              {isAr ? "استعادة أدوات البداية" : "Restore Starter Loadout"}
            </Button>
          ) : null}
        </div>
      </Card>

      <div className={styles.desktopSplitLayout}>
        <div className={styles.lockerSections}>
          {showEquippedSection ? (
            <Card
              surface="default"
              padding="md"
              title={isAr ? "الأدوات المتاحة حالياً" : "Equipped Rack"}
              subtitle={
                isAr
                  ? "اضغط على أي أداة لتخزينها مؤقتاً ومعاينة تأثيرها المباشر"
                  : "Tap an equipped socket to park it in storage and recalculate playable meals live"
              }
            >
              <div className={styles.equippedRackSurface} data-testid="equipped-rack">
                {viewModel.equippedItems.length > 0 ? (
                  <div className={styles.rackGrid}>
                    {viewModel.equippedItems.map((item) => (
                      <GearTile
                        key={item.id}
                        item={item}
                        equipped={true}
                        socketState="equipped"
                        locale={locale}
                        lanesLabel={
                          item.id === PRIMARY_PAN_EQUIPMENT_ID ? panSummaryText : undefined
                        }
                        onToggle={handleUnequip}
                      />
                    ))}
                  </div>
                ) : (
                  <p className={styles.emptyNotice} dir="auto">
                    {isAr
                      ? "لا توجد أدوات مفعلة حالياً. اختر من قائمة الترقيات أو استعد أدوات البداية."
                      : "No equipment currently equipped. Preview items below or restore starter hardware."}
                  </p>
                )}

                {panEquipped ? (
                  <div className={styles.panSpecBox} data-testid="pan-specs-panel">
                    <div className={styles.panSpecHeader}>
                      <div className={styles.panSpecSummaryGroup}>
                        <span className={styles.panSpecEyebrow}>
                          {isAr ? "مواصفات الطاسة (اختياري)" : "Pan Specifications (Optional)"}
                        </span>
                        <span className={styles.panSpecSummaryText} dir="auto">
                          {panSummaryText}
                        </span>
                      </div>
                      <Button
                        variant="secondary"
                        size="md"
                        data-testid="pan-specs-toggle"
                        aria-expanded={panSpecsOpen}
                        onClick={() => setPanSpecsOpen((prev) => !prev)}
                      >
                        {panSpecsOpen
                          ? isAr
                            ? "إخفاء المواصفات"
                            : "Done"
                          : isAr
                            ? "تخصيص الطاسة"
                            : "Customize Pan"}
                      </Button>
                    </div>

                    {panSpecsOpen ? (
                      <div className={styles.panSpecControls} data-testid="pan-specs-controls">
                        <div className={styles.panSpecRow}>
                          <span className={styles.panSpecLabel} dir="auto">
                            {isAr ? "العمق والغطاء" : "Depth & Lid"}
                          </span>
                          <div className={styles.panSpecChips} role="group">
                            {PAN_GEOMETRY_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                className={
                                  panSpecs.geometry === opt.value
                                    ? `${styles.panChip} ${styles.panChipActive}`
                                    : styles.panChip
                                }
                                data-testid={`pan-geo-${opt.value}`}
                                aria-pressed={panSpecs.geometry === opt.value}
                                disabled={busy}
                                onClick={() => void handleUpdatePanSpecs({ geometry: opt.value })}
                              >
                                {isAr ? opt.labelAr : opt.labelEn}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className={styles.panSpecRow}>
                          <span className={styles.panSpecLabel} dir="auto">
                            {isAr ? "الخامة / السطح" : "Material / Surface"}
                          </span>
                          <div className={styles.panSpecChips} role="group">
                            {PAN_MATERIAL_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                className={
                                  panSpecs.material === opt.value
                                    ? `${styles.panChip} ${styles.panChipActive}`
                                    : styles.panChip
                                }
                                data-testid={`pan-mat-${opt.value}`}
                                aria-pressed={panSpecs.material === opt.value}
                                disabled={busy}
                                onClick={() => void handleUpdatePanSpecs({ material: opt.value })}
                              >
                                {isAr ? opt.labelAr : opt.labelEn}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className={styles.panSpecRow}>
                          <span className={styles.panSpecLabel} dir="auto">
                            {isAr ? "المقاس / القطر" : "Diameter / Size"}
                          </span>
                          <div className={styles.panSpecChips} role="group">
                            {PAN_DIAMETER_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                className={
                                  panSpecs.diameterCm === opt.value
                                    ? `${styles.panChip} ${styles.panChipActive}`
                                    : styles.panChip
                                }
                                data-testid={`pan-size-${opt.value}`}
                                aria-pressed={panSpecs.diameterCm === opt.value}
                                disabled={busy}
                                onClick={() => void handleUpdatePanSpecs({ diameterCm: opt.value })}
                              >
                                {isAr ? opt.labelAr : opt.labelEn}
                              </button>
                            ))}
                          </div>
                        </div>

                        <p
                          className={
                            panImpact.tone === "amber"
                              ? `${styles.panImpactNote} ${styles.panImpactWarn}`
                              : styles.panImpactNote
                          }
                          data-testid="pan-specs-impact"
                          dir="auto"
                        >
                          {panImpact.text}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </Card>
          ) : null}

          {showUnownedSection ? (
            <Card
              surface="default"
              padding="md"
              title={
                activeFilter === "WISHLIST"
                  ? isAr
                    ? "قائمة الرغبات المحفوظة"
                    : "Pinned Upgrade Wishlist"
                  : isAr
                    ? "أجهزة للمعاينة والترقية (+1)"
                    : "Unowned Upgrade Grid"
              }
              subtitle={
                isAr
                  ? "اضغط لمعاينة عدد الوصفات المفتوحة أو ثبّت القطعة في قائمة الرغبات"
                  : "Tap any blueprint socket to open the What-If Unlock Drawer or pin it to your Wishlist"
              }
            >
              <div className={styles.pegboardTray}>
                <div className={styles.unownedGrid} data-testid="unowned-upgrade-grid">
                  {visibleUnownedItems.length > 0 ? (
                    visibleUnownedItems.map((item) => {
                      const sim = viewModel.upgradePreviewsById.get(item.id);
                      const isStored = storedSessionIds.has(item.id);
                      return (
                        <GearTile
                          key={item.id}
                          item={item}
                          equipped={false}
                          socketState={isStored ? "stored" : "blueprint"}
                          locale={locale}
                          wishlisted={wishlistSet.has(item.id)}
                          selected={activeDesktopUpgradeId === item.id}
                          unlockPreviewText={formatUpgradeBadgeText(sim, locale)}
                          onInspect={(id) => setInspectedUpgradeId(id)}
                          onToggleWishlist={toggleWishlist}
                          onToggle={(id) => {
                            setStorageError(null);
                            setInspectedUpgradeId(id);
                            setSelectedUpgradeId(id);
                          }}
                        />
                      );
                    })
                  ) : (
                    <p className={styles.emptyNotice} dir="auto">
                      {activeFilter === "WISHLIST"
                        ? isAr
                          ? "لم تثبّت أي أداة في قائمة الرغبات بعد. اضغط أيقونة العلامة على أي ترقية لحفظها."
                          : "No appliances pinned yet. Tap the bookmark pin on any upgrade socket to track it here."
                        : isAr
                          ? "جميع أجهزة الكتالوج مفعلة في مطبخك."
                          : "All catalog hardware is equipped."}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          ) : null}
        </div>

        <WhatIfSplitInspector
          equipment={desktopEquipment}
          simulation={desktopSimulation}
          componentsById={componentsById}
          mealsById={mealsById}
          storagePort={storagePort}
          locale={locale}
          busy={busy}
          wishlisted={desktopEquipment ? wishlistSet.has(desktopEquipment.id) : false}
          onConfirmEquip={handleEquipFromDrawer}
          onToggleWishlist={toggleWishlist}
        />
      </div>

      <WhatIfUnlockDrawer
        equipment={selectedEquipment}
        simulation={selectedSimulation}
        componentsById={componentsById}
        mealsById={mealsById}
        storagePort={storagePort}
        locale={locale}
        busy={busy}
        errorMessage={storageError}
        onConfirmEquip={handleEquipFromDrawer}
        onClose={() => {
          setStorageError(null);
          setSelectedUpgradeId(null);
        }}
      />
    </div>
  );
}
