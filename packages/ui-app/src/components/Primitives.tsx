import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { Language } from "food-core";
import type { KitchenStore } from "storage-local";
import styles from "./ui.module.css";

export type NavTab = "today" | "plan" | "shop" | "recipes";

export function resolveAssetUrl(path?: string): string | undefined {
  if (!path) return undefined;
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("blob:") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  const base = import.meta.env.BASE_URL ?? "/";
  if (path.startsWith("/")) {
    if (base !== "/" && path.startsWith(base)) return path;
    return `${base}${path.slice(1)}`;
  }
  return `${base}${path}`;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: "primary" | "accent" | "success" | "ghost" | "blush" | "black";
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
      : variant === "accent"
        ? styles.btnAccent
        : variant === "success"
          ? styles.btnSuccess
          : variant === "ghost"
            ? styles.btnGhost
            : variant === "blush"
              ? styles.btnSoft
              : styles.btnSuccess;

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
  const cleanAside = aside?.replace(/^\(|\)$/g, "").trim();
  const imgA = resolveAssetUrl(leftImage);
  const imgB = resolveAssetUrl(rightImage);

  return (
    <section className={styles.hero}>
      <div className={styles.heroMain}>
        <div className={styles.heroText}>
          <span className={styles.heroEyebrow}>{eyebrow}</span>
          <div className={styles.heroTitleRow}>
            <h1 className={styles.heroTitle}>{title}</h1>
            {cleanAside ? <span className={styles.heroAsidePill}>{cleanAside}</span> : null}
          </div>
          {subtitle ? <p className={styles.heroSubtitle}>{subtitle}</p> : null}
          {actions ? <div className={styles.heroActions}>{actions}</div> : null}
        </div>

        {imgA || imgB ? (
          <div className={styles.heroVisuals} aria-hidden="true">
            {imgA ? (
              <img
                src={imgA}
                alt=""
                width={112}
                height={84}
                fetchPriority="high"
                decoding="sync"
                className={styles.heroThumbPrimary}
              />
            ) : null}
            {imgB ? (
              <img
                src={imgB}
                alt=""
                width={88}
                height={88}
                fetchPriority="high"
                decoding="sync"
                className={styles.heroThumbSecondary}
              />
            ) : null}
          </div>
        ) : null}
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
    { id: "today", ar: "اليوم", en: "Today" },
    { id: "plan", ar: "الخطة", en: "Plan" },
    { id: "shop", ar: "المشتريات", en: "Shop" },
    { id: "recipes", ar: "المنيو والوصفات", en: "Menu" },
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
            <span className={styles.brandMark} aria-hidden="true">
              <UtensilsCrossed size={16} />
            </span>
            <span>{isAr ? "مطبخ OS" : "Kitchen OS"}</span>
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
              variant="ghost"
              size="sm"
              onClick={onOpenSettings}
              data-testid="open-settings-btn"
              aria-label={isAr ? "إعدادات الأهداف والمطبخ" : "Goals & Kitchen Settings"}
            >
              <Settings size={15} aria-hidden="true" />
              <span>{isAr ? "أهدافي" : "Targets"}</span>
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
          <span>{isAr ? "اليوم" : "Today"}</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileTab} ${activeTab === "plan" ? styles.mobileTabActive : ""}`}
          onClick={() => onSelectTab("plan")}
          data-testid="mobile-nav-plan"
        >
          <CalendarDays size={18} aria-hidden="true" />
          <span>{isAr ? "الخطة" : "Plan"}</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileTab} ${activeTab === "shop" ? styles.mobileTabActive : ""}`}
          onClick={() => onSelectTab("shop")}
          data-testid="mobile-nav-shop"
        >
          <ShoppingBag size={18} aria-hidden="true" />
          <span>{isAr ? "المشتريات" : "Shop"}</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileTab} ${activeTab === "recipes" ? styles.mobileTabActive : ""}`}
          onClick={() => onSelectTab("recipes")}
          data-testid="mobile-nav-recipes"
        >
          <BookOpen size={18} aria-hidden="true" />
          <span>{isAr ? "المنيو" : "Menu"}</span>
        </button>
      </nav>
    </>
  );
}

export function ModalSheet({
  open,
  title,
  wide = false,
  footer,
  onClose,
  children,
}: {
  readonly open: boolean;
  readonly title: string;
  readonly wide?: boolean;
  readonly footer?: ReactNode;
  readonly onClose: () => void;
  readonly children: ReactNode;
}) {
  const sheetToken = useId();
  const onCloseRef = useRef(onClose);
  const closedByPopRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    closedByPopRef.current = false;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);

    let pushedHistory = false;
    if (typeof window.history?.pushState === "function") {
      try {
        window.history.pushState(
          { ...(window.history.state ?? {}), __kitchenSheet: sheetToken },
          "",
        );
        pushedHistory = true;
      } catch {
        pushedHistory = false;
      }
    }

    const onPopState = () => {
      closedByPopRef.current = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPopState);
      if (
        pushedHistory &&
        !closedByPopRef.current &&
        (window.history.state as { __kitchenSheet?: string } | null)?.__kitchenSheet === sheetToken
      ) {
        try {
          const swallowProgrammaticPop = (ev: PopStateEvent) => {
            ev.stopImmediatePropagation();
          };
          window.addEventListener("popstate", swallowProgrammaticPop, {
            capture: true,
            once: true,
          });
          window.history.back();
        } catch {
          // Ignore synthetic history errors in restricted environments
        }
      }
    };
  }, [open, sheetToken]);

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
        <div className={styles.modalBody}>{children}</div>
        {footer ? <div className={styles.modalFooter}>{footer}</div> : null}
      </div>
    </div>
  );
}

export function RecipePhoto({
  src,
  blobKey,
  store,
  alt,
  priority = false,
  className = "",
}: {
  readonly src?: string;
  readonly blobKey?: string;
  readonly store: KitchenStore;
  readonly alt: string;
  readonly priority?: boolean;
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

  const effectiveSrc =
    blobKey && loadedBlob?.key === blobKey ? loadedBlob.url : resolveAssetUrl(src);

  if (!effectiveSrc || failedSrc === effectiveSrc) {
    return <div className={`${styles.photoFallback} ${className}`}>{alt}</div>;
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      className={className}
      decoding="sync"
      fetchPriority={priority ? "high" : undefined}
      onError={() => setFailedSrc(effectiveSrc)}
    />
  );
}
