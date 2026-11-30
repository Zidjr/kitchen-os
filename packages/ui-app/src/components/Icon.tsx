import {
  ArrowLeft,
  ArrowRight,
  Award,
  BatteryLow,
  BookOpen,
  Bookmark,
  CalendarDays,
  Camera,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Filter,
  Flame,
  HelpCircle,
  Info,
  Lock,
  Moon,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import styles from "./Icon.module.css";

export type IconRtlBehavior = "mirror" | "never" | "localise";

export type KitchenGlyphName =
  | "hotplate"
  | "granite_pan"
  | "chopper"
  | "hand_mixer"
  | "fridge"
  | "kettle"
  | "air_fryer"
  | "oven"
  | "microwave"
  | "no_bake_cup";

export type LucideIconName =
  | "arrow-left"
  | "arrow-right"
  | "award"
  | "battery-low"
  | "book-open"
  | "bookmark"
  | "calendar-days"
  | "camera"
  | "check"
  | "chef-hat"
  | "chevron-left"
  | "chevron-right"
  | "clock"
  | "file-text"
  | "filter"
  | "flame"
  | "help-circle"
  | "info"
  | "lock"
  | "moon"
  | "pause"
  | "play"
  | "plus"
  | "printer"
  | "rotate-ccw"
  | "search"
  | "settings"
  | "sparkles"
  | "sun"
  | "volume-2"
  | "volume-x"
  | "x";

export type IconName = LucideIconName | KitchenGlyphName;

export interface IconProps {
  readonly name: IconName;
  readonly rtl: IconRtlBehavior;
  readonly size?: "sm" | "md";
  readonly filled?: boolean;
  readonly className?: string;
  readonly "aria-label"?: string;
}

const LUCIDE_MAP = {
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  award: Award,
  "battery-low": BatteryLow,
  "book-open": BookOpen,
  bookmark: Bookmark,
  "calendar-days": CalendarDays,
  camera: Camera,
  check: Check,
  "chef-hat": ChefHat,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  clock: Clock,
  "file-text": FileText,
  filter: Filter,
  flame: Flame,
  "help-circle": HelpCircle,
  info: Info,
  lock: Lock,
  moon: Moon,
  pause: Pause,
  play: Play,
  plus: Plus,
  printer: Printer,
  "rotate-ccw": RotateCcw,
  search: Search,
  settings: Settings,
  sparkles: Sparkles,
  sun: Sun,
  "volume-2": Volume2,
  "volume-x": VolumeX,
  x: X,
} as const;

function CustomKitchenGlyph({
  name,
  filled,
}: {
  readonly name: KitchenGlyphName;
  readonly filled: boolean;
}) {
  const fillClass = filled ? styles.filledShape : undefined;
  switch (name) {
    case "hotplate":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle
            cx="12"
            cy="11"
            r="6.5"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="11" r="2.75" stroke="currentColor" strokeWidth="1.75" />
          <path d="M5 20h14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "granite_pan":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M3.5 11h12.5v4.5a3.5 3.5 0 0 1-3.5 3.5H7a3.5 3.5 0 0 1-3.5-3.5V11Z"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 12.5h4.5M5.5 8h8.5M8.5 5.5h2.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "chopper":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="6"
            y="4"
            width="12"
            height="10"
            rx="2.5"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 14v5.5h8V14M12 6.5v5M9.5 9h5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "hand_mixer":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6 5h10a3 3 0 0 1 3 3v2H6V5Z"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 10v6.5a2 2 0 1 0 4 0V10M15 10v6.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "fridge":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="6"
            y="3"
            width="12"
            height="18"
            rx="2.5"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6 10h12M9 6.5v1.5M9 13v3"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "kettle":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6 9h9l1.5 10H4.5L6 9Z"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 10.5h2.5a2 2 0 0 1 0 4H16M8 6h5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "air_fryer":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="5"
            y="4"
            width="14"
            height="16"
            rx="3"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5 13h14M10 16.5h4M9 8.5h6"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "oven":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="4"
            y="4"
            width="16"
            height="16"
            rx="2.5"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="7" y="10" width="10" height="7" rx="1" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 7h1M12 7h1M16 7h1" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "microwave":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="3.5"
            y="6"
            width="17"
            height="12"
            rx="2"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="6" y="8.5" width="9" height="7" rx="1" stroke="currentColor" strokeWidth="1.75" />
          <path d="M17.5 10v.5M17.5 13.5v.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "no_bake_cup":
      return (
        <svg className={styles.svg} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M5.5 10h13l-1.5 9h-10L5.5 10Z"
            className={fillClass}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7 10c0-2 2-3.5 5-3.5s5 1.5 5 3.5M12 4v2.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

/**
 * Canonical 24x24 (1.75 stroke) Icon primitive enforcing explicit RTL mirroring semantics.
 */
export function Icon({
  name,
  rtl,
  size = "md",
  filled = false,
  className,
  "aria-label": ariaLabel,
}: IconProps) {
  const rtlClass =
    rtl === "mirror" ? styles.mirror : rtl === "localise" ? styles.localise : styles.never;
  const sizeClass = size === "sm" ? styles.sizeSm : styles.sizeMd;
  const classes = [styles.icon, sizeClass, rtlClass, className ?? ""].filter(Boolean).join(" ");

  const LucideComponent = (LUCIDE_MAP as Record<string, typeof Clock | undefined>)[name];

  return (
    <span
      className={classes}
      data-icon={name}
      data-rtl={rtl}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    >
      {LucideComponent ? (
        <LucideComponent className={styles.svg} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <CustomKitchenGlyph name={name as KitchenGlyphName} filled={filled} />
      )}
    </span>
  );
}
