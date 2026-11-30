import { useEffect, useMemo, useRef, useState } from "react";
import type { StoragePort } from "storage-local";
import { Button, Icon, ProgressBar } from "../components/index.js";
import { loadWorkspaceSnapshotData } from "../storage/workspaceStorage.js";
import { ONBOARDING_DONE_KEY } from "./SettingsProfileDrawer.js";
import { GuideCommandPalette } from "./guide/GuideCommandPalette.js";
import { MentalModelDiagram } from "./guide/GuideDiagrams.js";
import {
  BudgetCrossOffSandbox,
  GearFilterSandbox,
  ProteinSweetTreatSandbox,
} from "./guide/GuideSandboxes.js";
import {
  GUIDE_CONTENT,
  pickText,
  type GuideLocale,
} from "../state/guideBrochureContent.js";
import {
  computeQuickStartProgress,
  deriveQuickStartSteps,
  filterFaqItems,
  readQuickStartStorage,
  writeQuickStartStorage,
  type QuickStartPersistedState,
  type WorkspaceQuickStartSignals,
} from "../state/guideBrochureModel.js";
import styles from "./GuideView.module.css";

export interface GuideViewProps {
  readonly storagePort: StoragePort;
  readonly locale: GuideLocale;
  readonly theme: "daylight" | "evening";
  readonly onToggleLocale: () => void;
  readonly onToggleTheme: () => void;
  readonly onOpenBrochure: () => void;
  readonly onNavigateApp: (view: "today" | "planner" | "codex" | "gear" | "batch") => void;
}

/**
 * View B: Interactive Field Manual (`/?view=guide`) structured strictly by the Diataxis 4-Zone Compass.
 */
export function GuideView({
  storagePort,
  locale,
  theme,
  onToggleLocale,
  onToggleTheme,
  onOpenBrochure,
  onNavigateApp,
}: GuideViewProps) {
  const isAr = locale === "ar";
  const isEvening = theme === "evening";

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [activeZoneId, setActiveZoneId] = useState<string>(GUIDE_CONTENT.zones[0].id);
  const [selectedPin, setSelectedPin] = useState<string>("04");
  const [faqQuery, setFaqQuery] = useState("");
  const [quickStartPersisted, setQuickStartPersisted] = useState<QuickStartPersistedState>(() =>
    readQuickStartStorage(),
  );
  const [signals, setSignals] = useState<WorkspaceQuickStartSignals>(() => ({
    onboardingCompleted:
      typeof window !== "undefined" && window.localStorage.getItem(ONBOARDING_DONE_KEY) === "1",
    hasActivePlan: false,
    hasLoggedMeal: false,
  }));

  const searchTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Read-only workspace probe for Quick-Start auto-sync (never mutates IndexedDB)
  useEffect(() => {
    let cancelled = false;
    void loadWorkspaceSnapshotData(storagePort).then((res) => {
      if (cancelled || !res.ok) return;
      const onboardingCompleted =
        typeof window !== "undefined" && window.localStorage.getItem(ONBOARDING_DONE_KEY) === "1";
      setSignals({
        onboardingCompleted,
        hasActivePlan: Boolean(res.value.activePlan),
        hasLoggedMeal: res.value.mealHistory.length > 0,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [storagePort]);

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Scroll-Spy IntersectionObserver + scroll position sync for sticky TOC
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const zoneEls = GUIDE_CONTENT.zones
      .map((z) => document.getElementById(z.id))
      .filter((el): el is HTMLElement => el !== null);
    if (zoneEls.length === 0) return;

    const syncActiveZoneFromScroll = () => {
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (atBottom) {
        const lastZone = zoneEls[zoneEls.length - 1];
        if (lastZone) {
          setActiveZoneId(lastZone.id);
        }
        return;
      }

      let currentId = zoneEls[0]?.id ?? GUIDE_CONTENT.zones[0].id;
      for (const el of zoneEls) {
        if (el.getBoundingClientRect().top <= 160) {
          currentId = el.id;
        }
      }
      setActiveZoneId(currentId);
    };

    let rafId = 0;
    const handleScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncActiveZoneFromScroll();
      });
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            () => {
              syncActiveZoneFromScroll();
            },
            { rootMargin: "-15% 0px -65% 0px", threshold: 0.05 },
          )
        : null;

    if (observer) {
      for (const el of zoneEls) {
        observer.observe(el);
      }
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    syncActiveZoneFromScroll();

    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", handleScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  const quickStartSteps = useMemo(
    () => deriveQuickStartSteps(quickStartPersisted.manualDoneIds, signals),
    [quickStartPersisted.manualDoneIds, signals],
  );
  const quickStartProgress = useMemo(
    () => computeQuickStartProgress(quickStartSteps),
    [quickStartSteps],
  );
  const filteredFaqs = useMemo(() => filterFaqItems(GUIDE_CONTENT.faqs, faqQuery), [faqQuery]);

  const jumpToAnchor = (anchorId: string) => {
    const el = document.getElementById(anchorId);
    if (!el) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
    if (GUIDE_CONTENT.zones.some((z) => z.id === anchorId)) {
      setActiveZoneId(anchorId);
    }
  };

  const toggleManualStep = (stepId: string) => {
    if (stepId === "ready") return;
    setQuickStartPersisted((prev) => {
      const exists = prev.manualDoneIds.includes(stepId);
      const next: QuickStartPersistedState = {
        ...prev,
        manualDoneIds: exists
          ? prev.manualDoneIds.filter((id) => id !== stepId)
          : [...prev.manualDoneIds, stepId],
      };
      writeQuickStartStorage(next);
      return next;
    });
  };

  const setQuickStartDismissed = (dismissed: boolean) => {
    setQuickStartPersisted((prev) => {
      const next: QuickStartPersistedState = { ...prev, dismissed };
      writeQuickStartStorage(next);
      return next;
    });
  };

  const handleClosePalette = () => {
    setPaletteOpen(false);
    window.requestAnimationFrame(() => {
      searchTriggerRef.current?.focus();
    });
  };

  const topPins = GUIDE_CONTENT.controlMapPins.filter((p) => p.area === "top");
  const heroPins = GUIDE_CONTENT.controlMapPins.filter((p) => p.area === "hero");
  const railPins = GUIDE_CONTENT.controlMapPins.filter((p) => p.area === "rail");
  const bottomPins = GUIDE_CONTENT.controlMapPins.filter((p) => p.area === "bottom");

  return (
    <div className={styles.guideRoot} data-testid="guide-view">
      <header className={`${styles.topBar} no-print`}>
        <div className={styles.topLeft}>
          <button
            ref={searchTriggerRef}
            type="button"
            className={styles.searchTrigger}
            data-testid="guide-search-trigger"
            onClick={() => setPaletteOpen(true)}
          >
            <span className={styles.searchTriggerLeft}>
              <Icon name="search" size="sm" rtl="never" />
              <span>{pickText(GUIDE_CONTENT.searchTriggerLabel, locale)}</span>
            </span>
            <span className={styles.kbdHint}>
              <bdi dir="ltr">⌘K</bdi>
            </span>
          </button>
        </div>

        <div className={styles.topActions}>
          <Button
            type="button"
            variant="quiet"
            size="md"
            data-testid="guide-back-app"
            onClick={() => onNavigateApp("today")}
          >
            {pickText(GUIDE_CONTENT.backToAppLabel, locale)}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            data-testid="guide-open-brochure"
            onClick={onOpenBrochure}
          >
            <Icon name="file-text" size="sm" rtl="never" />
            <span>{pickText(GUIDE_CONTENT.openBrochureLabel, locale)}</span>
          </Button>
          <button
            type="button"
            className={styles.iconBtn}
            data-testid="guide-theme-toggle"
            aria-label={isAr ? "تبديل المظهر" : "Toggle theme"}
            onClick={onToggleTheme}
          >
            <Icon name={isEvening ? "sun" : "moon"} size="sm" rtl="never" />
          </button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            data-testid="guide-locale-toggle"
            onClick={onToggleLocale}
          >
            {isAr ? "English" : "العربية"}
          </Button>
        </div>
      </header>

      <nav
        className={`${styles.mobileTocBar} no-print`}
        aria-label={pickText(GUIDE_CONTENT.tocHeading, locale)}
      >
        {GUIDE_CONTENT.zones.map((zone) => (
          <button
            key={zone.id}
            type="button"
            className={
              activeZoneId === zone.id
                ? `${styles.mobileTocJump} ${styles.mobileTocJumpActive}`
                : styles.mobileTocJump
            }
            onClick={() => jumpToAnchor(zone.id)}
          >
            <bdi dir="ltr">{zone.number}</bdi> · {pickText(zone.tag, locale)}
          </button>
        ))}
      </nav>

      <div className={styles.layoutGrid}>
        <main className={styles.mainColumn}>
          <div className={styles.manualIntro}>
            <h1 className={styles.manualTitle} dir="auto">
              {pickText(GUIDE_CONTENT.pageTitle, locale)}
            </h1>
            <p className={styles.manualLead} dir="auto">
              {pickText(GUIDE_CONTENT.pageSubtitle, locale)}
            </p>
          </div>

          {/* ZONE 1: Tutorial — 3-Minute Quick-Start */}
          <section
            id="zone-quickstart"
            className={styles.zoneSection}
            data-testid="guide-zone-quickstart"
            aria-labelledby="heading-zone-quickstart"
          >
            <div className={styles.zoneHeader}>
              <div className={styles.zoneHeadingGroup}>
                <span className={styles.zoneTag}>
                  <bdi dir="ltr">01</bdi> · {pickText(GUIDE_CONTENT.zones[0].tag, locale)}
                </span>
                <h2 id="heading-zone-quickstart" className={styles.zoneTitle} dir="auto">
                  {pickText(GUIDE_CONTENT.zones[0].title, locale)}
                </h2>
              </div>
              <div className={`${styles.quickStartActions} no-print`}>
                <Button
                  type="button"
                  variant="quiet"
                  size="md"
                  onClick={() => {
                    if (typeof window !== "undefined" && typeof window.print === "function") {
                      window.print();
                    }
                  }}
                >
                  <Icon name="printer" size="sm" rtl="never" />
                  <span>{pickText(GUIDE_CONTENT.printQuickCardLabel, locale)}</span>
                </Button>
                {!quickStartPersisted.dismissed ? (
                  <Button
                    type="button"
                    variant="quiet"
                    size="md"
                    data-testid="quickstart-dismiss-button"
                    onClick={() => setQuickStartDismissed(true)}
                  >
                    {isAr ? "إخفاء القائمة" : "Dismiss"}
                  </Button>
                ) : null}
              </div>
            </div>

            {quickStartPersisted.dismissed ? (
              <div className={styles.dismissedBanner} data-testid="quickstart-dismissed-banner">
                <span dir="auto">
                  {isAr
                    ? `قائمة البداية مخفية (${quickStartProgress.completed}/${quickStartProgress.total} مكتمل).`
                    : `Quick-Start checklist hidden (${quickStartProgress.completed}/${quickStartProgress.total} complete).`}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  data-testid="quickstart-restore-button"
                  onClick={() => setQuickStartDismissed(false)}
                >
                  {isAr ? "إظهار القائمة" : "Restore Checklist"}
                </Button>
              </div>
            ) : (
              <>
                <ProgressBar
                  label={isAr ? "تقدّم البداية السريعة" : "Quick-Start Progress"}
                  value={quickStartProgress.completed}
                  max={quickStartProgress.total}
                  valueText={`${quickStartProgress.completed} / ${quickStartProgress.total} (${quickStartProgress.pct}%)`}
                  tone="sage"
                />

                <ol className={styles.checklist} data-testid="quickstart-checklist">
                  {quickStartSteps.map((step, index) => (
                    <li
                      key={step.def.id}
                      data-testid={`quickstart-step-${step.def.id}`}
                      data-checked={step.checked ? "true" : "false"}
                      className={
                        step.checked
                          ? `${styles.checklistItem} ${styles.checklistItemDone}`
                          : styles.checklistItem
                      }
                    >
                      <button
                        type="button"
                        className={styles.stepCheckBtn}
                        aria-pressed={step.checked}
                        disabled={step.def.endowed}
                        onClick={() => toggleManualStep(step.def.id)}
                      >
                        <span
                          className={
                            step.checked
                              ? `${styles.checkBox} ${styles.checkBoxChecked}`
                              : styles.checkBox
                          }
                          aria-hidden="true"
                        >
                          {step.checked ? <Icon name="check" size="sm" rtl="never" /> : null}
                        </span>
                        <span className={styles.stepCopy}>
                          <span className={styles.stepTitleLine} dir="auto">
                            <bdi dir="ltr">{index + 1}.</bdi> {pickText(step.def.title, locale)}
                          </span>
                          <span className={styles.stepOutcome} dir="auto">
                            {pickText(step.def.outcome, locale)}
                          </span>
                          <span className={styles.stepMetaRow}>
                            {step.def.endowed ? (
                              <span>{isAr ? "جاهز تلقائياً" : "Pre-completed"}</span>
                            ) : (
                              <span>
                                <bdi dir="ltr">~{step.def.minutes} min</bdi>
                                {step.autoCompleted
                                  ? isAr
                                    ? " · متزامن مع مطبخك"
                                    : " · Synced from your workspace"
                                  : ""}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>

                      {step.def.targetView && step.def.ctaLabel ? (
                        <div className="no-print">
                          <Button
                            type="button"
                            variant="secondary"
                            size="md"
                            data-testid={`quickstart-link-${step.def.id}`}
                            onClick={() => onNavigateApp(step.def.targetView!)}
                          >
                            {pickText(step.def.ctaLabel, locale)}
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ol>

                <aside className={styles.chefNote}>
                  <span className={styles.chefNoteIcon}>
                    <Icon name="chef-hat" size="sm" rtl="never" />
                  </span>
                  <p dir="auto">{pickText(GUIDE_CONTENT.quickStartReassurance, locale)}</p>
                </aside>
              </>
            )}
          </section>

          {/* ZONE 2: How-To — First-Week JTBD Playbooks */}
          <section
            id="zone-playbooks"
            className={styles.zoneSection}
            data-testid="guide-zone-playbooks"
            aria-labelledby="heading-zone-playbooks"
          >
            <div className={styles.zoneHeader}>
              <div className={styles.zoneHeadingGroup}>
                <span className={styles.zoneTag}>
                  <bdi dir="ltr">02</bdi> · {pickText(GUIDE_CONTENT.zones[1].tag, locale)}
                </span>
                <h2 id="heading-zone-playbooks" className={styles.zoneTitle} dir="auto">
                  {pickText(GUIDE_CONTENT.zones[1].title, locale)}
                </h2>
              </div>
            </div>

            <div className={styles.timeline}>
              {GUIDE_CONTENT.playbooks.map((pb) => (
                <article key={pb.id} id={pb.anchor} className={styles.playbookCard}>
                  <div className={styles.playbookTop}>
                    <span className={styles.dayTag} dir="auto">
                      {pickText(pb.dayTag, locale)}
                    </span>
                    <h3 className={styles.playbookTitle} dir="auto">
                      {pickText(pb.title, locale)}
                    </h3>
                    <p className={styles.playbookSummary} dir="auto">
                      {pickText(pb.summary, locale)}
                    </p>
                  </div>

                  <ol className={styles.happyPathList}>
                    {pb.steps.map((stepText, idx) => (
                      <li key={idx} dir="auto">
                        {pickText(stepText, locale)}
                      </li>
                    ))}
                  </ol>

                  {pb.sandboxId === "gear_filter" ? <GearFilterSandbox locale={locale} /> : null}
                  {pb.sandboxId === "budget_crossoff" ? (
                    <BudgetCrossOffSandbox locale={locale} />
                  ) : null}
                  {pb.sandboxId === "protein_rescue" ? (
                    <ProteinSweetTreatSandbox locale={locale} />
                  ) : null}

                  {pb.chefNotes.map((note, idx) => (
                    <aside key={idx} className={styles.chefNote}>
                      <span className={styles.chefNoteIcon}>
                        <Icon name="chef-hat" size="sm" rtl="never" />
                      </span>
                      <p dir="auto">{pickText(note, locale)}</p>
                    </aside>
                  ))}

                  <div className={styles.edgeDetailsList}>
                    {pb.edgeCases.map((edge, idx) => (
                      <details key={idx} className={styles.edgeDetails}>
                        <summary className={styles.edgeSummary} dir="auto">
                          {pickText(edge.title, locale)}
                        </summary>
                        <p className={styles.edgeBody} dir="auto">
                          {pickText(edge.body, locale)}
                        </p>
                      </details>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* ZONE 3: Explanation — How Kitchen OS Thinks */}
          <section
            id="zone-mental-models"
            className={styles.zoneSection}
            data-testid="guide-zone-mental-models"
            aria-labelledby="heading-zone-models"
          >
            <div className={styles.zoneHeader}>
              <div className={styles.zoneHeadingGroup}>
                <span className={styles.zoneTag}>
                  <bdi dir="ltr">03</bdi> · {pickText(GUIDE_CONTENT.zones[2].tag, locale)}
                </span>
                <h2 id="heading-zone-models" className={styles.zoneTitle} dir="auto">
                  {pickText(GUIDE_CONTENT.zones[2].title, locale)}
                </h2>
              </div>
            </div>

            <div className={styles.modelsStack}>
              {GUIDE_CONTENT.mentalModels.map((model) => (
                <article
                  key={model.id}
                  id={`model-${model.id}`}
                  className={styles.modelCard}
                >
                  <h3 className={styles.modelTitle} dir="auto">
                    {pickText(model.title, locale)}
                  </h3>
                  <MentalModelDiagram id={model.id} locale={locale} />
                  <p className={styles.modelSummary} dir="auto">
                    {pickText(model.summary, locale)}
                  </p>
                  <p className={styles.modelRule} dir="auto">
                    {pickText(model.keyRule, locale)}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* ZONE 4: Reference — Control Map, Icon Glossary & Searchable FAQ */}
          <section
            id="zone-reference"
            className={styles.zoneSection}
            data-testid="guide-zone-reference"
            aria-labelledby="heading-zone-reference"
          >
            <div className={styles.zoneHeader}>
              <div className={styles.zoneHeadingGroup}>
                <span className={styles.zoneTag}>
                  <bdi dir="ltr">04</bdi> · {pickText(GUIDE_CONTENT.zones[3].tag, locale)}
                </span>
                <h2 id="heading-zone-reference" className={styles.zoneTitle} dir="auto">
                  {pickText(GUIDE_CONTENT.zones[3].title, locale)}
                </h2>
              </div>
            </div>

            {/* 4A: Numbered Control Map (01-10) */}
            <div id="ref-control-map" className={styles.refSubSection}>
              <h3 className={styles.refHeading} dir="auto">
                {pickText(GUIDE_CONTENT.controlMapHeading, locale)}
              </h3>

              <div className={styles.schematicFrame} data-testid="guide-control-map">
                <div className={styles.schematicRow}>
                  <span className={styles.schematicLabel}>
                    {isAr ? "الشريط العلوي والتنقل" : "Top Navigation & Utilities"}
                  </span>
                  <div className={styles.pinCluster}>
                    {topPins.map((pin) => (
                      <button
                        key={pin.pin}
                        type="button"
                        data-testid={`control-pin-${pin.pin}`}
                        aria-pressed={selectedPin === pin.pin}
                        className={
                          selectedPin === pin.pin
                            ? `${styles.mapPinBtn} ${styles.mapPinBtnActive}`
                            : styles.mapPinBtn
                        }
                        onClick={() => setSelectedPin(pin.pin)}
                      >
                        <bdi dir="ltr">{pin.pin}</bdi>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.schematicTwoCol}>
                  <div className={styles.schematicPanel}>
                    <span className={styles.schematicLabel}>
                      {isAr ? "بطاقة الوجبة الجاية والإجراءات" : "Next Meal Card & Quick Actions"}
                    </span>
                    <div className={styles.pinCluster}>
                      {heroPins.map((pin) => (
                        <button
                          key={pin.pin}
                          type="button"
                          data-testid={`control-pin-${pin.pin}`}
                          aria-pressed={selectedPin === pin.pin}
                          className={
                            selectedPin === pin.pin
                              ? `${styles.mapPinBtn} ${styles.mapPinBtnActive}`
                              : styles.mapPinBtn
                          }
                          onClick={() => setSelectedPin(pin.pin)}
                        >
                          <bdi dir="ltr">{pin.pin}</bdi>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.schematicPanel}>
                    <span className={styles.schematicLabel}>
                      {isAr ? "شريط البروتين ومكافأة الحلو" : "Protein Trough & Sweet Treat"}
                    </span>
                    <div className={styles.pinCluster}>
                      {railPins.map((pin) => (
                        <button
                          key={pin.pin}
                          type="button"
                          data-testid={`control-pin-${pin.pin}`}
                          aria-pressed={selectedPin === pin.pin}
                          className={
                            selectedPin === pin.pin
                              ? `${styles.mapPinBtn} ${styles.mapPinBtnActive}`
                              : styles.mapPinBtn
                          }
                          onClick={() => setSelectedPin(pin.pin)}
                        >
                          <bdi dir="ltr">{pin.pin}</bdi>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className={styles.schematicRow}>
                  <span className={styles.schematicLabel}>
                    {isAr ? "المشتريات ولوحة المعدات" : "Grocery List & Gear Pegboard"}
                  </span>
                  <div className={styles.pinCluster}>
                    {bottomPins.map((pin) => (
                      <button
                        key={pin.pin}
                        type="button"
                        data-testid={`control-pin-${pin.pin}`}
                        aria-pressed={selectedPin === pin.pin}
                        className={
                          selectedPin === pin.pin
                            ? `${styles.mapPinBtn} ${styles.mapPinBtnActive}`
                            : styles.mapPinBtn
                        }
                        onClick={() => setSelectedPin(pin.pin)}
                      >
                        <bdi dir="ltr">{pin.pin}</bdi>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className={styles.controlLegendGrid}>
                {GUIDE_CONTENT.controlMapPins.map((pin) => {
                  const active = selectedPin === pin.pin;
                  return (
                    <div
                      key={pin.pin}
                      className={
                        active ? `${styles.legendRow} ${styles.legendRowActive}` : styles.legendRow
                      }
                      onClick={() => setSelectedPin(pin.pin)}
                    >
                      <span className={styles.legendNum}>
                        <bdi dir="ltr">{pin.pin}</bdi>
                      </span>
                      <div className={styles.legendCopy}>
                        <span className={styles.legendTitle} dir="auto">
                          {pickText(pin.title, locale)}
                        </span>
                        <span className={styles.legendDetail} dir="auto">
                          {pickText(pin.detail, locale)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4B: Icon & Badge Glossary */}
            <div id="ref-icon-glossary" className={styles.refSubSection}>
              <h3 className={styles.refHeading} dir="auto">
                {isAr ? "قاموس الأيقونات والشارات" : "Icon & Badge Glossary"}
              </h3>

              <div className={styles.glossaryGrid} data-testid="guide-icon-glossary">
                {GUIDE_CONTENT.glossaryEntries.map((entry) => (
                  <div key={entry.id} className={styles.glossaryItem}>
                    <span className={styles.glossaryIconBox}>
                      <Icon name={entry.icon} size="md" rtl={entry.rtlPolicy} />
                    </span>
                    <div className={styles.legendCopy}>
                      <span className={styles.legendTitle} dir="auto">
                        {pickText(entry.label, locale)}
                      </span>
                      <span className={styles.legendDetail} dir="auto">
                        {pickText(entry.meaning, locale)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4C: Searchable FAQ / Troubleshooting */}
            <div id="ref-faq" className={styles.refSubSection}>
              <h3 className={styles.refHeading} dir="auto">
                {isAr ? "الأسئلة الشائعة وحل المشاكل" : "FAQ & Troubleshooting"}
              </h3>

              <div className={`${styles.faqFilterRow} no-print`}>
                <Icon name="search" size="sm" rtl="never" />
                <input
                  type="search"
                  className={styles.faqFilterInput}
                  data-testid="guide-faq-filter"
                  value={faqQuery}
                  aria-label={isAr ? "تصفية الأسئلة الشائعة" : "Filter FAQ"}
                  placeholder={
                    isAr
                      ? "ابحث في الأسئلة: أوفلاين، طاسة، أسعار، نسخ احتياطي…"
                      : "Filter questions: offline, pan, prices, backup…"
                  }
                  onChange={(e) => setFaqQuery(e.target.value)}
                />
              </div>

              <div className={styles.faqList} data-testid="guide-faq-list">
                {filteredFaqs.map((faq) => (
                  <details key={faq.id} id={`faq-${faq.id}`} className={styles.faqItem}>
                    <summary className={styles.faqSummary} dir="auto">
                      {pickText(faq.question, locale)}
                    </summary>
                    <p className={styles.faqAnswer} dir="auto">
                      {pickText(faq.answer, locale)}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        </main>

        <aside
          className={`${styles.tocAside} no-print`}
          aria-label={pickText(GUIDE_CONTENT.tocHeading, locale)}
          data-testid="guide-toc"
        >
          <span className={styles.tocTitle}>{pickText(GUIDE_CONTENT.tocHeading, locale)}</span>
          <ol className={styles.tocList}>
            {GUIDE_CONTENT.zones.map((zone) => {
              const active = activeZoneId === zone.id;
              return (
                <li key={zone.id}>
                  <button
                    type="button"
                    className={active ? `${styles.tocLink} ${styles.tocLinkActive}` : styles.tocLink}
                    aria-current={active ? "location" : undefined}
                    onClick={() => jumpToAnchor(zone.id)}
                  >
                    <span className={styles.tocNum}>
                      <bdi dir="ltr">{zone.number}</bdi>
                    </span>
                    <span dir="auto">{pickText(zone.title, locale)}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            onClick={onOpenBrochure}
          >
            <Icon name="printer" size="sm" rtl="never" />
            <span>{pickText(GUIDE_CONTENT.openBrochureLabel, locale)}</span>
          </Button>
        </aside>
      </div>

      <GuideCommandPalette
        open={paletteOpen}
        locale={locale}
        onClose={handleClosePalette}
        onSelectAnchor={jumpToAnchor}
      />
    </div>
  );
}
