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
import { GuideView } from "./views/GuideView.js";
import { BrochureView } from "./views/BrochureView.js";
import { ONBOARDING_DONE_KEY, SettingsProfileDrawer } from "./views/SettingsProfileDrawer.js";
import styles from "./App.module.css";

export type Locale = "en" | "ar";
export type ThemeMode = "daylight" | "evening";
export type AppView =
  | "specimen"
  | "gear"
  | "planner"
  | "today"
  | "batch"
  | "codex"
  | "guide"
  | "brochure";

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
  kettle: { en: "+1 fast brew", ar: "+1 تحضير سريع" },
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
    return "today";
  }
  const param = new URLSearchParams(window.location.search).get("view");
  if (param === "gear") return "gear";
  if (param === "planner") return "planner";
  if (param === "today") return "today";
  if (param === "batch") return "batch";
  if (param === "codex") return "codex";
  if (param === "specimen") return "specimen";
  if (param === "guide") return "guide";
  if (param === "brochure") return "brochure";
  const path = window.location.pathname.replace(/\/+$/, "");
  if (path === "/guide") return "guide";
  if (path === "/brochure") return "brochure";
  return "today";
}

function shouldAutoOpenOnboarding(explicitView?: AppView): boolean {
  if (explicitView !== undefined) return false;
  if (typeof window === "undefined") return false;
  if (import.meta.env.MODE === "test") return false;
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.replace(/\/+$/, "");
  if (params.has("view") || params.has("autostart") || path === "/guide" || path === "/brochure") {
    return false;
  }
  try {
    return window.localStorage.getItem(ONBOARDING_DONE_KEY) !== "1";
  } catch {
    return false;
  }
}

export function App({ storagePort, initialView, initialLocale, initialTheme }: AppProps = {}) {
  const [view, setView] = useState<AppView>(() => readInitialView(initialView));
  const [locale, setLocale] = useState<Locale>(() => readInitialLocale(initialLocale));
  const [theme, setTheme] = useState<ThemeMode>(() => readInitialTheme(initialTheme));
  const [settingsOpen, setSettingsOpen] = useState<boolean>(() =>
    shouldAutoOpenOnboarding(initialView),
  );
  const [onboardingMode, setOnboardingMode] = useState<boolean>(() =>
    shouldAutoOpenOnboarding(initialView),
  );
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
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

  const applyLocale = (next: Locale) => {
    setLocale(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", next);
      window.history.replaceState(null, "", url.toString());
    }
  };

  const handleToggleLocale = () => {
    applyLocale(locale === "en" ? "ar" : "en");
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
      if (nextView === "today") {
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

  const renderPrimaryTopNav = () => (
    <nav className={styles.navGroup} aria-label={isAr ? "الأقسام الرئيسية" : "Primary sections"}>
      <Button
        variant={view === "today" ? "primary" : "quiet"}
        size="md"
        data-testid="nav-view-today"
        onClick={() => handleSwitchView("today")}
      >
        {isAr ? "اليوم" : "Today"}
      </Button>
      <Button
        variant={view === "planner" ? "primary" : "quiet"}
        size="md"
        data-testid="nav-view-planner"
        onClick={() => handleSwitchView("planner")}
      >
        {isAr ? "الخطة والمشتريات" : "Plan & Shop"}
      </Button>
      <Button
        variant={view === "codex" ? "primary" : "quiet"}
        size="md"
        data-testid="nav-view-codex"
        onClick={() => handleSwitchView("codex")}
      >
        {isAr ? "الوصفات" : "Recipes"}
      </Button>
      <Button
        variant={view === "gear" ? "primary" : "quiet"}
        size="md"
        data-testid="nav-view-gear"
        onClick={() => handleSwitchView("gear")}
      >
        {isAr ? "معدات المطبخ" : "My Kitchen Gear"}
      </Button>
    </nav>
  );

  const renderHeaderUtilityToggles = () => (
    <>
      <button
        type="button"
        className={styles.iconToggleBtn}
        data-testid="help-guide-button"
        aria-label={isAr ? "دليل التشغيل والكتيّب" : "Field Manual & Help"}
        onClick={() => handleSwitchView("guide")}
      >
        <Icon name="help-circle" size="md" rtl="never" />
      </button>

      <button
        type="button"
        className={
          settingsOpen
            ? `${styles.iconToggleBtn} ${styles.iconToggleBtnActive}`
            : styles.iconToggleBtn
        }
        data-testid="settings-open-button"
        aria-label={isAr ? "الإعدادات والملف الشخصي" : "Settings & Kitchen Profile"}
        onClick={() => {
          setOnboardingMode(false);
          setSettingsOpen(true);
        }}
      >
        <Icon name="settings" size="md" rtl="never" />
      </button>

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
              ? "التبديل لوضع النهار"
              : "التبديل لوضع المساء الداكن"
            : isEvening
              ? "Switch to Daylight Kitchen"
              : "Switch to Evening Dark Mode"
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
        {isAr ? "English" : "العربية"}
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
        className={view === "planner" ? `${styles.bottomTab} ${styles.bottomTabActive}` : styles.bottomTab}
        data-testid="bottom-nav-planner"
        aria-label={isAr ? "الخطة والمشتريات" : "Plan & Shop"}
        aria-current={view === "planner" ? "page" : undefined}
        onClick={() => handleSwitchView("planner")}
      >
        <Icon name="calendar-days" size="sm" rtl="never" />
        <span>{isAr ? "الخطة" : "Plan"}</span>
      </button>
      <button
        type="button"
        className={view === "codex" ? `${styles.bottomTab} ${styles.bottomTabActive}` : styles.bottomTab}
        data-testid="bottom-nav-codex"
        aria-label={isAr ? "الوصفات" : "Recipes"}
        aria-current={view === "codex" ? "page" : undefined}
        onClick={() => handleSwitchView("codex")}
      >
        <Icon name="bookmark" size="sm" rtl="never" />
        <span>{isAr ? "الوصفات" : "Recipes"}</span>
      </button>
      <button
        type="button"
        className={view === "gear" ? `${styles.bottomTab} ${styles.bottomTabActive}` : styles.bottomTab}
        data-testid="bottom-nav-gear"
        aria-label={isAr ? "معدات المطبخ" : "My Kitchen Gear"}
        aria-current={view === "gear" ? "page" : undefined}
        onClick={() => handleSwitchView("gear")}
      >
        <Icon name="granite_pan" size="sm" rtl="never" />
        <span>{isAr ? "المعدات" : "Gear"}</span>
      </button>
    </nav>
  );

  const renderSettingsDrawer = () => (
    <SettingsProfileDrawer
      open={settingsOpen}
      isOnboarding={onboardingMode}
      storagePort={resolvedStoragePort}
      locale={locale}
      onChangeLocale={applyLocale}
      onOpenGuide={() => {
        setSettingsOpen(false);
        setOnboardingMode(false);
        handleSwitchView("guide");
      }}
      onOpenBrochure={() => {
        setSettingsOpen(false);
        setOnboardingMode(false);
        handleSwitchView("brochure");
      }}
      onProfileSaved={() => {
        setWorkspaceVersion((v) => v + 1);
      }}
      onClose={() => {
        setSettingsOpen(false);
        setOnboardingMode(false);
      }}
    />
  );

  if (view === "guide") {
    return (
      <GuideView
        storagePort={resolvedStoragePort}
        locale={locale}
        theme={theme}
        onToggleLocale={handleToggleLocale}
        onToggleTheme={handleToggleTheme}
        onOpenBrochure={() => handleSwitchView("brochure")}
        onNavigateApp={(next) => handleSwitchView(next)}
      />
    );
  }

  if (view === "brochure") {
    return (
      <BrochureView
        locale={locale}
        theme={theme}
        onToggleLocale={handleToggleLocale}
        onToggleTheme={handleToggleTheme}
        onOpenGuide={() => handleSwitchView("guide")}
        onEnterApp={() => handleSwitchView("today")}
      />
    );
  }

  if (view === "specimen") {
    return (
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.headingGroup}>
            <span className={styles.kicker}>
              {isAr ? "مطبخ منظم · معاينة التصميم" : "Kitchen OS · Design Workbench"}
            </span>
            <h1 className={styles.pageTitle}>
              {isAr ? "طاولة العمل للمطبخ العملي" : "Tactile Culinary Workbench"}
            </h1>
          </div>
          <div className={styles.topActions}>
            {renderPrimaryTopNav()}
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
                  ? "الوجبة الجاية: صدور دجاج في الطاسة المغطاة"
                  : "Next Meal: Covered-Skillet Spiced Chicken"
              }
              subtitle={
                isAr
                  ? "بطريقة بديلة في طاسة بغطاء بدون فرن · وعاءان بس"
                  : "Covered-pan stovetop workaround · single hotplate lane"
              }
              headerAction={
                <MetricPill
                  label={isAr ? "بطريقة بديلة" : "WORKAROUND"}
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
                  label={isAr ? "التكلفة" : "Cost"}
                  value="41"
                  unit={isAr ? "ج.م" : "EGP"}
                  tone="cobalt"
                />
                <MetricPill
                  label={isAr ? "مواعين" : "Dishes"}
                  value="2"
                  unit={isAr ? "قطعة" : "max"}
                  tone="neutral"
                />
              </div>

              <div className={styles.actionRow}>
                <Button variant="primary" size="lg" onClick={() => setActionStatus("ate")} fullWidth>
                  {isAr ? "أكلت الوجبة" : "Ate This"}
                </Button>
                <Button variant="escape" size="lg" onClick={() => setActionStatus("low_battery")}>
                  {isAr ? "تعبان النهاردة؟" : "Low Energy Today"}
                </Button>
                <Button variant="quiet" onClick={() => setActionStatus("idle")}>
                  {isAr ? "تبديل" : "Shuffle"}
                </Button>
              </div>

              {actionStatus !== "idle" ? (
                <p className={styles.statusNote} data-testid="specimen-action-status" dir="auto">
                  {actionStatus === "ate"
                    ? isAr
                      ? "تم تسجيل الوجبة تلقائياً (46 جم بروتين)"
                      : "Planned meal checked off (46 g protein recorded)"
                    : isAr
                      ? "تم تبديل العشا لوجبة 5 دقايق بدون تقطيع"
                      : "Evening switched to 5-min quick plate; prep shifted +24h"}
                </p>
              ) : null}
            </Card>

            <Card
              surface="inset"
              padding="md"
              title={isAr ? "هدف البروتين اليومي" : "Daily Protein Goal"}
              subtitle={
                isAr ? "أرقام واضحة بدون تسجيل يدوي" : "Clear daily progress without manual logging"
              }
            >
              <ProgressBar
                label={isAr ? "هدف البروتين" : "Daily Protein Goal"}
                value={118}
                max={130}
                valueText={isAr ? "118 / 130 جم بروتين" : "118 / 130 g protein"}
                tone="sage"
                thresholdPct={85}
                helperText={
                  isAr
                    ? "تحلية البروتين اليومية بتكمل باقي الـ 28 جم بروتين"
                    : "Your planned Quraish Tiramisu completes the remaining 28 g protein"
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
                  ? "بدون فرن · 4 دقايق تحضير بالكبة والمضرب"
                  : "No-bake sweet treat · chopper + hand mixer"
              }
              headerAction={
                <MetricPill
                  label={isAr ? "تحلية اليوم" : "Sweet Treat"}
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
                  label={isAr ? "التكلفة" : "Cost"}
                  value="29"
                  unit={isAr ? "ج.م" : "EGP"}
                  tone="terracotta"
                />
              </div>
            </Card>
          </section>

          <section className={styles.secondaryColumn}>
            <Card
              surface="default"
              padding="md"
              title={isAr ? "معدات المطبخ المتاحة" : "My Kitchen Gear"}
              subtitle={
                isAr
                  ? "اختار أجهزتك الفعلية لفلترة الوصفات المناسبة لمطبخك"
                  : "Pick the appliances you own to filter playable recipes"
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
        {renderSettingsDrawer()}
      </div>
    );
  }

  const headerKicker =
    view === "today"
      ? isAr
        ? "مطبخ منظم · لوحة اليوم"
        : "Kitchen OS · Daily Hub"
      : view === "planner"
        ? isAr
          ? "مطبخ منظم · الخطة والمشتريات"
          : "Kitchen OS · Plan & Shop"
        : view === "codex"
          ? isAr
            ? "مطبخ منظم · كتاب الوصفات"
            : "Kitchen OS · Recipe Library"
          : view === "gear"
            ? isAr
              ? "مطبخ منظم · معدات المطبخ"
              : "Kitchen OS · My Kitchen Gear"
            : isAr
              ? "مطبخ منظم · وضع الطبخ والتحضير"
              : "Kitchen OS · Cook & Prep Mode";

  const headerTitle =
    view === "today"
      ? isAr
        ? "وجبات النهاردة"
        : "Today in the Kitchen"
      : view === "planner"
        ? isAr
          ? "الخطة الأسبوعية والمشتريات"
          : "Weekly Plan & Grocery List"
        : view === "codex"
          ? isAr
            ? "الوصفات والتحضير المسبق"
            : "Recipes & Prep Ahead"
          : view === "gear"
            ? isAr
              ? "معدات المطبخ المتاحة"
              : "My Kitchen Gear"
            : isAr
              ? "وضع الطبخ (الشاشة تفضل منورة)"
              : "Cook & Batch Mode";

  return (
    <div className={styles.shell}>
      <header className={styles.topBar}>
        <div className={styles.headingGroup}>
          <span className={styles.workspaceKicker} dir="auto">
            {headerKicker}
          </span>
          <h1 className={styles.pageTitle} dir="auto">
            {headerTitle}
          </h1>
        </div>
        <div className={styles.topActions}>
          {renderPrimaryTopNav()}
          {view === "batch" ? (
            <Button
              variant="secondary"
              size="md"
              data-testid="batch-back-today"
              onClick={() => handleSwitchView("today")}
            >
              {isAr ? "رجوع لليوم" : "Back to Today"}
            </Button>
          ) : null}
          {renderHeaderUtilityToggles()}
        </div>
      </header>

      {view === "today" ? (
        <TodayCommandView
          key={`today-${workspaceVersion}`}
          storagePort={resolvedStoragePort}
          locale={locale}
          onNavigateBatch={() => handleSwitchView("batch")}
          onNavigateCodex={() => handleSwitchView("codex")}
          onNavigatePlanner={() => handleSwitchView("planner")}
        />
      ) : view === "planner" ? (
        <WeeklyPlannerView
          key={`planner-${workspaceVersion}`}
          storagePort={resolvedStoragePort}
          locale={locale}
          onNavigateGear={() => handleSwitchView("gear")}
          onNavigateBatch={() => handleSwitchView("batch")}
        />
      ) : view === "codex" ? (
        <RecipeCodexView
          key={`codex-${workspaceVersion}`}
          storagePort={resolvedStoragePort}
          locale={locale}
          onNavigateGear={() => handleSwitchView("gear")}
          onNavigateBatch={() => handleSwitchView("batch")}
        />
      ) : view === "gear" ? (
        <GearLockerView
          key={`gear-${workspaceVersion}`}
          storagePort={resolvedStoragePort}
          locale={locale}
        />
      ) : (
        <BatchModeView
          key={`batch-${workspaceVersion}`}
          storagePort={resolvedStoragePort}
          locale={locale}
        />
      )}

      {renderBottomNav()}
      {renderSettingsDrawer()}
    </div>
  );
}
