import { useEffect, useState } from "react";
import { DEFAULT_EQUIPMENT_CATALOG } from "storage-local";
import { Button, Card, GearTile, MetricPill, ProgressBar } from "./components/index.js";
import styles from "./App.module.css";

type Locale = "en" | "ar";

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

function readInitialLocale(): Locale {
  if (typeof window === "undefined") {
    return "en";
  }
  const param = new URLSearchParams(window.location.search).get("lang");
  return param === "ar" ? "ar" : "en";
}

export function App() {
  const [locale, setLocale] = useState<Locale>(readInitialLocale);
  const [equippedIds, setEquippedIds] = useState<ReadonlySet<string>>(
    () => new Set(BASELINE_EQUIPPED_IDS),
  );
  const [actionStatus, setActionStatus] = useState<"idle" | "ate" | "low_battery">("idle");

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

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
