import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Settings,
  ShoppingBag,
  X,
} from "lucide-react";
import type { Language } from "food-core";
import type { KitchenStore } from "storage-local";
import styles from "./ui.module.css";

export type NavTab = "today" | "plan" | "shop" | "recipes";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: "primary" | "ghost" | "blush" | "black";
  readonly size?: "sm" | "md" | "lg";
  readonly fullWidth?: boolean;
  readonly showCaret?: boolean;
  readonly lang?: Language;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  showCaret = false,
  lang = "ar",
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const variantClass =
    variant === "primary"
      ? styles.btnPrimary
      : variant === "ghost"
        ? styles.btnGhost
        : variant === "blush"
          ? styles.btnBlush
          : styles.btnBlack;

  const sizeClass = size === "sm" ? styles.btnSm : size === "lg" ? styles.btnLg : "";
  const widthClass = fullWidth ? styles.btnFull : "";

  return (
    <button
      type={type}
      className={`${styles.btn} ${variantClass} ${sizeClass} ${widthClass} ${className}`.trim()}
      {...rest}
    >
      {children}
      {showCaret ? (
        lang === "ar" ? (
          <ChevronLeft size={16} aria-hidden="true" />
        ) : (
          <ChevronRight size={16} aria-hidden="true" />
        )
      ) : null}
    </button>
  );
}

export interface FilterPillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly active?: boolean;
}

export function FilterPill({
  active = false,
  className = "",
  children,
  type = "button",
  ...rest
}: FilterPillProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={`${styles.pill} ${active ? styles.pillActive : ""} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface CategoryTabItem<T extends string> {
  readonly id: T;
  readonly label: string;
  readonly count: number;
}

export function CategoryTabs<T extends string>({
  items,
  activeId,
  onSelect,
}: {
  readonly items: readonly CategoryTabItem<T>[];
  readonly activeId: T;
  readonly onSelect: (id: T) => void;
}) {
  return (
    <div className={styles.catTabs} role="tablist">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`${styles.catTab} ${active ? styles.catTabActive : ""}`}
            onClick={() => onSelect(item.id)}
          >
            <span>{item.label}</span>
            <span className={`${styles.catBadge} numeric`}>{item.count}</span>
          </button>
        );
      })}
    </div>
  );
}

export function HeroDisplay({
  eyebrow,
  title,
  aside,
  subtitle,
  leftImage,
  rightImage,
  actions,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly aside?: string;
  readonly subtitle?: string;
  readonly leftImage?: string;
  readonly rightImage?: string;
  readonly actions?: ReactNode;
}) {
  return (
    <section className={styles.hero}>
      {leftImage ? (
        <img
          src={leftImage}
          alt=""
          aria-hidden="true"
          className={`${styles.heroFloatLeft} mask-cut-a`}
        />
      ) : null}
      {rightImage ? (
        <img
          src={rightImage}
          alt=""
          aria-hidden="true"
          className={`${styles.heroFloatRight} mask-cut-b`}
        />
      ) : null}
      <div className={styles.heroInner}>
        <span className={styles.heroEyebrow}>{`◂ ${eyebrow} ▸`}</span>
        <h1 className={styles.heroTitle}>
          {title}
          {aside ? <span className={styles.heroAside}>{aside}</span> : null}
        </h1>
        {subtitle ? <p className={styles.heroSubtitle}>{subtitle}</p> : null}
        {actions ? <div className={styles.pillRow}>{actions}</div> : null}
      </div>
    </section>
  );
}

export function TopNav({
  activeTab,
  lang,
  onSelectTab,
  onToggleLang,
  onOpenSettings,
}: {
  readonly activeTab: NavTab;
  readonly lang: Language;
  readonly onSelectTab: (tab: NavTab) => void;
  readonly onToggleLang: () => void;
  readonly onOpenSettings: () => void;
}) {
  const isAr = lang === "ar";
  const tabs: readonly { readonly id: NavTab; readonly ar: string; readonly en: string }[] = [
    { id: "today", ar: "اليوم", en: "TODAY" },
    { id: "plan", ar: "الخطة", en: "PLAN" },
    { id: "shop", ar: "المشتريات", en: "SHOP" },
    { id: "recipes", ar: "الوصفات", en: "RECIPES" },
  ];

  return (
    <>
      <header className={styles.topNav}>
        <div className={styles.topNavInner}>
          <button
            type="button"
            className={styles.wordmark}
            onClick={() => onSelectTab("today")}
            data-testid="brand-logo"
          >
            <span>{isAr ? "مطبخ OS" : "KITCHEN OS"}</span>
          </button>

          <nav className={styles.desktopLinks} aria-label={isAr ? "الأقسام" : "Primary navigation"}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`nav-${tab.id}`}
                aria-current={activeTab === tab.id ? "page" : undefined}
                className={`${styles.navLink} ${activeTab === tab.id ? styles.navLinkActive : ""}`}
                onClick={() => onSelectTab(tab.id)}
              >
                {isAr ? tab.ar : tab.en}
              </button>
            ))}
          </nav>

          <div className={styles.navActions}>
            <button
              type="button"
              className={styles.langToggle}
              onClick={onToggleLang}
              data-testid="lang-toggle"
            >
              {isAr ? "EN" : "عربي"}
            </button>
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenSettings}
              data-testid="open-settings-btn"
              aria-label={isAr ? "إعدادات الأهداف والمطبخ" : "Goals & Kitchen Settings"}
            >
              <Settings size={15} aria-hidden="true" />
              <span>{isAr ? "أهدافي" : "TARGETS"}</span>
            </Button>
          </div>
        </div>
      </header>

      <nav className={styles.mobileNav} aria-label={isAr ? "التنقل" : "Mobile navigation"}>
        <button
          type="button"
          className={`${styles.mobileTab} ${activeTab === "today" ? styles.mobileTabActive : ""}`}
          onClick={() => onSelectTab("today")}
          data-testid="mobile-nav-today"
        >
          <Flame size={18} aria-hidden="true" />
          <span>{isAr ? "اليوم" : "TODAY"}</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileTab} ${activeTab === "plan" ? styles.mobileTabActive : ""}`}
          onClick={() => onSelectTab("plan")}
          data-testid="mobile-nav-plan"
        >
          <CalendarDays size={18} aria-hidden="true" />
          <span>{isAr ? "الخطة" : "PLAN"}</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileTab} ${activeTab === "shop" ? styles.mobileTabActive : ""}`}
          onClick={() => onSelectTab("shop")}
          data-testid="mobile-nav-shop"
        >
          <ShoppingBag size={18} aria-hidden="true" />
          <span>{isAr ? "المشتريات" : "SHOP"}</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileTab} ${activeTab === "recipes" ? styles.mobileTabActive : ""}`}
          onClick={() => onSelectTab("recipes")}
          data-testid="mobile-nav-recipes"
        >
          <BookOpen size={18} aria-hidden="true" />
          <span>{isAr ? "الوصفات" : "RECIPES"}</span>
        </button>
      </nav>
    </>
  );
}

export function ModalSheet({
  open,
  title,
  wide = false,
  onClose,
  children,
}: {
  readonly open: boolean;
  readonly title: string;
  readonly wide?: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`${styles.modalCard} ${wide ? styles.modalWide : ""}`}>
        <div className={styles.sheetHandle} aria-hidden="true" />
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>{title}</h2>
          <button
            type="button"
            className={styles.modalClose}
            onClick={onClose}
            aria-label="Close"
            data-testid="modal-close-btn"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function RecipePhoto({
  src,
  blobKey,
  store,
  alt,
  className = "",
}: {
  readonly src?: string;
  readonly blobKey?: string;
  readonly store: KitchenStore;
  readonly alt: string;
  readonly className?: string;
}) {
  const [loadedBlob, setLoadedBlob] = useState<{ key: string; url: string } | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!blobKey) return;
    let active = true;
    let created: string | null = null;
    void store.getRecipePhoto(blobKey).then((blob) => {
      if (!active || !blob) return;
      created = URL.createObjectURL(blob);
      setLoadedBlob({ key: blobKey, url: created });
    });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [blobKey, store]);

  const effectiveSrc = blobKey && loadedBlob?.key === blobKey ? loadedBlob.url : src;

  if (!effectiveSrc || failedSrc === effectiveSrc) {
    return <div className={`${styles.photoFallback} ${className}`}>{alt}</div>;
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailedSrc(effectiveSrc)}
    />
  );
}
