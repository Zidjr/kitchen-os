import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "../../components/index.js";
import {
  buildGuideSearchIndex,
  searchGuideIndex,
  type GuideSearchHit,
} from "../../state/guideBrochureModel.js";
import type { GuideLocale } from "../../state/guideBrochureContent.js";
import styles from "./GuideCommandPalette.module.css";

export interface GuideCommandPaletteProps {
  readonly open: boolean;
  readonly locale: GuideLocale;
  readonly onClose: () => void;
  readonly onSelectAnchor: (anchorId: string) => void;
}

function groupLabel(group: GuideSearchHit["group"], isAr: boolean): string {
  switch (group) {
    case "zone":
      return isAr ? "قسم" : "Zone";
    case "playbook":
      return isAr ? "سيناريو" : "Playbook";
    case "model":
      return isAr ? "شرح" : "Concept";
    case "control":
      return isAr ? "عنصر تحكم" : "Control";
    case "icon":
      return isAr ? "أيقونة" : "Icon";
    case "faq":
      return isAr ? "سؤال" : "FAQ";
  }
}

/**
 * APG-compliant Combobox Command Palette (Ctrl+K / Cmd+K) for the Field Manual.
 * Supports ArrowUp/ArrowDown, Enter jump, Escape close, aria-activedescendant, and zero focus traps.
 */
export function GuideCommandPalette(props: GuideCommandPaletteProps) {
  if (!props.open) {
    return null;
  }
  return <GuideCommandPaletteDialog {...props} />;
}

function GuideCommandPaletteDialog({
  locale,
  onClose,
  onSelectAnchor,
}: GuideCommandPaletteProps) {
  const isAr = locale === "ar";
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const index = useMemo(() => buildGuideSearchIndex(locale), [locale]);
  const results = useMemo(() => searchGuideIndex(index, query), [index, query]);

  const safeActiveIndex =
    results.length === 0 ? -1 : Math.max(0, Math.min(activeIndex, results.length - 1));
  const activeHit = safeActiveIndex >= 0 ? results[safeActiveIndex] : undefined;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const handleCommit = (hit: GuideSearchHit) => {
    onSelectAnchor(hit.anchorId);
    onClose();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
      return;
    }
    if (event.key === "Enter" && activeHit) {
      event.preventDefault();
      handleCommit(activeHit);
    }
  };

  return (
    <div
      className={styles.backdrop}
      data-testid="guide-command-palette-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? "البحث السريع في دليل التشغيل" : "Field Manual Quick Search"}
        data-testid="guide-command-palette"
      >
        <div className={styles.inputRow}>
          <Icon name="search" size="sm" rtl="never" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="guide-palette-listbox"
            aria-activedescendant={activeHit ? `guide-opt-${activeHit.id}` : undefined}
            className={styles.searchInput}
            data-testid="guide-palette-input"
            value={query}
            placeholder={
              isAr
                ? "اكتب للبحث: طاسة، تيراميسو، أوفلاين، تبديل…"
                : "Type to jump: skillet, tiramisu, offline, swap…"
            }
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            className={styles.escBadge}
            data-testid="guide-palette-close"
            onClick={onClose}
          >
            <bdi dir="ltr">Esc</bdi>
          </button>
        </div>

        {results.length > 0 ? (
          <ul
            id="guide-palette-listbox"
            role="listbox"
            className={styles.resultsList}
            data-testid="guide-palette-list"
          >
            {results.map((hit, idx) => {
              const active = idx === safeActiveIndex;
              return (
                <li
                  key={hit.id}
                  id={`guide-opt-${hit.id}`}
                  role="option"
                  aria-selected={active}
                  className={
                    active ? `${styles.resultItem} ${styles.resultItemActive}` : styles.resultItem
                  }
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleCommit(hit)}
                >
                  <div className={styles.resultTop}>
                    <span className={styles.resultTitle} dir="auto">
                      {hit.title}
                    </span>
                    <span className={styles.resultGroup}>{groupLabel(hit.group, isAr)}</span>
                  </div>
                  <span className={styles.resultSubtitle} dir="auto">
                    {hit.subtitle}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.emptyState} dir="auto">
            {isAr
              ? "مفيش نتائج مطابقة—جرّب كلمة تانية مثل «طاسة» أو «أوفلاين»."
              : "No matching sections—try skillet, tiramisu, offline, or backup."}
          </p>
        )}

        <div className={styles.footerBar}>
          <span>
            <bdi dir="ltr">↑ ↓</bdi> {isAr ? "للتنقل" : "navigate"} · <bdi dir="ltr">Enter</bdi>{" "}
            {isAr ? "للانتقال" : "jump"}
          </span>
          <span>
            <bdi dir="ltr">{results.length}</bdi> {isAr ? "نتيجة" : "matches"}
          </span>
        </div>
      </div>
    </div>
  );
}
