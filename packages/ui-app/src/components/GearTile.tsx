import type { EquipmentCategory, EquipmentItem } from "food-core";
import styles from "./GearTile.module.css";

export interface GearTileProps {
  readonly item: EquipmentItem;
  readonly equipped: boolean;
  readonly locale?: "en" | "ar";
  readonly unlockPreviewText?: string;
  readonly equippedBadgeText?: string;
  readonly lanesLabel?: string;
  readonly onToggle: (equipmentId: string) => void;
  readonly "data-testid"?: string;
}

function CategoryGlyph({ category }: { readonly category: EquipmentCategory }) {
  switch (category) {
    case "HEAT":
      return (
        <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
          <path d="M5 20h14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "VESSEL":
      return (
        <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 10h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-5Z"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path d="M6 7h12M10 4h4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "PREP":
      return (
        <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="6"
            y="4"
            width="12"
            height="10"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path d="M8 14v5h8v-5M12 6v6M9 9h6" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      );
    case "COLD":
      return (
        <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="6"
            y="3"
            width="12"
            height="18"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M6 10h12M9 6v2M9 13v3"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

/**
 * Tactile kitchen hardware tile for Gear Locker equip/unequip rack interactions.
 */
export function GearTile({
  item,
  equipped,
  locale = "en",
  unlockPreviewText,
  equippedBadgeText = locale === "ar" ? "متاح" : "Equipped",
  lanesLabel = locale === "ar"
    ? item.heat_lanes > 0
      ? `${item.heat_lanes} شعلة`
      : "بدون تسخين"
    : `${item.heat_lanes} lane${item.heat_lanes === 1 ? "" : "s"}`,
  onToggle,
  "data-testid": testId,
}: GearTileProps) {
  const displayName = locale === "ar" ? (item.name_ar ?? item.name) : item.name;
  const secondaryName = locale === "ar" ? (item.name_ar ? item.name : undefined) : item.name_ar;

  return (
    <button
      type="button"
      aria-pressed={equipped}
      data-testid={testId ?? `gear-tile-${item.id}`}
      onClick={() => onToggle(item.id)}
      className={`${styles.tile} ${equipped ? styles.tileEquipped : styles.tileAvailable}`}
    >
      <div className={styles.topRow}>
        <span className={styles.iconWrap}>
          <CategoryGlyph category={item.category} />
        </span>
        <span className={equipped ? styles.badgeEquipped : styles.badgePreview} dir="auto">
          {equipped ? equippedBadgeText : (unlockPreviewText ?? lanesLabel)}
        </span>
      </div>
      <div className={styles.textBlock}>
        <span className={styles.primaryName} dir="auto">
          {displayName}
        </span>
        {secondaryName ? (
          <span className={styles.secondaryName} dir="auto">
            {secondaryName}
          </span>
        ) : null}
      </div>
      <div className={styles.metaRow}>
        <span className={styles.lanesMeta} dir="auto">
          {lanesLabel}
        </span>
      </div>
    </button>
  );
}
