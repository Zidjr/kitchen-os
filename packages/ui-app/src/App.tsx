import { useEffect, useMemo, useState } from "react";
import { DEFAULT_EQUIPMENT_CATALOG, type StoragePort } from "storage-local";
import { Button, Card, GearTile, Icon, MetricPill, ProgressBar } from "./components/index.js";
import { useTactileAudio } from "./design/useTactileAudio.js";
import { getDefaultBrowserStoragePort } from "./storage/workspaceStorage.js";
import { GearLockerView } from "./views/GearLockerView.js";
import { WeeklyPlannerView } from "./views/WeeklyPlannerView.js";
import { TodayCommandView } from "./views/TodayCommandView.js";
import { BatchModeView } from "./views/BatchModeView.js";
import { RecipeCodexView } from "./views/RecipeCodexView.js";
import styles from "./App.module.css";

export type Locale = "en" | "ar";
export type ThemeMode = "daylight" | "evening";
export type AppView = "specimen" | "gear" | "planner" | "today" | "batch" | "codex";

export interface AppProps {
  readonly storagePort?: StoragePort;
  readonly initialView?: AppView;
  readonly initialLocale?: Locale;
  readonly initialTheme?: ThemeMode;
}

const THEME_STORAGE_KEY = "kitchenos_theme_mode";

const BASELINE_EQUIPPED_IDS = [
  "single_hotplate",
  "deep_nonstick_pan",
  "electric_chopper",
  "hand_mixer",
  "fridge_freezer",
] as const;

const UPGRADE_RECIPE_DELTAS: Readonly<
  Record<string, { readonly en: string; readonly ar: string }>
> = {
  kettle: { en: "+1 fast brew", ar: "+1 تحضير" },
  air_fryer: { en: "+3 crisp", ar: "+3 مقرمش" },
  oven: { en: "+4 baked", ar: "+4 فرن" },
  microwave: { en: "+2 reheat", ar: "+2 تسخين" },
};

function readInitialLocale(explicit?: Locale): Locale {
  if (explicit) {
    return explicit;
  }
  if (typeof window === "undefined") {
    return "en";
  }
  const param = new URLSearchParams(window.location.search).get("lang");
  return param === "ar" ? "ar" : "en";
}

function readInitialTheme(explicit?: ThemeMode): ThemeMode {
  if (explicit) {
    return explicit;
  }
  if (typeof window === "undefined") {
    return "daylight";
  }
  const param = new URLSearchParams(window.location.search).get("theme");
  if (param === "evening" || param === "dark") {
    return "evening";
  }
  if (param === "daylight" || param === "light") {
    return "daylight";
  }
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "evening" ? "evening" : "daylight";
  } catch {
    return "daylight";
  }
}

function readInitialView(explicit?: AppView): AppView {
  if (explicit) {
    return explicit;
  }
  if (typeof window === "undefined") {
    return "specimen";
  }
  const param = new URLSearchParams(window.location.search).get("view");
  if (param === "gear") return "gear";
  if (param === "planner") return "planner";
  if (param === "today") return "today";
  if (param === "batch") return "batch";
  if (param === "codex") return "codex";
  return "specimen";
}

export function App({ storagePort, initialView, initialLocale, initialTheme }: AppProps = {}) {
  const [view, setView] = useState<AppView>(() => readInitialView(initialView));
  const [locale, setLocale] = useState<Locale>(() => readInitialLocale(initialLocale));
  const [theme, setTheme] = useState<ThemeMode>(() => readInitialTheme(initialTheme));
  const [equippedIds, setEquippedIds] = useState<ReadonlySet<string>>(
    () => new Set(BASELINE_EQUIPPED_IDS),
  );
  const [actionStatus, setActionStatus] = useState<"idle" | "ate" | "low_battery">("idle");
  const audio = useTactileAudio();

  const resolvedStoragePort = useMemo(
    () => storagePort ?? getDefaultBrowserStoragePort(),
    [storagePort],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore restricted storage in sandboxed iframes
    }
  }, [theme]);

  const handleToggleLocale = () => {
    setLocale((prev) => {
      const next = prev === "en" ? "ar" : "en";
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("lang", next);
        window.history.replaceState(null, "", url.toString());
      }
      return next;
    });
  };

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "daylight" ? "evening" : "daylight";
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (next === "evening") {
          url.searchParams.set("theme", "evening");
        } else {
          url.searchParams.delete("theme");
        }
        window.history.replaceState(null, "", url.toString());
      }
      return next;
    });
  };

  const handleSwitchView = (nextView: AppView) => {
    setView(nextView);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextView === "specimen") {
        url.searchParams.delete("view");
      } else {
        url.searchParams.set("view", nextView);
      }
      window.history.replaceState(null, "", url.toString());
    }
  };

  const toggleEquipment = (id: string) => {
    setEquippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const isAr = locale === "ar";
  const isEvening = theme === "evening";

  const renderHeaderUtilityToggles = () => (
    <>
      <button
        type="button"
        className={
          isEvening
            ? `${styles.iconToggleBtn} ${styles.iconToggleBtnActive}`
            : styles.iconToggleBtn
        }
        data-testid="theme-toggle"
        aria-pressed={isEvening}
        aria-label={
          isAr
            ? isEvening
              ? "التبديل إلى وضع النهار"
              : "التبديل إلى وضع الموقد المسائي الداكن"
            : isEvening
              ? "Switch to Daylight Kitchen"
              : "Switch to Evening Stovetop Dark"
        }
        onClick={handleToggleTheme}
      >
        <Icon name={isEvening ? "sun" : "moon"} size="md" rtl="never" />
      </button>

      <button
        type="button"
        className={
          audio.muted
            ? styles.iconToggleBtn
            : `${styles.iconToggleBtn} ${styles.iconToggleBtnActive}`
        }
        data-testid="audio-mute-toggle"
        aria-pressed={audio.muted}
        aria-label={
          isAr
            ? audio.muted
              ? "تشغيل أصوات المطبخ"
              : "كتم أصوات المطبخ"
            : audio.muted
              ? "Unmute kitchen audio"
              : "Mute kitchen audio"
        }
        onClick={audio.toggleMute}
      >
        <Icon name={audio.muted ? "volume-x" : "volume-2"} size="md" rtl="never" />
      </button>

      <Button variant="secondary" data-testid="locale-toggle" onClick={handleToggleLocale}>
        {isAr ? "English (LTR)" : "العربية (RTL)"}
      </Button>
    </>
  );

  const renderBottomNav = () => (
    <nav
      className={styles.bottomNav}
      aria-label={isAr ? "التنقل الرئيسي" : "Primary navigation"}
      data-testid="bottom-thumb-nav"
    >
      <button
        type="button"
        className={view === "today" ? `${styles.bottomTab} ${styles.bottomTabActive}` : styles.bottomTab}
        data-testid="bottom-nav-today"
        aria-current={view === "today" ? "page" : undefined}
        onClick={() => handleSwitchView("today")}
      >
        <Icon name="flame" size="sm" rtl="never" />
        <span>{isAr ? "اليوم" : "Today"}</span>
      </button>
      <button
        type="button"
        className={view === "codex" ? `${styles.bottomTab} ${styles.bottomTabActive}` : styles.bottomTab}
        data-testid="bottom-nav-codex"
        aria-current={view === "codex" ? "page" : undefined}
        onClick={() => handleSwitchView("codex")}
      >
        <Icon name="bookmark" size="sm" rtl="never" />
        <span>{isAr ? "الدليل" : "Codex"}</span>
      </button>
      <button
        type="button"
        className={view === "gear" ? `${styles.bottomTab} ${styles.bottomTabActive}` : styles.bottomTab}
        data-testid="bottom-nav-gear"
        aria-current={view === "gear" ? "page" : undefined}
        onClick={() => handleSwitchView("gear")}
      >
        <Icon name="granite_pan" size="sm" rtl="never" />
        <span>{isAr ? "الأدوات" : "Locker"}</span>
      </button>
      <button
        type="button"
        className={view === "batch" ? `${styles.bottomTab} ${styles.bottomTabActive}` : styles.bottomTab}
        data-testid="bottom-nav-batch"
        aria-current={view === "batch" ? "page" : undefined}
        onClick={() => handleSwitchView("batch")}
      >
        <Icon name="chef-hat" size="sm" rtl="never" />
        <span>{isAr ? "التجهيز" : "Batch"}</span>
      </button>
    </nav>
  );

  if (view === "gear") {
    return (
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.headingGroup}>
            <span className={styles.workspaceKicker} dir="auto">
              {isAr ? "مطبخ بدون تعقيد · إعداد المطبخ" : "Kitchen OS · Gear Pegboard"}
            </span>
            <h1 className={styles.pageTitle} dir="auto">
              {isAr ? "خزانة أدوات المطبخ" : "Kitchen Gear Locker"}
            </h1>
          </div>
          <div className={styles.topActions}>
            <nav className={styles.navGroup} aria-label={isAr ? "التنقل" : "Workspace views"}>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-today"
                onClick={() => handleSwitchView("today")}
              >
                {isAr ? "اليوم" : "Today"}
              </Button>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-codex"
                onClick={() => handleSwitchView("codex")}
              >
                {isAr ? "الدليل" : "Codex"}
              </Button>
              <Button
                variant="primary"
                size="md"
                data-testid="nav-view-gear"
                onClick={() => handleSwitchView("gear")}
              >
                {isAr ? "خزانة الأدوات" : "Gear Locker"}
              </Button>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-specimen"
                onClick={() => handleSwitchView("specimen")}
              >
                {isAr ? "مختبر التصميم" : "Specimen"}
              </Button>
            </nav>
            {renderHeaderUtilityToggles()}
          </div>
        </header>

        <GearLockerView storagePort={resolvedStoragePort} locale={locale} />
        {renderBottomNav()}
      </div>
    );
  }

  if (view === "planner") {
    return (
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.headingGroup}>
            <span className={styles.workspaceKicker} dir="auto">
              {isAr ? "مطبخ بدون تعقيد · مخطط الأسبوع" : "Kitchen OS · Weekly Planner"}
            </span>
            <h1 className={styles.pageTitle} dir="auto">
              {isAr ? "مخطط الأسبوع وقائمة المشتريات" : "Weekly Planner & Grocery List"}
            </h1>
          </div>
          <div className={styles.topActions}>
            <nav className={styles.navGroup} aria-label={isAr ? "التنقل" : "Workspace views"}>
              <Button
                variant="primary"
                size="md"
                data-testid="nav-view-planner"
                onClick={() => handleSwitchView("planner")}
              >
                {isAr ? "خطة الأسبوع" : "Weekly Planner"}
              </Button>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-codex"
                onClick={() => handleSwitchView("codex")}
              >
                {isAr ? "الدليل" : "Codex"}
              </Button>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-gear"
                onClick={() => handleSwitchView("gear")}
              >
                {isAr ? "خزانة الأدوات" : "Gear Locker"}
              </Button>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-specimen"
                onClick={() => handleSwitchView("specimen")}
              >
                {isAr ? "مختبر التصميم" : "Specimen"}
              </Button>
            </nav>
            {renderHeaderUtilityToggles()}
          </div>
        </header>

        <WeeklyPlannerView
          storagePort={resolvedStoragePort}
          locale={locale}
          onNavigateGear={() => handleSwitchView("gear")}
        />
        {renderBottomNav()}
      </div>
    );
  }

  if (view === "today" || view === "batch" || view === "codex") {
    return (
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.headingGroup}>
            <span className={styles.workspaceKicker} dir="auto">
              {view === "today"
                ? isAr
                  ? "مطبخ بدون تعقيد · لوحة اليوم"
                  : "Kitchen OS · Today Workbench"
                : view === "codex"
                  ? isAr
                    ? "مطبخ بدون تعقيد · دليل الوصفات"
                    : "Kitchen OS · Recipe Codex"
                  : isAr
                    ? "مطبخ بدون تعقيد · وضع التجهيز"
                    : "Kitchen OS · Cook & Batch Cockpit"}
            </span>
            <h1 className={styles.pageTitle} dir="auto">
              {view === "today"
                ? isAr
                  ? "لوحة تنفيذ اليوم"
                  : "Today Command Center"
                : view === "codex"
                  ? isAr
                    ? "دليل الوصفات والمكونات"
                    : "Recipe Codex"
                  : isAr
                    ? "مرافق التجهيز بإبقاء الشاشة مضاءة"
                    : "Wake-Locked Batch Companion"}
            </h1>
          </div>
          <div className={styles.topActions}>
            <nav className={styles.navGroup} aria-label={isAr ? "التنقل" : "Workspace views"}>
              <Button
                variant={view === "today" ? "primary" : "quiet"}
                size="md"
                data-testid="nav-view-today"
                onClick={() => handleSwitchView("today")}
              >
                {isAr ? "اليوم" : "Today"}
              </Button>
              <Button
                variant={view === "codex" ? "primary" : "quiet"}
                size="md"
                data-testid="nav-view-codex"
                onClick={() => handleSwitchView("codex")}
              >
                {isAr ? "الدليل" : "Codex"}
              </Button>
              <Button
                variant={view === "batch" ? "primary" : "quiet"}
                size="md"
                data-testid="nav-view-batch"
                onClick={() => handleSwitchView("batch")}
              >
                {isAr ? "وضع التجهيز" : "Batch Mode"}
              </Button>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-planner"
                onClick={() => handleSwitchView("planner")}
              >
                {isAr ? "خطة الأسبوع" : "Weekly Planner"}
              </Button>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-gear"
                onClick={() => handleSwitchView("gear")}
              >
                {isAr ? "خزانة الأدوات" : "Gear Locker"}
              </Button>
              <Button
                variant="quiet"
                size="md"
                data-testid="nav-view-specimen"
                onClick={() => handleSwitchView("specimen")}
              >
                {isAr ? "مختبر التصميم" : "Specimen"}
              </Button>
            </nav>
            {renderHeaderUtilityToggles()}
          </div>
        </header>

        {view === "today" ? (
          <TodayCommandView
            storagePort={resolvedStoragePort}
            locale={locale}
            onNavigateBatch={() => handleSwitchView("batch")}
            onNavigateCodex={() => handleSwitchView("codex")}
          />
        ) : view === "codex" ? (
          <RecipeCodexView
            storagePort={resolvedStoragePort}
            locale={locale}
            onNavigateGear={() => handleSwitchView("gear")}
            onNavigateBatch={() => handleSwitchView("batch")}
          />
        ) : (
          <BatchModeView storagePort={resolvedStoragePort} locale={locale} />
        )}
        {renderBottomNav()}
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <header className={styles.topBar}>
        <div className={styles.headingGroup}>
          <span className={styles.kicker}>
            {isAr ? "مختبر المكونات والأدوات · المعاينة" : "Kitchen OS · Token Workbench"}
          </span>
          <h1 className={styles.pageTitle}>
            {isAr ? "طاولة العمل للمطبخ العملي" : "Tactile Culinary Workbench"}
          </h1>
        </div>
        <div className={styles.topActions}>
          <MetricPill
            data-testid="equipped-count"
            label={isAr ? "أدوات متاحة" : "Equipped gear"}
            value={`${equippedIds.size}/${DEFAULT_EQUIPMENT_CATALOG.length}`}
            tone="sage"
          />
          {renderHeaderUtilityToggles()}
        </div>
      </header>

      <main className={styles.workbenchGrid}>
        <section className={styles.primaryColumn}>
          <Card
            surface="elevated"
            padding="lg"
            title={
              isAr
                ? "الوجبة التالية: صدور دجاج في الطاسة المغطاة"
                : "Next Assembly: Covered-Skillet Spiced Chicken"
            }
            subtitle={
              isAr
                ? "بديل طاسة بغطاء بدون فرن · وعاءان فقط"
                : "Covered-pan stovetop workaround · single hotplate lane"
            }
            headerAction={
              <MetricPill
                label={isAr ? "بديل معتمد" : "WORKAROUND"}
                value="8"
                unit={isAr ? "د" : "min"}
                tone="amber"
              />
            }
          >
            <div className={styles.pillCluster}>
              <MetricPill
                label={isAr ? "بروتين" : "Protein"}
                value="46"
                unit={isAr ? "جم" : "g"}
                tone="sage"
              />
              <MetricPill
                label={isAr ? "دهون" : "Fat"}
                value="6.5"
                unit={isAr ? "جم" : "g"}
                tone="neutral"
              />
              <MetricPill
                label={isAr ? "تكلفة الوجبة" : "Cost"}
                value="41"
                unit={isAr ? "جنيه" : "EGP"}
                tone="cobalt"
              />
              <MetricPill
                label={isAr ? "أواني الغسيل" : "Dishes"}
                value="2"
                unit={isAr ? "قطعة" : "max"}
                tone="neutral"
              />
            </div>

            <div className={styles.actionRow}>
              <Button variant="primary" size="lg" onClick={() => setActionStatus("ate")} fullWidth>
                {isAr ? "تمت الوجبة" : "Ate This"}
              </Button>
              <Button variant="escape" size="lg" onClick={() => setActionStatus("low_battery")}>
                {isAr ? "طاقة منخفضة اليوم" : "Low Battery Today"}
              </Button>
              <Button variant="quiet" onClick={() => setActionStatus("idle")}>
                {isAr ? "تبديل" : "Shuffle"}
              </Button>
            </div>

            {actionStatus !== "idle" ? (
              <p className={styles.statusNote} data-testid="specimen-action-status" dir="auto">
                {actionStatus === "ate"
                  ? isAr
                    ? "تم تسجيل الوجبة تلقائيا (46 جم بروتين)"
                    : "Planned meal checked off (46 g protein recorded)"
                  : isAr
                    ? "تم تأجيل المكونات 24 ساعة لوجبة بدون تقطيع"
                    : "Evening switched to <=5 min No-Chop plate; batch shifted +24h"}
              </p>
            ) : null}
          </Card>

          <Card
            surface="inset"
            padding="md"
            title={isAr ? "مؤشر البروتين اليومي" : "Daily Protein Floor"}
            subtitle={
              isAr ? "أرقام محايدة بدون تتبع يدوي" : "Neutral telemetry without manual logging"
            }
          >
            <ProgressBar
              label={isAr ? "هدف البروتين" : "Daily Protein Floor"}
              value={118}
              max={130}
              valueText={isAr ? "118 / 130 جم بروتين" : "118 / 130 g protein"}
              tone="sage"
              thresholdPct={85}
              helperText={
                isAr
                  ? "الحلوى الليلية تغطي 28 جم بروتين المتبقية"
                  : "Planned Quraish Tiramisu slot completes the remaining 28 g protein"
              }
            />
          </Card>

          <Card
            surface="reward"
            padding="md"
            title={
              isAr ? "تيراميسو بروتين بالقريش والإسبريسو" : "Quraish Espresso Protein Tiramisu"
            }
            subtitle={
              isAr
                ? "بدون فرن · 4 دقائق تحضير بالكبة والمضرب"
                : "No-bake dessert slot · chopper + hand mixer"
            }
            headerAction={
              <MetricPill
                label={isAr ? "مكافأة يومية" : "Dessert Slot"}
                value="220"
                unit={isAr ? "سعرة" : "kcal"}
                tone="dessert"
              />
            }
          >
            <div className={styles.pillCluster}>
              <MetricPill
                label={isAr ? "بروتين" : "Protein"}
                value="31"
                unit={isAr ? "جم" : "g"}
                tone="dessert"
              />
              <MetricPill
                label={isAr ? "دهون" : "Fat"}
                value="3.5"
                unit={isAr ? "جم" : "g"}
                tone="neutral"
              />
              <MetricPill
                label={isAr ? "الوقت" : "Prep"}
                value="4"
                unit={isAr ? "د" : "min"}
                tone="sage"
              />
              <MetricPill
                label={isAr ? "التكلفة" : "Batch"}
                value="29"
                unit={isAr ? "جنيه" : "EGP"}
                tone="terracotta"
              />
            </div>
          </Card>
        </section>

        <section className={styles.secondaryColumn}>
          <Card
            surface="default"
            padding="md"
            title={isAr ? "أدوات المطبخ المتاحة" : "Kitchen Loadout Rack"}
            subtitle={
              isAr
                ? "تحديد الأدوات لفلترة الوصفات بدون فرن أو ميكروويف"
                : "Capability tiles gate recipes to your real hardware"
            }
          >
            <div className={styles.gearGrid}>
              {DEFAULT_EQUIPMENT_CATALOG.map((item) => {
                const delta = UPGRADE_RECIPE_DELTAS[item.id];
                const previewText = delta ? (isAr ? delta.ar : delta.en) : undefined;
                return (
                  <GearTile
                    key={item.id}
                    item={item}
                    equipped={equippedIds.has(item.id)}
                    locale={locale}
                    unlockPreviewText={previewText}
                    onToggle={toggleEquipment}
                  />
                );
              })}
            </div>
          </Card>
        </section>
      </main>
      {renderBottomNav()}
    </div>
  );
}
