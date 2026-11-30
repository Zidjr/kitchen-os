import { DEFAULT_EQUIPMENT_CATALOG } from "storage-local";
import { Button, Icon } from "../components/index.js";
import { DishCard } from "./media/DishCard.js";
import {
  BudgetCrossOffSandbox,
  GearFilterSandbox,
  ProteinSweetTreatSandbox,
  WavePrepVarietySandbox,
} from "./guide/GuideSandboxes.js";
import { BrochureQrCode } from "./guide/GuideDiagrams.js";
import {
  BROCHURE_CONTENT,
  pickText,
  type CulinaryPillar,
  type GuideLocale,
} from "../state/guideBrochureContent.js";
import styles from "./BrochureView.module.css";

export interface BrochureViewProps {
  readonly locale: GuideLocale;
  readonly theme: "daylight" | "evening";
  readonly onToggleLocale: () => void;
  readonly onToggleTheme: () => void;
  readonly onOpenGuide: () => void;
  readonly onEnterApp: () => void;
}

function pillarAccentClass(pillar: CulinaryPillar): string {
  switch (pillar) {
    case "heat":
      return styles.pillarHeat ?? "";
    case "pantry":
      return styles.pillarPantry ?? "";
    case "protein":
      return styles.pillarProtein ?? "";
    case "treat":
      return styles.pillarTreat ?? "";
  }
}

/**
 * View A: Dual-Output 4-Page Commercial Product Brochure & Portrait A4 Lookbook (`/?view=brochure`).
 */
export function BrochureView({
  locale,
  theme,
  onToggleLocale,
  onToggleTheme,
  onOpenGuide,
  onEnterApp,
}: BrochureViewProps) {
  const isAr = locale === "ar";
  const isEvening = theme === "evening";
  const canonicalUrl =
    typeof window !== "undefined" ? `${window.location.origin}/?view=today` : "kitchen-os.app";

  const handlePrintPdf = () => {
    if (typeof window !== "undefined" && typeof window.print === "function") {
      window.print();
    }
  };

  return (
    <div className={styles.brochureRoot} data-testid="brochure-view">
      <header className={`${styles.utilityBar} no-print`}>
        <div className={styles.utilityBrand}>
          <Icon name="granite_pan" size="sm" rtl="never" />
          <span>{pickText(BROCHURE_CONTENT.brandKicker, locale)}</span>
        </div>

        <div className={styles.utilityActions}>
          <Button
            type="button"
            variant="quiet"
            size="md"
            data-testid="brochure-back-app"
            onClick={onEnterApp}
          >
            {isAr ? "افتح التطبيق" : "Open App"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            data-testid="brochure-open-guide"
            onClick={onOpenGuide}
          >
            <Icon name="book-open" size="sm" rtl="never" />
            <span>{isAr ? "دليل التشغيل" : "Field Manual"}</span>
          </Button>
          <button
            type="button"
            className={styles.iconBtn}
            data-testid="brochure-theme-toggle"
            aria-label={isAr ? "تبديل المظهر" : "Toggle theme"}
            onClick={onToggleTheme}
          >
            <Icon name={isEvening ? "sun" : "moon"} size="sm" rtl="never" />
          </button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            data-testid="brochure-locale-toggle"
            onClick={onToggleLocale}
          >
            {isAr ? "English" : "العربية"}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            data-testid="brochure-print-pdf"
            onClick={handlePrintPdf}
          >
            <Icon name="printer" size="sm" rtl="never" />
            <span>{pickText(BROCHURE_CONTENT.heroCtaPdf, locale)}</span>
          </Button>
        </div>
      </header>

      <main className={styles.sheetsHost}>
        {/* SHEET 1: Cover / Hero */}
        <section
          className={`${styles.brochureSheet} brochure-sheet`}
          data-testid="brochure-sheet-1"
          aria-labelledby="brochure-hero-heading"
        >
          <div className={styles.sheetHeader}>
            <span className={styles.sheetKicker}>
              {pickText(BROCHURE_CONTENT.brandKicker, locale)}
            </span>
            <span className={styles.sheetPageTag}>
              <bdi dir="ltr">01 / 04</bdi>
            </span>
          </div>

          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <h1 id="brochure-hero-heading" className={styles.heroHeadline} dir="auto">
                {pickText(BROCHURE_CONTENT.heroHeadline, locale)}
              </h1>
              <p className={styles.heroSubhead} dir="auto">
                {pickText(BROCHURE_CONTENT.heroSubhead, locale)}
              </p>

              <div className={`${styles.heroCtaRow} no-print`}>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  data-testid="brochure-hero-cta"
                  onClick={onEnterApp}
                >
                  {pickText(BROCHURE_CONTENT.heroCtaPrimary, locale)}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={handlePrintPdf}
                >
                  <Icon name="printer" size="sm" rtl="never" />
                  <span>{pickText(BROCHURE_CONTENT.heroCtaPdf, locale)}</span>
                </Button>
              </div>

              <p className={styles.trustLine} dir="auto">
                {pickText(BROCHURE_CONTENT.heroTrustLine, locale)}
              </p>
            </div>

            <div className={styles.heroShowcase}>
              <DishCard
                recipeId="meal_baneh_yogurt_garlic_skillet"
                title={
                  isAr
                    ? "صدور فراخ مشوية بصوص الزبادي والثوم مع رايس كيك"
                    : "Seared Chicken Breast with Garlic Yogurt & Crispy Rice Cakes"
                }
                prepMin={6}
                proteinG={46}
                fatG={6.5}
                costEgp={42}
                currency="EGP"
                masteryLevel={2}
                playabilityStatus="UNLOCKED"
                requiredCaps={["SEAR_SAUTE", "DEEP_PAN"]}
                slot="DINNER"
                lang={locale}
                media={{
                  image_source: "web_og",
                  image_path: "/recipes/meal_baneh_yogurt_garlic_skillet.webp",
                  blueprint_vessel: "skillet",
                }}
              />

              <ol className={styles.pinList}>
                {BROCHURE_CONTENT.heroCardPins.map((pin) => (
                  <li key={pin.number} className={styles.pinItem}>
                    <span className={styles.pinCircle}>
                      <bdi dir="ltr">{pin.number}</bdi>
                    </span>
                    <span dir="auto">{pickText(pin.label, locale)}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* SHEET 2: Problem vs After + 3-Step Real Week Flow */}
        <section
          className={`${styles.brochureSheet} brochure-sheet`}
          data-testid="brochure-sheet-2"
          aria-labelledby="brochure-problem-heading"
        >
          <div className={styles.sheetHeader}>
            <span className={styles.sheetKicker}>
              {pickText(BROCHURE_CONTENT.problemHeading, locale)}
            </span>
            <span className={styles.sheetPageTag}>
              <bdi dir="ltr">02 / 04</bdi>
            </span>
          </div>

          <h2 id="brochure-problem-heading" className={styles.sectionTitle} dir="auto">
            {pickText(BROCHURE_CONTENT.problemHeading, locale)}
          </h2>

          <div className={styles.beforeAfterGrid}>
            <article className={styles.baCard}>
              <h3 className={styles.baColumnTitle} dir="auto">
                {pickText(BROCHURE_CONTENT.beforeColumnTitle, locale)}
              </h3>
              <ul className={styles.baList}>
                {BROCHURE_CONTENT.beforeAfterPairs.map((pair) => (
                  <li key={pair.id} className={styles.baItem}>
                    <span className={styles.baIconBefore}>
                      <Icon name="x" size="sm" rtl="never" />
                    </span>
                    <span dir="auto">{pickText(pair.before, locale)}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className={`${styles.baCard} ${styles.baCardAfter}`}>
              <h3 className={styles.baColumnTitle} dir="auto">
                {pickText(BROCHURE_CONTENT.afterColumnTitle, locale)}
              </h3>
              <ul className={styles.baList}>
                {BROCHURE_CONTENT.beforeAfterPairs.map((pair) => (
                  <li key={pair.id} className={styles.baItem}>
                    <span className={styles.baIconAfter}>
                      <Icon name="check" size="sm" rtl="never" />
                    </span>
                    <span dir="auto">{pickText(pair.after, locale)}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>

          <h2 className={styles.sectionTitle} dir="auto">
            {pickText(BROCHURE_CONTENT.weekFlowHeading, locale)}
          </h2>

          <div className={styles.weekFlowRow}>
            {BROCHURE_CONTENT.weekFlowSteps.map((step, idx) => (
              <article key={step.number} className={styles.stepCard}>
                <div className={styles.stepTopRow}>
                  <span className={styles.stepNum}>
                    <bdi dir="ltr">{step.number}</bdi>
                  </span>
                  <span className={styles.stepConnector}>
                    <span>{pickText(step.duration, locale)}</span>
                    {idx < BROCHURE_CONTENT.weekFlowSteps.length - 1 ? (
                      <span className={`${styles.rtlMirror} rtl-mirror`} aria-hidden="true">
                        <Icon name="arrow-right" size="sm" rtl="never" />
                      </span>
                    ) : null}
                  </span>
                </div>
                <h3 className={styles.stepTitle} dir="auto">
                  {pickText(step.title, locale)}
                </h3>
                <p className={styles.stepBody} dir="auto">
                  {pickText(step.body, locale)}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* SHEET 3: Inside the Countertop (2x2 Live Annotated Bento) */}
        <section
          className={`${styles.brochureSheet} brochure-sheet`}
          data-testid="brochure-sheet-3"
          aria-labelledby="brochure-countertop-heading"
        >
          <div className={styles.sheetHeader}>
            <span className={styles.sheetKicker}>
              {pickText(BROCHURE_CONTENT.countertopHeading, locale)}
            </span>
            <span className={styles.sheetPageTag}>
              <bdi dir="ltr">03 / 04</bdi>
            </span>
          </div>

          <h2 id="brochure-countertop-heading" className={styles.sectionTitle} dir="auto">
            {pickText(BROCHURE_CONTENT.countertopHeading, locale)}
          </h2>
          <p className={styles.sectionLead} dir="auto">
            {pickText(BROCHURE_CONTENT.countertopSubhead, locale)}
          </p>

          <div className={styles.bentoGrid}>
            {BROCHURE_CONTENT.bentoModules.map((mod) => (
              <article key={mod.id} className={styles.bentoCard}>
                <div className={`${styles.bentoTopBar} ${pillarAccentClass(mod.pillar)}`}>
                  <h3 className={styles.bentoTitle} dir="auto">
                    {pickText(mod.title, locale)}
                  </h3>
                </div>
                <p className={styles.bentoDesc} dir="auto">
                  {pickText(mod.body, locale)}
                </p>

                {mod.id === "gear" ? <GearFilterSandbox locale={locale} compact /> : null}
                {mod.id === "budget" ? <BudgetCrossOffSandbox locale={locale} compact /> : null}
                {mod.id === "waves" ? <WavePrepVarietySandbox locale={locale} /> : null}
                {mod.id === "treat" ? <ProteinSweetTreatSandbox locale={locale} compact /> : null}

                <ol className={styles.pinList}>
                  {mod.pins.map((pin) => (
                    <li key={pin.number} className={styles.pinItem}>
                      <span className={styles.pinCircle}>
                        <bdi dir="ltr">{pin.number}</bdi>
                      </span>
                      <span dir="auto">{pickText(pin.label, locale)}</span>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        </section>

        {/* SHEET 4: Real Scenarios, Factual Comparison, Closing CTA, QR & Gear Strip */}
        <section
          className={`${styles.brochureSheet} brochure-sheet`}
          data-testid="brochure-sheet-4"
          aria-labelledby="brochure-scenarios-heading"
        >
          <div className={styles.sheetHeader}>
            <span className={styles.sheetKicker}>
              {pickText(BROCHURE_CONTENT.scenariosHeading, locale)}
            </span>
            <span className={styles.sheetPageTag}>
              <bdi dir="ltr">04 / 04</bdi>
            </span>
          </div>

          <h2 id="brochure-scenarios-heading" className={styles.sectionTitle} dir="auto">
            {pickText(BROCHURE_CONTENT.scenariosHeading, locale)}
          </h2>

          <div className={styles.scenarioGrid}>
            {BROCHURE_CONTENT.scenarios.map((card) => (
              <article key={card.id} className={styles.scenarioCard}>
                <div className={styles.scenarioHeader}>
                  <Icon name={card.icon} size="sm" rtl="never" />
                  <h3 className={styles.scenarioTitle} dir="auto">
                    {pickText(card.title, locale)}
                  </h3>
                </div>
                <span className={styles.scenarioSub} dir="auto">
                  {pickText(card.subtitle, locale)}
                </span>
                <p className={styles.scenarioProof} dir="auto">
                  {pickText(card.proof, locale)}
                </p>
              </article>
            ))}
          </div>

          <h2 className={styles.sectionTitle} dir="auto">
            {pickText(BROCHURE_CONTENT.comparisonHeading, locale)}
          </h2>

          <div className={styles.tableWrap}>
            <table className={styles.comparisonTable}>
              <thead>
                <tr>
                  <th scope="col">{pickText(BROCHURE_CONTENT.comparisonHeaders.feature, locale)}</th>
                  <th scope="col">
                    {pickText(BROCHURE_CONTENT.comparisonHeaders.kitchenOs, locale)}
                  </th>
                  <th scope="col">
                    {pickText(BROCHURE_CONTENT.comparisonHeaders.genericApps, locale)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {BROCHURE_CONTENT.comparisonRows.map((row) => (
                  <tr key={row.feature.en}>
                    <th scope="row" dir="auto">
                      {pickText(row.feature, locale)}
                    </th>
                    <td className={styles.kitchenOsCell} dir="auto">
                      {pickText(row.kitchenOs, locale)}
                    </td>
                    <td className={styles.genericCell} dir="auto">
                      {pickText(row.genericApps, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.closingBanner}>
            <div className={styles.closingCopy}>
              <h2 className={styles.closingHeadline} dir="auto">
                {pickText(BROCHURE_CONTENT.closingHeadline, locale)}
              </h2>
              <p className={styles.closingSub} dir="auto">
                {pickText(BROCHURE_CONTENT.closingSubhead, locale)}
              </p>
              <div className="no-print">
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  data-testid="brochure-closing-cta"
                  onClick={onEnterApp}
                >
                  {pickText(BROCHURE_CONTENT.closingCta, locale)}
                </Button>
              </div>
            </div>

            <div className={styles.qrBlock}>
              <BrochureQrCode label={isAr ? "رمز فتح تطبيق Kitchen OS" : "Open Kitchen OS QR Code"} />
              <div className={styles.qrMeta}>
                <span>{isAr ? "افتح التطبيق أوفلاين:" : "Open Kitchen OS:"}</span>
                <span className={styles.qrUrl}>
                  <bdi dir="ltr">{canonicalUrl}</bdi>
                </span>
                <span>{pickText(BROCHURE_CONTENT.heroTrustLine, locale)}</span>
              </div>
            </div>
          </div>

          <div className={styles.gearCheckStrip}>
            <p className={styles.gearStripHeading} dir="auto">
              {pickText(BROCHURE_CONTENT.gearStripTitle, locale)}
            </p>
            <div className={styles.gearStripGrid}>
              {DEFAULT_EQUIPMENT_CATALOG.map((item) => (
                <div key={item.id} className={styles.gearCheckCell}>
                  <span className={styles.printBox} aria-hidden="true" />
                  <span dir="auto">{isAr ? (item.name_ar ?? item.name) : item.name}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
