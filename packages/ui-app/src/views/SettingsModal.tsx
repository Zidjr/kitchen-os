import { useState, type FormEvent } from "react";
import { Download, HelpCircle, RotateCcw, Upload } from "lucide-react";
import {
  getGoalPresetTargets,
  type CurrencyCode,
  type GearTag,
  type GoalType,
  type PriceMode,
  type UserProfile,
  type WorkspaceBackupV2,
} from "food-core";
import { Button, FilterPill, ModalSheet } from "../components/Primitives.js";
import { gearLabel, goalLabel } from "../i18n.js";
import styles from "./views.module.css";

const ALL_GEAR: readonly GearTag[] = [
  "stovetop",
  "air_fryer",
  "oven",
  "microwave",
  "blender",
  "no_cook",
];

const CURRENCIES: readonly CurrencyCode[] = ["EGP", "USD", "EUR"];

export function SettingsModal({
  open,
  profile,
  onSave,
  onExportBackup,
  onImportBackup,
  onRerunOnboarding,
  onReplayTutorial,
  onClose,
}: {
  readonly open: boolean;
  readonly profile: UserProfile;
  readonly onSave: (next: UserProfile, rebuildPlan: boolean) => void;
  readonly onExportBackup: () => Promise<WorkspaceBackupV2>;
  readonly onImportBackup: (backup: WorkspaceBackupV2) => Promise<void>;
  readonly onRerunOnboarding: () => void;
  readonly onReplayTutorial: () => void;
  readonly onClose: () => void;
}) {
  const [goal, setGoal] = useState<GoalType>(profile.goal);
  const [calories, setCalories] = useState(profile.calories_target);
  const [protein, setProtein] = useState(profile.protein_target_g);
  const [carbs, setCarbs] = useState(profile.carbs_target_g);
  const [fat, setFat] = useState(profile.fat_target_g);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [priceMode, setPriceMode] = useState<PriceMode>(profile.price_mode);
  const [mealsPerDay, setMealsPerDay] = useState<2 | 3 | 4 | 5>(profile.meals_per_day);
  const [includeSweet, setIncludeSweet] = useState(profile.include_sweet_slot);
  const [gear, setGear] = useState<readonly GearTag[]>(profile.owned_gear);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const lang = profile.language;
  const isAr = lang === "ar";

  const handleGoalChange = (nextGoal: GoalType) => {
    setGoal(nextGoal);
    if (nextGoal !== "custom") {
      const p = getGoalPresetTargets(nextGoal);
      setCalories(p.calories);
      setProtein(p.protein_g);
      setCarbs(p.carbs_g);
      setFat(p.fat_g);
    }
  };

  const toggleGear = (tag: GearTag) => {
    setGear((prev) => (prev.includes(tag) ? prev.filter((g) => g !== tag) : [...prev, tag]));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next: UserProfile = {
      ...profile,
      goal,
      calories_target: Math.max(1100, calories),
      protein_target_g: Math.max(60, protein),
      carbs_target_g: Math.max(40, carbs),
      fat_target_g: Math.max(25, fat),
      currency,
      price_mode: priceMode,
      meals_per_day: mealsPerDay,
      include_sweet_slot: includeSweet,
      owned_gear: gear.length > 0 ? gear : ["no_cook"],
    };
    onSave(next, true);
    onClose();
  };

  const handleDownloadJson = async () => {
    const data = await onExportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kitchen-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg(isAr ? "تم تحميل ملف النسخة الاحتياطية." : "Backup JSON downloaded.");
  };

  const handleUploadJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceBackupV2;
      await onImportBackup(parsed);
      setBackupMsg(isAr ? "تمت الاستعادة بنجاح!" : "Backup restored!");
    } catch {
      setBackupMsg(isAr ? "الملف غير صالح." : "Invalid backup JSON file.");
    }
  };

  return (
    <ModalSheet
      open={open}
      wide
      title={isAr ? "أهدافك ومطبخك والنسخ الاحتياطي" : "TARGETS, KITCHEN GEAR & BACKUP"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className={styles.rowWrap}>
          {(["cut", "lean_bulk", "maintain", "custom"] as const).map((g) => (
            <FilterPill key={g} active={goal === g} onClick={() => handleGoalChange(g)}>
              {goalLabel(g, lang)}
            </FilterPill>
          ))}
        </div>

        <div className={styles.fieldGrid}>
          <label className={styles.fieldLabel}>
            {isAr ? "السعرات (kcal)" : "Calories"}
            <input
              type="number"
              className={styles.fieldInput}
              value={calories}
              onChange={(e) => setCalories(Number(e.target.value) || 1800)}
            />
          </label>
          <label className={styles.fieldLabel}>
            {isAr ? "البروتين (جم)" : "Protein (g)"}
            <input
              type="number"
              className={styles.fieldInput}
              value={protein}
              onChange={(e) => setProtein(Number(e.target.value) || 140)}
            />
          </label>
          <label className={styles.fieldLabel}>
            {isAr ? "الكارب (جم)" : "Carbs (g)"}
            <input
              type="number"
              className={styles.fieldInput}
              value={carbs}
              onChange={(e) => setCarbs(Number(e.target.value) || 180)}
            />
          </label>
          <label className={styles.fieldLabel}>
            {isAr ? "الدهون (جم)" : "Fat (g)"}
            <input
              type="number"
              className={styles.fieldInput}
              value={fat}
              onChange={(e) => setFat(Number(e.target.value) || 55)}
            />
          </label>
        </div>

        <div className={styles.rowBetween}>
          <div className={styles.rowWrap}>
            {([2, 3, 4, 5] as const).map((n) => (
              <FilterPill key={n} active={mealsPerDay === n} onClick={() => setMealsPerDay(n)}>
                {isAr ? `${n} وجبات` : `${n} MEALS`}
              </FilterPill>
            ))}
            <FilterPill active={includeSweet} onClick={() => setIncludeSweet((v) => !v)}>
              {isAr ? "+ تحلية بروتين" : "+ SWEET SLOT"}
            </FilterPill>
          </div>

          <div className={styles.rowWrap}>
            {CURRENCIES.map((c) => (
              <FilterPill key={c} active={currency === c} onClick={() => setCurrency(c)}>
                {c}
              </FilterPill>
            ))}
          </div>
        </div>

        <div>
          <p className={styles.mutedText} style={{ marginBottom: 8 }}>
            {isAr ? "طريقة عرض الأسعار:" : "Price display mode:"}
          </p>
          <div className={styles.rowWrap}>
            <FilterPill
              active={priceMode === "local_market"}
              onClick={() => setPriceMode("local_market")}
            >
              {isAr ? "السوق المحلي (تقديري)" : "LOCAL MARKET (~)"}
            </FilterPill>
            <FilterPill
              active={priceMode === "supermarket"}
              onClick={() => setPriceMode("supermarket")}
            >
              {isAr ? "سوبرماركت / طلبات (تقديري)" : "SUPERMARKET (~)"}
            </FilterPill>
            <FilterPill active={priceMode === "hidden"} onClick={() => setPriceMode("hidden")}>
              {isAr ? "إخفاء الأسعار" : "HIDE PRICES"}
            </FilterPill>
          </div>
        </div>

        <div>
          <p className={styles.mutedText} style={{ marginBottom: 8 }}>
            {isAr ? "معدات المطبخ المتاحة:" : "Kitchen gear:"}
          </p>
          <div className={styles.rowWrap}>
            {ALL_GEAR.map((tag) => (
              <FilterPill key={tag} active={gear.includes(tag)} onClick={() => toggleGear(tag)}>
                {gearLabel(tag, lang)}
              </FilterPill>
            ))}
          </div>
        </div>

        <Button type="submit" variant="primary" size="lg" fullWidth data-testid="settings-save-btn">
          {isAr ? "حفظ وتحديث خطة الأسبوع" : "SAVE & REFRESH PLAN"}
        </Button>

        <div
          className={styles.rowBetween}
          style={{ borderTop: "1px solid var(--border-soft)", paddingTop: 14 }}
        >
          <div className={styles.rowWrap}>
            <Button variant="ghost" size="sm" onClick={() => void handleDownloadJson()}>
              <Download size={14} />
              <span>{isAr ? "تصدير نسخة JSON" : "EXPORT JSON"}</span>
            </Button>

            <label style={{ cursor: "pointer" }}>
              <input
                type="file"
                accept="application/json"
                style={{ display: "none" }}
                onChange={(e) => void handleUploadJson(e.target.files?.[0])}
              />
              <span
                className={styles.statChip}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 12px",
                }}
              >
                <Upload size={14} />
                <span>{isAr ? "استعادة JSON" : "RESTORE JSON"}</span>
              </span>
            </label>
          </div>

          <div className={styles.rowWrap}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onReplayTutorial}
              data-testid="replay-tutorial-btn"
            >
              <HelpCircle size={14} />
              <span>{isAr ? "إعادة جولة الشرح" : "REPLAY TUTORIAL"}</span>
            </Button>
            <Button
              variant="blush"
              size="sm"
              onClick={() => {
                onClose();
                onRerunOnboarding();
              }}
            >
              <RotateCcw size={14} />
              <span>{isAr ? "إعادة الإعداد السريع" : "RE-RUN SETUP"}</span>
            </Button>
          </div>
        </div>

        {backupMsg ? <p className={styles.mutedText}>{backupMsg}</p> : null}
      </form>
    </ModalSheet>
  );
}
