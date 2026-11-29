import { useEffect, useMemo, useState } from "react";
import { DEFAULT_EQUIPMENT_CATALOG, type StoragePort } from "storage-local";
import { Button, Card, GearTile, MetricPill, ProgressBar } from "./components/index.js";
import { getDefaultBrowserStoragePort } from "./storage/workspaceStorage.js";
import { GearLockerView } from "./views/GearLockerView.js";
import { WeeklyPlannerView } from "./views/WeeklyPlannerView.js";
import { TodayCommandView } from "./views/TodayCommandView.js";
import { BatchModeView } from "./views/BatchModeView.js";
import styles from "./App.module.css";

export type Locale = "en" | "ar";
export type AppView = "specimen" | "gear" | "planner" | "today" | "batch";

export interface AppProps {
  readonly storagePort?: StoragePort;
  readonly initialView?: AppView;
  readonly initialLocale?: Locale;
}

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
  kettle: { en: "+1 fast brew", ar: "+١ تحضير" },
  air_fryer: { en: "+3 crisp", ar: "+٣ مقرمش" },
  oven: { en: "+4 baked", ar: "+٤ فرن" },
  microwave: { en: "+2 reheat", ar: "+٢ تسخين" },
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

function readInitialView(explicit?: AppView): AppView {
  if (explicit) {
    return explicit;
  }
  if (typeof window === "undefined") {
    return "specimen";
  }
  const param = new URLSearchParams(window.location.search).get("view");
  if (param === "gear") {
    return "gear";
  }
  if (param === "planner") {
    return "planner";
  }
  if (param === "today") {
    return "today";
  }
  if (param === "batch") {
    return "batch";
  }
  return "specimen";
}

export function App({ storagePort, initialView, initialLocale }: AppProps = {}) {
  const [view, setView] = useState<AppView>(() => readInitialView(initialView));
  const [locale, setLocale] = useState<Locale>(() => readInitialLocale(initialLocale));
  const [equippedIds, setEquippedIds] = useState<ReadonlySet<string>>(
    () => new Set(BASELINE_EQUIPPED_IDS),
  );
  const [actionStatus, setActionStatus] = useState<"idle" | "ate" | "low_battery">("idle");

  const resolvedStoragePort = useMemo(
    () => storagePort ?? getDefaultBrowserStoragePort(),
    [storagePort],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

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

  if (view === "gear") {
    return (
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.headingGroup}>
            <span className={styles.workspaceKicker} dir="auto">
              {isAr ? "مطبخ بدون تعقيد · إعداد المطبخ" : "Kitchen OS · SLICE-08"}
            </span>
            <h1 className={styles.pageTitle} dir="auto">
              {isAr ? "خزانة أدوات المطبخ" : "Kitchen Gear Locker"}
            </h1>
          </div>
          <div className={styles.topActions}>
            <nav className={styles.navGroup} aria-label={isAr ? "التنقل" : "Workspace views"}>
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
            <Button variant="secondary" data-testid="locale-toggle" onClick={handleToggleLocale}>
              {isAr ? "English (LTR)" : "العربية (RTL)"}
            </Button>
          </div>
        </header>

        <GearLockerView storagePort={resolvedStoragePort} locale={locale} />
      </div>
    );
  }

  if (view === "planner") {
    return (
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.headingGroup}>
            <span className={styles.workspaceKicker} dir="auto">
              {isAr ? "مطبخ بدون تعقيد · مخطط الأسبوع" : "Kitchen OS · SLICE-09"}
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
            <Button variant="secondary" data-testid="locale-toggle" onClick={handleToggleLocale}>
              {isAr ? "English (LTR)" : "العربية (RTL)"}
            </Button>
          </div>
        </header>

        <WeeklyPlannerView
          storagePort={resolvedStoragePort}
          locale={locale}
          onNavigateGear={() => handleSwitchView("gear")}
        />
      </div>
    );
  }

  if (view === "today" || view === "batch") {
    return (
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.headingGroup}>
            <span className={styles.workspaceKicker} dir="auto">
              {view === "today"
                ? isAr
                  ? "مطبخ بدون تعقيد · لوحة اليوم"
                  : "Kitchen OS · SLICE-10"
                : isAr
                  ? "مطبخ بدون تعقيد · وضع التجهيز"
                  : "Kitchen OS · Batch Mode"}
            </span>
            <h1 className={styles.pageTitle} dir="auto">
              {view === "today"
                ? isAr
                  ? "لوحة تنفيذ اليوم"
                  : "Today Command Center"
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
            <Button variant="secondary" data-testid="locale-toggle" onClick={handleToggleLocale}>
              {isAr ? "English (LTR)" : "العربية (RTL)"}
            </Button>
          </div>
        </header>

        {view === "today" ? (
          <TodayCommandView
            storagePort={resolvedStoragePort}
            locale={locale}
            onNavigateBatch={() => handleSwitchView("batch")}
          />
        ) : (
          <BatchModeView storagePort={resolvedStoragePort} locale={locale} />
        )}
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <header className={styles.topBar}>
        <div className={styles.headingGroup}>
          <span className={styles.kicker}>
            {isAr ? "مختبر المكونات والأدوات · المعاينة ٠٧" : "Kitchen OS · Token Workbench"}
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
          <Button
            variant="secondary"
            data-testid="locale-toggle"
            onClick={() => setLocale((prev) => (prev === "en" ? "ar" : "en"))}
          >
            {isAr ? "English (LTR)" : "العربية (RTL)"}
          </Button>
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
                    ? "تم تسجيل الوجبة تلقائيا (٤٦ جم بروتين)"
                    : "Planned meal checked off (46 g protein recorded)"
                  : isAr
                    ? "تم تأجيل المكونات ٢٤ ساعة لوجبة بدون تقطيع"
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
                  ? "الحلوى الليلية تغطي ٢٨ جم بروتين المتبقية"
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
                ? "بدون فرن · ٤ دقائق تحضير بالكبة والمضرب"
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
    </div>
  );
}
