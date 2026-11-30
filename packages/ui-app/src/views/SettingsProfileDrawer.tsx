import { useEffect, useState, type FormEvent } from "react";
import type { CurrencyCode, EquipmentItem, UserProfile, WorkspaceExportSnapshot } from "food-core";
import { DEFAULT_STARTER_PROFILE, type StoragePort } from "storage-local";
import { Button, Card, Icon } from "../components/index.js";
import { rebuildSafeSchedulePlan } from "../state/weeklyPlannerModel.js";
import { loadWorkspaceSnapshotData } from "../storage/workspaceStorage.js";
import styles from "./SettingsProfileDrawer.module.css";

export const ONBOARDING_DONE_KEY = "kitchen-os:onboarding-done";

export interface SettingsProfileDrawerProps {
  readonly open: boolean;
  readonly isOnboarding?: boolean;
  readonly storagePort: StoragePort;
  readonly locale: "en" | "ar";
  readonly onChangeLocale: (next: "en" | "ar") => void;
  readonly onOpenGuide?: () => void;
  readonly onOpenBrochure?: () => void;
  readonly onProfileSaved: () => void;
  readonly onClose: () => void;
}

const CURRENCY_OPTIONS: readonly CurrencyCode[] = ["EGP", "USD", "EUR"];
const DAY_INDEX_OPTIONS = [0, 1, 2, 3, 4, 5, 6] as const;

export function SettingsProfileDrawer({
  open,
  isOnboarding = false,
  storagePort,
  locale,
  onChangeLocale,
  onOpenGuide,
  onOpenBrochure,
  onProfileSaved,
  onClose,
}: SettingsProfileDrawerProps) {
  const isAr = locale === "ar";
  const [equipmentCatalog, setEquipmentCatalog] = useState<readonly EquipmentItem[]>([]);
  const [ownedIds, setOwnedIds] = useState<ReadonlySet<string>>(
    () => new Set(DEFAULT_STARTER_PROFILE.owned_equipment_ids),
  );
  const [currency, setCurrency] = useState<CurrencyCode>("EGP");
  const [proteinFloor, setProteinFloor] = useState("120");
  const [fatCap, setFatCap] = useState("55");
  const [weeklyBudget, setWeeklyBudget] = useState("1000");
  const [prepDayA, setPrepDayA] = useState("0");
  const [prepDayB, setPrepDayB] = useState("3");
  const [zenMode, setZenMode] = useState(false);
  const [importText, setImportText] = useState("");
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadWorkspaceSnapshotData(storagePort).then((res) => {
      if (cancelled || !res.ok) return;
      const { profile, equipment } = res.value;
      setEquipmentCatalog(equipment);
      setOwnedIds(new Set(profile.owned_equipment_ids));
      setCurrency(profile.currency);
      setProteinFloor(String(profile.daily_protein_floor_g));
      setFatCap(String(profile.daily_fat_cap_g));
      setWeeklyBudget(String(profile.weekly_budget_cap));
      setPrepDayA(String(profile.prep_days?.[0] ?? 0));
      setPrepDayB(String(profile.prep_days?.[1] ?? 3));
      setZenMode(Boolean(profile.zen_mode_bool));
      setErrorMsg(null);
      setStatusMessage(null);
    });
    return () => {
      cancelled = true;
    };
  }, [open, storagePort]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const toggleEquip = (id: string) => {
    setOwnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyAndPersistProfile = async (nextProfile: UserProfile, notice: string) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const savedRes = await storagePort.saveProfile(nextProfile);
      if (!savedRes.ok) {
        setErrorMsg(`${savedRes.error.code}: ${savedRes.error.message}`);
        return;
      }

      const freshSnap = await loadWorkspaceSnapshotData(storagePort);
      if (freshSnap.ok && freshSnap.value.activePlan) {
        await rebuildSafeSchedulePlan({
          port: storagePort,
          snapshot: freshSnap.value,
          activePlan: freshSnap.value.activePlan,
        });
      }

      try {
        window.localStorage.setItem(ONBOARDING_DONE_KEY, "1");
      } catch {
        // Ignore storage restrictions
      }
      setStatusMessage(notice);
      onProfileSaved();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const snapRes = await loadWorkspaceSnapshotData(storagePort);
    const existingProfile = snapRes.ok ? snapRes.value.profile : DEFAULT_STARTER_PROFILE;

    const pFloor = Math.max(40, Number(proteinFloor) || existingProfile.daily_protein_floor_g);
    const fCap = Math.max(20, Number(fatCap) || existingProfile.daily_fat_cap_g);
    const budget = Math.max(100, Number(weeklyBudget) || existingProfile.weekly_budget_cap);
    const dayA = Math.max(0, Math.min(6, Number(prepDayA) || 0));
    const dayB = Math.max(0, Math.min(6, Number(prepDayB) || 3));

    const nextProfile: UserProfile = {
      ...existingProfile,
      owned_equipment_ids: Array.from(ownedIds),
      currency,
      daily_protein_floor_g: pFloor,
      daily_fat_cap_g: fCap,
      weekly_budget_cap: budget,
      prep_days: dayA === dayB ? [dayA] : [dayA, dayB],
      zen_mode_bool: zenMode,
    };

    await applyAndPersistProfile(
      nextProfile,
      isAr
        ? "تم حفظ إعدادات مطبخك وتحديث خطة الأسبوع."
        : "Saved your kitchen settings and refreshed your weekly plan.",
    );
    if (isOnboarding) {
      onClose();
    }
  };

  const handleApplyEgyptPreset = async () => {
    setOwnedIds(new Set(DEFAULT_STARTER_PROFILE.owned_equipment_ids));
    setCurrency("EGP");
    setProteinFloor(String(DEFAULT_STARTER_PROFILE.daily_protein_floor_g));
    setFatCap(String(DEFAULT_STARTER_PROFILE.daily_fat_cap_g));
    setWeeklyBudget(String(DEFAULT_STARTER_PROFILE.weekly_budget_cap));
    setPrepDayA("0");
    setPrepDayB("3");
    setZenMode(false);
    await applyAndPersistProfile(
      { ...DEFAULT_STARTER_PROFILE },
      isAr
        ? "تم تفعيل إعداد مصر عالي البروتين (١٢٠ جم بروتين · ١٠٠٠ ج.م)."
        : "Applied Egypt High-Protein Starter Preset (120g protein, 1000 EGP/wk).",
    );
    if (isOnboarding) {
      onClose();
    }
  };

  const handleExportJson = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await storagePort.exportSnapshot();
      if (!res.ok) {
        setErrorMsg(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setExportPreview(JSON.stringify(res.value, null, 2));
      setStatusMessage(
        isAr ? "نسخة الاحتياط جاهزة للنسخ تحت." : "JSON backup generated below.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportMarkdown = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await loadWorkspaceSnapshotData(storagePort);
      if (!res.ok) {
        setErrorMsg(`${res.error.code}: ${res.error.message}`);
        return;
      }
      const { activePlan, profile } = res.value;
      const lines: string[] = [
        `# Kitchen OS Weekly Plan`,
        `- Daily Protein Goal: ${profile.daily_protein_floor_g}g`,
        `- Weekly Budget: ${profile.weekly_budget_cap} ${profile.currency}`,
        ``,
      ];
      if (activePlan) {
        for (const entry of activePlan.plan.entries) {
          lines.push(
            `- Day ${entry.day_index + 1} (${entry.meal.slot}): ${entry.meal.name ?? entry.meal.id}`,
          );
        }
      }
      setExportPreview(lines.join("\n"));
      setStatusMessage(isAr ? "ملخص الخطة جاهز للنسخ." : "Markdown plan summary ready below.");
    } finally {
      setBusy(false);
    }
  };

  const handleImportBackup = async () => {
    if (!importText.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const parsed = JSON.parse(importText) as WorkspaceExportSnapshot;
      const res = await storagePort.importSnapshot(parsed);
      if (!res.ok) {
        setErrorMsg(`${res.error.code}: ${res.error.message}`);
        return;
      }
      setStatusMessage(isAr ? "تم استعادة النسخة الاحتياطية." : "Backup imported cleanly.");
      setImportText("");
      onProfileSaved();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const handleSkipOnboarding = () => {
    try {
      window.localStorage.setItem(ONBOARDING_DONE_KEY, "1");
    } catch {
      // Ignore restricted storage
    }
    onClose();
  };

  return (
    <div
      className={isOnboarding ? `${styles.backdrop} ${styles.backdropCentered}` : styles.backdrop}
      data-testid="settings-drawer-backdrop"
      data-modal-centered={isOnboarding ? "true" : "false"}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleSkipOnboarding();
        }
      }}
    >
      <div
        className={isOnboarding ? `${styles.drawer} ${styles.drawerCentered}` : styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-drawer-title"
        data-testid="settings-profile-drawer"
      >
        <Card
          surface="elevated"
          padding="lg"
          headerAction={
            <Button
              variant="quiet"
              size="md"
              data-testid="settings-close-button"
              onClick={handleSkipOnboarding}
            >
              {isOnboarding ? (isAr ? "تخطي الآن" : "Skip") : <Icon name="x" size="sm" rtl="never" />}
            </Button>
          }
        >
          <div className={styles.headerBlock}>
            <h2 id="settings-drawer-title" className={styles.title} dir="auto">
              {isOnboarding
                ? isAr
                  ? "جهّز مطبخك في ٦٠ ثانية"
                  : "Set Up Your Kitchen in 60 Seconds"
                : isAr
                  ? "إعدادات المطبخ والملف الشخصي"
                  : "Kitchen Profile & Settings"}
            </h2>
            <p className={styles.subtitle} dir="auto">
              {isAr
                ? "خصّص معداتك، هدف البروتين اليومي، الميزانية، والعملة — كل حاجة بتتحفظ على جهازك."
                : "Customize your language, currency, gear, protein goal, and budget — stored privately on your device."}
            </p>
          </div>

          <div className={styles.presetBanner}>
            <div className={styles.presetText}>
              <strong dir="auto">
                {isAr ? "إعداد سريع جاهز" : "Quick Starter Preset"}
              </strong>
              <span dir="auto">
                {isAr
                  ? "شعلة كهربا + طاسة طهي + كبة + مضرب · ١٢٠ جم بروتين · ١٠٠٠ ج.م/أسبوع"
                  : "Single Hotplate + Skillet & Pan + Chopper + Mixer · 120g protein · 1000 EGP/wk"}
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={busy}
              data-testid="egypt-starter-preset-button"
              onClick={() => void handleApplyEgyptPreset()}
            >
              {isAr ? "تفعيل إعداد مصر عالي البروتين" : "Egypt High-Protein Starter Preset"}
            </Button>
          </div>

          {errorMsg ? (
            <p className={styles.errorText} role="alert" dir="auto">
              {errorMsg}
            </p>
          ) : null}

          {statusMessage ? (
            <p className={styles.successText} role="status" data-testid="settings-status" dir="auto">
              {statusMessage}
            </p>
          ) : null}

          <form className={styles.form} onSubmit={(e) => void handleSave(e)}>
            <div className={styles.fieldGrid}>
              <div className={styles.field}>
                <span className={styles.label}>{isAr ? "اللغة" : "Language"}</span>
                <div className={styles.inlineToggle}>
                  <Button
                    type="button"
                    variant={locale === "en" ? "primary" : "secondary"}
                    size="md"
                    data-testid="settings-lang-en"
                    onClick={() => onChangeLocale("en")}
                  >
                    English
                  </Button>
                  <Button
                    type="button"
                    variant={locale === "ar" ? "primary" : "secondary"}
                    size="md"
                    data-testid="settings-lang-ar"
                    onClick={() => onChangeLocale("ar")}
                  >
                    العربية
                  </Button>
                </div>
              </div>

              <label className={styles.field}>
                <span className={styles.label}>{isAr ? "العملة" : "Currency"}</span>
                <select
                  className={styles.input}
                  value={currency}
                  data-testid="settings-currency-select"
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                >
                  {CURRENCY_OPTIONS.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className={styles.fieldGrid}>
              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "هدف البروتين اليومي (جم)" : "Daily Protein Goal (g)"}
                </span>
                <input
                  type="number"
                  min="40"
                  max="300"
                  className={styles.input}
                  value={proteinFloor}
                  data-testid="settings-protein-input"
                  onChange={(e) => setProteinFloor(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "حد الدهون اليومي (جم)" : "Daily Fat Cap (g)"}
                </span>
                <input
                  type="number"
                  min="20"
                  max="200"
                  className={styles.input}
                  value={fatCap}
                  data-testid="settings-fat-input"
                  onChange={(e) => setFatCap(e.target.value)}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? `ميزانية الأسبوع (${currency})` : `Weekly Budget (${currency})`}
                </span>
                <input
                  type="number"
                  min="100"
                  className={styles.input}
                  value={weeklyBudget}
                  data-testid="settings-budget-input"
                  onChange={(e) => setWeeklyBudget(e.target.value)}
                />
              </label>
            </div>

            <div className={styles.fieldGrid}>
              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "يوم التحضير الأول (الموجة أ)" : "Prep Day A (Wave A)"}
                </span>
                <select
                  className={styles.input}
                  value={prepDayA}
                  data-testid="settings-prep-day-a"
                  onChange={(e) => setPrepDayA(e.target.value)}
                >
                  {DAY_INDEX_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {isAr ? `اليوم ${d + 1}` : `Day ${d + 1}`}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "يوم التحضير الثاني (الموجة ب)" : "Prep Day B (Wave B)"}
                </span>
                <select
                  className={styles.input}
                  value={prepDayB}
                  data-testid="settings-prep-day-b"
                  onChange={(e) => setPrepDayB(e.target.value)}
                >
                  {DAY_INDEX_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {isAr ? `اليوم ${d + 1}` : `Day ${d + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className={styles.field}>
              <span className={styles.label}>
                {isAr ? "معدات مطبخك المتوفرة" : "Your Kitchen Gear"}
              </span>
              <div className={styles.gearChipGrid}>
                {equipmentCatalog.map((item) => {
                  const active = ownedIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`settings-gear-${item.id}`}
                      className={
                        active ? `${styles.gearChip} ${styles.gearChipActive}` : styles.gearChip
                      }
                      onClick={() => toggleEquip(item.id)}
                    >
                      {isAr && item.name_ar ? item.name_ar : item.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className={styles.zenToggleRow}>
              <input
                type="checkbox"
                checked={zenMode}
                data-testid="settings-zen-checkbox"
                onChange={(e) => setZenMode(e.target.checked)}
              />
              <span dir="auto">
                {isAr
                  ? "تفعيل وضع الهدوء (إخفاء الشارات والعدّادات)"
                  : "Enable Zen Mode (calm view without counters or badges)"}
              </span>
            </label>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={busy}
              data-testid="settings-save-button"
            >
              {busy
                ? isAr
                  ? "جاري الحفظ..."
                  : "Saving..."
                : isAr
                  ? "حفظ وتحديث خطة الأسبوع"
                  : "Save & Refresh Weekly Plan"}
            </Button>
          </form>

          {!isOnboarding ? (
            <section className={styles.backupSection}>
              {onOpenGuide || onOpenBrochure ? (
                <>
                  <h3 className={styles.sectionHeading} dir="auto">
                    {isAr ? "الدليل والكتيّب التعريفي" : "Field Manual & Brochure"}
                  </h3>
                  <div className={styles.backupActions}>
                    {onOpenGuide ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        data-testid="settings-open-guide"
                        onClick={onOpenGuide}
                      >
                        <Icon name="book-open" size="sm" rtl="never" />
                        <span>{isAr ? "دليل التشغيل" : "Open Field Manual"}</span>
                      </Button>
                    ) : null}
                    {onOpenBrochure ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        data-testid="settings-open-brochure"
                        onClick={onOpenBrochure}
                      >
                        <Icon name="file-text" size="sm" rtl="never" />
                        <span>{isAr ? "الكتيّب التعريفي (PDF)" : "Commercial Brochure (PDF)"}</span>
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : null}

              <h3 className={styles.sectionHeading} dir="auto">
                {isAr ? "النسخ الاحتياطي والتصدير" : "Export & Backup"}
              </h3>
              <div className={styles.backupActions}>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={busy}
                  data-testid="settings-export-json"
                  onClick={() => void handleExportJson()}
                >
                  {isAr ? "تصدير JSON" : "Export JSON"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={busy}
                  data-testid="settings-export-markdown"
                  onClick={() => void handleExportMarkdown()}
                >
                  {isAr ? "تصدير ملخص Markdown" : "Export Markdown"}
                </Button>
              </div>

              {exportPreview ? (
                <textarea
                  className={styles.textarea}
                  rows={5}
                  readOnly
                  value={exportPreview}
                  data-testid="settings-export-output"
                />
              ) : null}

              <label className={styles.field}>
                <span className={styles.label}>
                  {isAr ? "استعادة من نسخة JSON" : "Restore from JSON Backup"}
                </span>
                <textarea
                  className={styles.textarea}
                  rows={3}
                  value={importText}
                  data-testid="settings-import-input"
                  placeholder='{"schema_version":"1.0",...}'
                  onChange={(e) => setImportText(e.target.value)}
                />
              </label>
              <Button
                type="button"
                variant="quiet"
                size="md"
                disabled={busy || !importText.trim()}
                data-testid="settings-import-button"
                onClick={() => void handleImportBackup()}
              >
                {isAr ? "استعادة النسخة" : "Restore Backup"}
              </Button>
            </section>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
