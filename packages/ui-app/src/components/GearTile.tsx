import type { EquipmentCategory, EquipmentItem } from "food-core";
import { Icon, type KitchenGlyphName } from "./Icon.js";
import styles from "./GearTile.module.css";

export type GearSocketState = "equipped" | "stored" | "blueprint";

export interface GearTileProps {
  readonly item: EquipmentItem;
  readonly equipped: boolean;
  readonly socketState?: GearSocketState;
  readonly locale?: "en" | "ar";
  readonly unlockPreviewText?: string;
  readonly equippedBadgeText?: string;
  readonly lanesLabel?: string;
  readonly wishlisted?: boolean;
  readonly selected?: boolean;
  readonly onToggle: (equipmentId: string) => void;
  readonly onInspect?: (equipmentId: string) => void;
  readonly onToggleWishlist?: (equipmentId: string) => void;
  readonly "data-testid"?: string;
}

/**
 * Maps a hardware equipment item ID/category to the canonical 24x24 kitchen glyph.
 */
export function resolveGearGlyphName(
  equipmentId: string,
  category: EquipmentCategory,
): KitchenGlyphName {
  if (equipmentId.includes("hotplate")) return "hotplate";
  if (equipmentId.includes("pan") || equipmentId.includes("skillet")) return "granite_pan";
  if (equipmentId.includes("chopper")) return "chopper";
  if (equipmentId.includes("mixer")) return "hand_mixer";
  if (equipmentId.includes("fridge") || equipmentId.includes("freezer")) return "fridge";
  if (equipmentId.includes("kettle")) return "kettle";
  if (equipmentId.includes("air_fryer") || equipmentId.includes("airfryer")) return "air_fryer";
  if (equipmentId.includes("oven")) return "oven";
  if (equipmentId.includes("microwave")) return "microwave";

  switch (category) {
    case "HEAT":
      return "hotplate";
    case "VESSEL":
      return "granite_pan";
    case "PREP":
      return "chopper";
    case "COLD":
      return "fridge";
  }
}

/**
 * Tactile 3-state kitchen hardware socket tile for Gear Locker pegboard interactions:
 * - equipped: raised stoneware card with Herb Sage border + bevel + tinted glyph
 * - stored: recessed clay socket cavity with muted glyph
 * - blueprint: dashed drafting slot with monochrome glyph + upgrade connector pill
 */
export function GearTile({
  item,
  equipped,
  socketState,
  locale = "en",
  unlockPreviewText,
  equippedBadgeText = locale === "ar" ? "متاح" : "Equipped",
  lanesLabel = locale === "ar"
    ? item.heat_lanes > 0
      ? `${item.heat_lanes} شعلة`
      : "بدون تسخين"
    : `${item.heat_lanes} lane${item.heat_lanes === 1 ? "" : "s"}`,
  wishlisted = false,
  selected = false,
  onToggle,
  onInspect,
  onToggleWishlist,
  "data-testid": testId,
}: GearTileProps) {
  const isAr = locale === "ar";
  const resolvedState: GearSocketState = socketState ?? (equipped ? "equipped" : "blueprint");
  const displayName = isAr ? (item.name_ar ?? item.name) : item.name;
  const secondaryName = isAr ? (item.name_ar ? item.name : undefined) : item.name_ar;
  const glyphName = resolveGearGlyphName(item.id, item.category);

  const stateClass =
    resolvedState === "equipped"
      ? styles.tileEquipped
      : resolvedState === "stored"
        ? styles.tileStored
        : styles.tileBlueprint;

  const tileClasses = [
    styles.tile,
    stateClass,
    selected ? styles.tileSelected : "",
    onToggleWishlist && !equipped ? styles.tileWithPin : "",
  ]
    .filter(Boolean)
    .join(" ");

  const buttonNode = (
    <button
      type="button"
      aria-pressed={equipped}
      data-testid={testId ?? `gear-tile-${item.id}`}
      data-socket-state={resolvedState}
      onClick={() => onToggle(item.id)}
      onMouseEnter={onInspect ? () => onInspect(item.id) : undefined}
      onFocus={onInspect ? () => onInspect(item.id) : undefined}
      className={tileClasses}
    >
      <div className={styles.topRow}>
        <span
          className={
            resolvedState === "equipped"
              ? `${styles.iconWrap} ${styles.iconWrapEquipped}`
              : resolvedState === "stored"
                ? `${styles.iconWrap} ${styles.iconWrapStored}`
                : `${styles.iconWrap} ${styles.iconWrapBlueprint}`
          }
        >
          <Icon name={glyphName} rtl="never" filled={resolvedState === "equipped"} />
        </span>

        <span
          className={
            resolvedState === "equipped"
              ? styles.badgeEquipped
              : resolvedState === "stored"
                ? styles.badgeStored
                : styles.badgePreview
          }
          dir="auto"
        >
          {resolvedState === "equipped" ? (
            <>
              <span className={styles.activeDot} aria-hidden="true" />
              <span>{equippedBadgeText}</span>
            </>
          ) : (
            (unlockPreviewText ?? lanesLabel)
          )}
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
        {resolvedState === "stored" ? (
          <span className={styles.storedTag}>{isAr ? "مخزّن" : "Stored"}</span>
        ) : null}
      </div>
    </button>
  );

  if (!onToggleWishlist || equipped) {
    return buttonNode;
  }

  return (
    <div className={styles.tileShell}>
      {buttonNode}
      <button
        type="button"
        className={wishlisted ? `${styles.wishlistPin} ${styles.wishlistPinActive}` : styles.wishlistPin}
        data-testid={`wishlist-toggle-${item.id}`}
        aria-pressed={wishlisted}
        aria-label={
          wishlisted
            ? isAr
              ? `إزالة ${displayName} من قائمة الرغبات`
              : `Remove ${displayName} from wishlist`
            : isAr
              ? `حفظ ${displayName} في قائمة الرغبات`
              : `Pin ${displayName} to wishlist`
        }
        onClick={() => onToggleWishlist(item.id)}
      >
        <Icon name="bookmark" size="sm" rtl="never" />
      </button>
    </div>
  );
}
