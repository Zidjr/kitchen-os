import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_STARTER_PROFILE, type StoragePort } from "storage-local";
import { Button, Card, GearTile, MetricPill, ProgressBar } from "../components/index.js";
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
import { WhatIfUnlockDrawer } from "./WhatIfUnlockDrawer.js";
import styles from "./GearLockerView.module.css";

export interface GearLockerViewProps {
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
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
 * Interactive Kitchen Loadout Grid and What-If Unlock Drawer synced to StoragePort.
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
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [scheduleStatus, setScheduleStatus] = useState<ScheduleSyncStatus>("NO_PLAN");
  const [scheduleWarning, setScheduleWarning] = useState<string | null>(null);
  const inFlightRef = useRef(false);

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

  const viewModel = useMemo(() => {
    if (!workspace) return null;
    return buildGearLockerViewModel({
      catalog: workspace.equipment,
      components: workspace.components,
      meals: workspace.meals,
      profile: workspace.profile,
      activePlan: workspace.activePlan,
    });
  }, [workspace]);

  const componentsById = useMemo(
    () => new Map(workspace?.components.map((c) => [c.id, c]) ?? []),
    [workspace],
  );

  const mealsById = useMemo(
    () => new Map(workspace?.meals.map((m) => [m.id, m]) ?? []),
    [workspace],
  );

  const applyOwnedEquipmentIds = async (nextOwnedIds: readonly string[]) => {
    const current = workspace;
    if (!current || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setStorageError(null);

    try {
      const outcome = await commitEquipmentSelection({
        port: storagePort,
        catalog: current.equipment,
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
    void applyOwnedEquipmentIds(nextOwnedIds);
  };

  const handleEquipFromDrawer = (equipmentId: string) => {
    if (!viewModel || inFlightRef.current) return;
    const nextOwnedIds = [...viewModel.loadout.owned_equipment_ids, equipmentId];
    void applyOwnedEquipmentIds(nextOwnedIds);
  };

  const handleRestoreStarter = () => {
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
        catalog: current.equipment,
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

  const totalCatalog = workspace.equipment.length;
  const totalMeals = workspace.meals.length;
  const playableMealsCount = viewModel.playableMealIds.length;
  const hasScheduleIssue =
    scheduleStatus === "INFEASIBLE" || viewModel.activeScheduleAudit.lockedScheduledSlots > 0;
  const guardTone = hasScheduleIssue ? "terracotta" : "sage";
  const guardValue = hasScheduleIssue ? `${viewModel.activeScheduleAudit.uncookablePct}%` : "0%";

  const selectedEquipment =
    selectedUpgradeId !== null
      ? (workspace.equipment.find((item) => item.id === selectedUpgradeId) ?? null)
      : null;
  const selectedSimulation =
    selectedUpgradeId !== null
      ? (viewModel.upgradePreviewsById.get(selectedUpgradeId) ?? null)
      : null;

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

      <Card
        surface="elevated"
        padding="lg"
        title={isAr ? "إعداد أدوات المطبخ في ٦٠ ثانية" : "60-Second Hardware Loadout"}
        subtitle={
          isAr
            ? "اختر أجهزتك الفعلية لعرض الوصفات المتاحة للتنفيذ مباشرة"
            : "Only recipes your kitchen can actually cook pass into the weekly planner"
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
            label={isAr ? "بدائل الطاسة" : "Workarounds"}
            value={String(viewModel.workaroundMealCount)}
            tone="amber"
          />
          <MetricPill
            data-testid="schedule-guard-pill"
            label={isAr ? "وصفات غير قابلة للطهي" : "Uncookable slots"}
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

      <div className={styles.lockerSections}>
        <Card
          surface="default"
          padding="md"
          title={isAr ? "الأدوات المتاحة حالياً" : "Equipped Rack"}
          subtitle={
            isAr
              ? "اضغط على أي أداة لإزالتها ومعاينة تأثيرها المباشر"
              : "Tap an equipped piece to unequip and recalculate available meals live"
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
                    locale={locale}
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
          </div>
        </Card>

        <Card
          surface="default"
          padding="md"
          title={isAr ? "أجهزة للمعاينة والترقية" : "Unowned Upgrade Grid"}
          subtitle={
            isAr
              ? "اضغط لمعاينة عدد الوصفات المفتوحة قبل الإضافة"
              : "Tap any unowned appliance to open the What-If Unlock Drawer"
          }
        >
          <div className={styles.unownedGrid} data-testid="unowned-upgrade-grid">
            {viewModel.unownedItems.length > 0 ? (
              viewModel.unownedItems.map((item) => {
                const sim = viewModel.upgradePreviewsById.get(item.id);
                return (
                  <GearTile
                    key={item.id}
                    item={item}
                    equipped={false}
                    locale={locale}
                    unlockPreviewText={formatUpgradeBadgeText(sim, locale)}
                    onToggle={(id) => {
                      setStorageError(null);
                      setSelectedUpgradeId(id);
                    }}
                  />
                );
              })
            ) : (
              <p className={styles.emptyNotice} dir="auto">
                {isAr ? "جميع أجهزة الكتالوج مفعلة في مطبخك." : "All catalog hardware is equipped."}
              </p>
            )}
          </div>
        </Card>
      </div>

      <WhatIfUnlockDrawer
        equipment={selectedEquipment}
        simulation={selectedSimulation}
        componentsById={componentsById}
        mealsById={mealsById}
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
