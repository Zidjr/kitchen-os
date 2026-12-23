import { useEffect, useMemo, useState } from "react";
import { Hand, X } from "lucide-react";
import type { Language } from "food-core";
import { Button } from "./Primitives.js";
import styles from "./InteractiveTutorial.module.css";

export interface TutorialStepDef {
  readonly id: string;
  /** CSS selectors in priority order (first visible non-zero element wins, e.g. mobile nav vs desktop nav) */
  readonly selectors: readonly string[];
  /** 'action' waits for user to actually click the highlighted button; 'info' uses a Next button */
  readonly mode: "action" | "info";
  /** Optional jump target if user taps "Skip step" on an action step that opens nested popups */
  readonly skipToId?: string;
  readonly title_ar: string;
  readonly title_en: string;
  readonly body_ar: string;
  readonly body_en: string;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    id: "macros",
    selectors: ['[data-testid="today-macro-strip"]'],
    mode: "info",
    title_ar: "أهدافك اليومية المباشرة",
    title_en: "YOUR LIVE DAILY MACROS",
    body_ar:
      "هنا بتتابع السعرات، البروتين، الكارب، والدهون ليومك — بتتملي تلقائي من غير ما تكتب أكل يدوي.",
    body_en:
      "Track calories, protein, carbs, and fat at a glance — updates automatically with zero manual food logging.",
  },
  {
    id: "ate_breakfast",
    selectors: ['[data-testid="ate-btn-breakfast"]', '[data-testid="ate-btn-lunch"]'],
    mode: "action",
    title_ar: "جرّب تسجّل وجبتك!",
    title_en: "TAP TO LOG A MEAL!",
    body_ar: "اضغط على زر (أكلتها) المنوّر ده عشان تسجّل وجبتك وشوف عداد البروتين بيتحدّث فوق فوراً.",
    body_en:
      "Tap the highlighted ATE IT button right here and watch your protein progress fill up immediately.",
  },
  {
    id: "open_meal_detail",
    selectors: [
      '[data-testid="today-meal-open-breakfast"]',
      '[data-testid="today-meal-open-lunch"]',
    ],
    mode: "action",
    skipToId: "go_plan",
    title_ar: "افتح تفاصيل أي وجبة",
    title_en: "OPEN ANY MEAL",
    body_ar: "اضغط على اسم الوجبة المنوّر عشان تفتح شاشة المكونات ومقياس علب الجيم ووضع الطبخ!",
    body_en:
      "Tap this meal title to pop open its ingredients, container scaler, and hands-free Cook Mode!",
  },
  {
    id: "inside_scaler",
    selectors: ['[data-testid="detail-scaler"]'],
    mode: "info",
    title_ar: "جوه الوصفة: مضاعفة العلب (1× إلى 6×)",
    title_en: "INSIDE: SCALE 1× TO 6× CONTAINERS",
    body_ar:
      "بتحضّر لـ ٤ أيام؟ اختار 4× هنا وكل المكونات (بالبيضة والعلبة والكيلو) والماكروز بتتضبط فوراً.",
    body_en: "Prepping 4 containers? Tap 4× here and every ingredient and macro scales instantly.",
  },
  {
    id: "inside_cook_mode",
    selectors: ['[data-testid="start-cook-mode-btn"]'],
    mode: "action",
    skipToId: "close_detail",
    title_ar: "ادخل وضع الطبخ (شاشة شغالة)",
    title_en: "ENTER HANDS-FREE COOK MODE",
    body_ar:
      "اضغط هنا عشان تفتح خطوات الطبخ بخط كبير مع مؤقتات جاهزة وشاشة ما بتقفلش وإيدك مشغولة.",
    body_en:
      "Tap here for big-text step-by-step instructions, built-in timers, and Wake Lock so your screen stays on.",
  },
  {
    id: "close_detail",
    selectors: ['[data-testid="modal-close-btn"]'],
    mode: "action",
    title_ar: "عاش! اقفل النافذة عشان نكمّل",
    title_en: "NICE! CLOSE TO CONTINUE",
    body_ar: "ده وضع الطبخ جاهز في أي وقت. اضغط على (×) هنا عشان نروح لخطة الأسبوع وتكرار العلب.",
    body_en:
      "That's Cook Mode ready anytime. Tap the close (×) button here so we can check your Weekly Plan.",
  },
  {
    id: "go_plan",
    selectors: ['[data-testid="mobile-nav-plan"]', '[data-testid="nav-plan"]'],
    mode: "action",
    skipToId: "go_shop",
    title_ar: "افتح خطة الأسبوع",
    title_en: "OPEN YOUR WEEKLY PLAN",
    body_ar: "اضغط على (الخطة) عشان تفعّل باقات جاهزة بدون هدر أو تكرّر وجبات الجيم على كذا يوم.",
    body_en:
      "Tap PLAN to load curated zero-waste Meal Packs or repeat your favorite meals across multiple days.",
  },
  {
    id: "batch_stamp",
    selectors: ['[data-testid="batch-stamp-lunch"]', '[data-testid="batch-stamp-dinner"]'],
    mode: "action",
    title_ar: "سر تحضير الجيم: كررها ٣ أيام!",
    title_en: "GYM PREP SUPERPOWER: STAMP 3 DAYS",
    body_ar: "بدل ما تطبخ كل يوم، اضغط (كررها ٣ أيام) عشان تطبخ الغدا مرة واحدة وتقسّمه في ٣ علب!",
    body_en:
      "Stop cooking every day — tap STAMP 3 DAYS to cook lunch once and pack 3 identical containers!",
  },
  {
    id: "go_shop",
    selectors: ['[data-testid="mobile-nav-shop"]', '[data-testid="nav-shop"]'],
    mode: "action",
    title_ar: "شوف قائمة المشتريات الذكية",
    title_en: "OPEN SMART GROCERY LIST",
    body_ar:
      "اضغط على (المشتريات) عشان تشوف كل اللي محتاجه للأسبوع بوحدات السوق الفعلية (طبق بيض، علبة، كيلو).",
    body_en:
      "Tap SHOP to see your auto-merged list in real market units (egg cartons, cans, liters, kg).",
  },
  {
    id: "shop_prices_done",
    selectors: ['[data-testid="shop-price-controls"]'],
    mode: "info",
    title_ar: "أسعار مرنة على مزاجك — أنت جاهز!",
    title_en: "FLEXIBLE PRICING — YOU'RE READY!",
    body_ar:
      "اختار السوق المحلي أو السوبرماركت، اخفي الأسعار خالص لو مش محتاجها، أو استورد ملف أسعار محلك JSON/CSV. بالتوفيق!",
    body_en:
      "Switch Local Market vs. Supermarket, Hide Prices completely, or import your store's JSON/CSV price list. You're ready!",
  },
];

interface SpotlightRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

function findVisibleTarget(selectors: readonly string[]): HTMLElement | null {
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return el;
    }
  }
  return null;
}

export function InteractiveTutorial({
  active,
  lang,
  onExit,
}: {
  readonly active: boolean;
  readonly lang: Language;
  readonly onExit: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [vw, setVw] = useState(() => (typeof window !== "undefined" ? window.innerWidth : 390));
  const [vh, setVh] = useState(() => (typeof window !== "undefined" ? window.innerHeight : 844));

  const step = TUTORIAL_STEPS[stepIndex];
  const isAr = lang === "ar";
  const isLast = stepIndex >= TUTORIAL_STEPS.length - 1;

  // Strict scroll & stray-input lock while tutorial is active (iOS Safari + Desktop)
  useEffect(() => {
    if (!active || !step) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const blockScroll = (e: Event) => {
      e.preventDefault();
    };

    const blockKeys = (e: KeyboardEvent) => {
      const blocked = new Set([
        "Space",
        " ",
        "ArrowUp",
        "ArrowDown",
        "PageUp",
        "PageDown",
        "Home",
        "End",
        "Escape",
      ]);
      if (blocked.has(e.key) || blocked.has(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    };

    const isAllowedNode = (node: Node | null): boolean => {
      if (!node) return false;
      const exitBtn = document.querySelector<HTMLElement>('[data-testid="tutorial-exit-btn"]');
      const tooltip = document.querySelector<HTMLElement>('[data-testid="tutorial-tooltip"]');
      if (exitBtn && (exitBtn === node || exitBtn.contains(node))) return true;
      if (tooltip && (tooltip === node || tooltip.contains(node))) return true;
      if (step.mode === "action") {
        const targetEl = findVisibleTarget(step.selectors);
        if (targetEl && (targetEl === node || targetEl.contains(node))) return true;
      }
      return false;
    };

    const guardInteraction = (e: Event) => {
      if (!isAllowedNode(e.target as Node | null)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    };

    document.addEventListener("touchmove", blockScroll, { passive: false, capture: true });
    document.addEventListener("wheel", blockScroll, { passive: false, capture: true });
    window.addEventListener("keydown", blockKeys, { capture: true });
    document.addEventListener("pointerdown", guardInteraction, { capture: true });
    document.addEventListener("click", guardInteraction, { capture: true });

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.removeEventListener("touchmove", blockScroll, true);
      document.removeEventListener("wheel", blockScroll, true);
      window.removeEventListener("keydown", blockKeys, true);
      document.removeEventListener("pointerdown", guardInteraction, true);
      document.removeEventListener("click", guardInteraction, true);
    };
  }, [active, step]);

  // Scroll target cleanly into center safe zone and lock cutout immediately
  useEffect(() => {
    if (!active || !step) return;

    const measure = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      const el = findVisibleTarget(step.selectors);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const pad = 6;
      const left = Math.max(4, r.left - pad);
      const top = Math.max(4, r.top - pad);
      const right = Math.min(window.innerWidth - 4, r.right + pad);
      const bottom = Math.min(window.innerHeight - 4, r.bottom + pad);
      setRect({
        left,
        top,
        width: Math.max(24, right - left),
        height: Math.max(24, bottom - top),
      });
    };

    const focusAndMeasure = () => {
      const el = findVisibleTarget(step.selectors);
      if (el) {
        const r = el.getBoundingClientRect();
        const inSafeBand = r.top >= 80 && r.bottom <= window.innerHeight - 88;
        if (!inSafeBand && typeof el.scrollIntoView === "function") {
          // Briefly unlock overflow for our own programmatic scroll, then re-lock immediately
          document.body.style.overflow = "";
          document.documentElement.style.overflow = "";
          el.scrollIntoView({ behavior: "instant", block: "center", inline: "nearest" });
          document.body.style.overflow = "hidden";
          document.documentElement.style.overflow = "hidden";
        }
      }
      requestAnimationFrame(measure);
    };

    const rafId = requestAnimationFrame(focusAndMeasure);
    const interval = window.setInterval(measure, 120);
    window.addEventListener("resize", measure);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearInterval(interval);
      window.removeEventListener("resize", measure);
    };
  }, [active, step]);

  // For interactive 'action' steps: detect when the user actually clicks the highlighted element!
  useEffect(() => {
    if (!active || !step || step.mode !== "action") return;

    const onDocumentClick = (event: MouseEvent) => {
      const targetEl = findVisibleTarget(step.selectors);
      if (!targetEl) return;
      const clickedNode = event.target as Node | null;
      if (clickedNode && (targetEl === clickedNode || targetEl.contains(clickedNode))) {
        window.setTimeout(() => {
          setStepIndex((prev) => {
            if (prev >= TUTORIAL_STEPS.length - 1) {
              onExit();
              return prev;
            }
            return prev + 1;
          });
        }, 180);
      }
    };

    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [active, step, onExit]);

  const tooltipPosition = useMemo(() => {
    const cardW = Math.min(360, vw - 24);
    const estCardH = 196;

    if (!rect) {
      return {
        left: Math.round((vw - cardW) / 2),
        top: Math.round((vh - estCardH) / 2),
      };
    }

    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(12, Math.min(vw - cardW - 12, centerX - cardW / 2));

    const spaceBelow = vh - (rect.top + rect.height);
    const spaceAbove = rect.top;

    // Place below if there is comfortable room, else above, clamped away from top EXIT button
    let top: number;
    if (spaceBelow >= estCardH + 20) {
      top = rect.top + rect.height + 14;
    } else if (spaceAbove >= estCardH + 74) {
      top = rect.top - estCardH - 14;
    } else {
      top = Math.max(72, Math.min(vh - estCardH - 16, vh / 2 - estCardH / 2));
    }

    return { left: Math.round(clampedLeft), top: Math.round(top) };
  }, [rect, vw, vh]);

  if (!active || !step) return null;

  const handleAdvance = () => {
    if (isLast) {
      onExit();
      return;
    }
    if (step.mode === "action" && step.skipToId) {
      const jumpIdx = TUTORIAL_STEPS.findIndex((s) => s.id === step.skipToId);
      if (jumpIdx !== -1) {
        setStepIndex(jumpIdx);
        return;
      }
    }
    setStepIndex((prev) => prev + 1);
  };

  return (
    <div
      className={styles.overlayRoot}
      data-testid="interactive-tutorial"
      role="dialog"
      aria-label={isAr ? "جولة الشرح التفاعلية" : "Interactive Tutorial"}
    >
      {/* 4-panel dark scrim around the cutout hole so real clicks pass straight through to the highlighted button */}
      {rect ? (
        <>
          <div
            className={styles.scrimPanel}
            style={{ top: 0, left: 0, width: vw, height: Math.max(0, rect.top) }}
          />
          <div
            className={styles.scrimPanel}
            style={{
              top: rect.top + rect.height,
              left: 0,
              width: vw,
              height: Math.max(0, vh - (rect.top + rect.height)),
            }}
          />
          <div
            className={styles.scrimPanel}
            style={{
              top: rect.top,
              left: 0,
              width: Math.max(0, rect.left),
              height: rect.height,
            }}
          />
          <div
            className={styles.scrimPanel}
            style={{
              top: rect.top,
              left: rect.left + rect.width,
              width: Math.max(0, vw - (rect.left + rect.width)),
              height: rect.height,
            }}
          />
          {step.mode === "info" ? (
            <div
              className={styles.infoShield}
              style={{
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
              }}
            />
          ) : null}
          <div
            className={styles.spotlightRing}
            data-testid="tutorial-spotlight-ring"
            style={{
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
            }}
          />
        </>
      ) : (
        <div className={styles.scrimPanel} style={{ top: 0, left: 0, width: vw, height: vh }} />
      )}

      {/* High-visibility classic game corner EXIT TUTORIAL button */}
      <button
        type="button"
        className={styles.exitCornerBtn}
        onClick={onExit}
        data-testid="tutorial-exit-btn"
      >
        <X size={16} aria-hidden="true" />
        <span>{isAr ? "إنهاء الشرح" : "EXIT TUTORIAL"}</span>
      </button>

      {/* Spotlight Instruction Card */}
      <div
        className={styles.tooltipCard}
        style={{ top: tooltipPosition.top, left: tooltipPosition.left }}
        data-testid="tutorial-tooltip"
      >
        <div className={styles.stepHeader}>
          <span className={`${styles.stepBadge} numeric`}>
            {isAr
              ? `خطوة ${stepIndex + 1} / ${TUTORIAL_STEPS.length}`
              : `STEP ${stepIndex + 1} / ${TUTORIAL_STEPS.length}`}
          </span>
          {step.mode === "action" ? (
            <span className={styles.actionHint}>
              <Hand size={13} style={{ verticalAlign: "middle", marginInlineEnd: 4 }} />
              {isAr ? "اضغط على الزر المنوّر" : "TAP HIGHLIGHTED"}
            </span>
          ) : null}
        </div>

        <h3 className={styles.tooltipTitle}>{isAr ? step.title_ar : step.title_en}</h3>
        <p className={styles.tooltipBody}>{isAr ? step.body_ar : step.body_en}</p>

        <div className={styles.tooltipFooter}>
          <div className={styles.progressDots} aria-hidden="true">
            {TUTORIAL_STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`${styles.dot} ${idx === stepIndex ? styles.dotActive : ""}`}
              />
            ))}
          </div>

          {step.mode === "info" ? (
            <Button
              variant="primary"
              size="sm"
              onClick={handleAdvance}
              data-testid="tutorial-next-btn"
            >
              {isLast ? (isAr ? "ابدأ الاستخدام!" : "LET'S GO!") : isAr ? "التالي" : "NEXT"}
            </Button>
          ) : (
            <Button
              variant="blush"
              size="sm"
              onClick={handleAdvance}
              data-testid="tutorial-skip-step-btn"
            >
              {isAr ? "تخطي الخطوة" : "SKIP STEP"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
