import React from "react";
import type { Capability, MasteryLevel, PlayabilityStatus, RecipeMedia } from "food-core";
import type { StoragePort } from "storage-local";
import { Icon, type KitchenGlyphName } from "../../components/Icon.js";
import { NumericStat } from "../../design/NumericStat.js";
import { RecipePlateMedia } from "./RecipePlateMedia.js";
import styles from "./DishCard.module.css";

const ROMAN_LEVEL: Readonly<Record<MasteryLevel, string>> = {
  1: "I",
  2: "II",
  3: "III",
};

/**
 * Maps recipe capabilities to at most 3 monochrome kitchen gear icons shown inside the bottom scrim.
 */
export function selectScrimGearIcons(
  caps: readonly Capability[] = [],
  slot?: string,
): readonly KitchenGlyphName[] {
  const icons: KitchenGlyphName[] = [];
  const pushUnique = (name: KitchenGlyphName) => {
    if (!icons.includes(name) && icons.length < 3) {
      icons.push(name);
    }
  };

  for (const cap of caps) {
    if (cap === "SEAR_SAUTE" || cap === "BOIL_SIMMER") pushUnique("hotplate");
    else if (cap === "DEEP_PAN" || cap === "COVERED_SKILLET") pushUnique("granite_pan");
    else if (cap === "CHOP_MINCE" || cap === "PUREE_SOFT") pushUnique("chopper");
    else if (cap === "WHIP_EMULSIFY" || cap === "SMOOTH_EMULSIFY") pushUnique("hand_mixer");
    else if (cap === "REFRIGERATION" || cap === "FREEZER") pushUnique("fridge");
    else if (cap === "BOIL_WATER_FAST") pushUnique("kettle");
    else if (cap === "CRISP_AIR_FRY") pushUnique("air_fryer");
    else if (cap === "OVEN_BAKE" || cap === "DRY_CONVECTION" || cap === "BROIL") pushUnique("oven");
    else if (cap === "MICROWAVE_REHEAT") pushUnique("microwave");
  }

  if (icons.length === 0) {
    pushUnique(slot === "DESSERT" ? "no_bake_cup" : "granite_pan");
  }
  return icons.slice(0, 3);
}

export interface DishCardProps {
  readonly recipeId: string;
  readonly title: string;
  readonly prepMin: number;
  readonly proteinG: number;
  readonly fatG: number;
  readonly costEgp: number;
  readonly currency?: string;
  readonly masteryLevel?: MasteryLevel;
  readonly playabilityStatus?: PlayabilityStatus;
  readonly requiredCaps?: readonly Capability[];
  readonly slot?: string;
  readonly role?: string;
  readonly media?: RecipeMedia;
  readonly storage?: StoragePort;
  readonly lang?: "en" | "ar";
  readonly showCaptureControls?: boolean;
  readonly onPhotoUnlocked?: (media: RecipeMedia) => void;
  readonly onOpenDetails?: () => void;
  readonly onUnlockGear?: () => void;
  readonly children?: React.ReactNode;
  readonly testId?: string;
}

/**
 * Canonical Kitchen OS Dish Card:
 * - `4:3` photo or Fog-of-War blueprint
 * - Top-start circular Roman `I`/`II`/`III` Mastery Seal
 * - Bottom `26%` Warm Espresso scrim holding ONLY Prep Time Pill + `<= 3` monochrome `18x18` gear icons
 * - Title strictly BELOW the photo (`line-clamp: 2`)
 * - Single-row 3-stat tabular strip (`Protein | Fat | Cost EGP`)
 */
export function DishCard({
  recipeId,
  title,
  prepMin,
  proteinG,
  fatG,
  costEgp,
  currency = "EGP",
  masteryLevel = 1,
  playabilityStatus = "UNLOCKED",
  requiredCaps = [],
  slot,
  role,
  media,
  storage,
  lang = "en",
  showCaptureControls = false,
  onPhotoUnlocked,
  onOpenDetails,
  onUnlockGear,
  children,
  testId,
}: DishCardProps): React.ReactElement {
  const isAr = lang === "ar";
  const isLocked = playabilityStatus === "LOCKED";
  const isWorkaround = playabilityStatus === "WORKAROUND_UNLOCKED";
  const scrimIcons = selectScrimGearIcons(requiredCaps, slot);

  const cardClass = [
    styles.card,
    isWorkaround ? styles.cardWorkaround : "",
    isLocked ? styles.cardLocked : "",
  ]
    .filter(Boolean)
    .join(" ");

  const handleMediaOrTitleClick = () => {
    if (!isLocked && onOpenDetails) {
      onOpenDetails();
    }
  };

  return (
    <article
      className={cardClass}
      data-testid={testId ?? `dish-card-${recipeId}`}
      data-playability={playabilityStatus}
    >
      <div
        className={[
          styles.mediaWrap,
          isLocked ? styles.mediaLocked : "",
          !isLocked && onOpenDetails ? styles.clickableZone : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button, input, label")) return;
          handleMediaOrTitleClick();
        }}
      >
        <RecipePlateMedia
          recipeId={recipeId}
          title={title}
          media={media}
          storage={storage}
          lang={lang}
          slot={slot}
          role={role}
          requiredCaps={requiredCaps}
          hideBlueprintStamp={true}
          showCaptureControls={showCaptureControls && !isLocked}
          onPhotoUnlocked={onPhotoUnlocked}
          overlay={
            <>
              <span
                className={
                  masteryLevel === 3
                    ? `${styles.masterySeal} ${styles.masterySealUnlocked}`
                    : styles.masterySeal
                }
                data-testid={`dish-mastery-seal-${recipeId}`}
                aria-label={
                  isAr ? `مستوى الإتقان ${masteryLevel}` : `Mastery level ${masteryLevel}`
                }
              >
                {ROMAN_LEVEL[masteryLevel]}
              </span>

              <div className={styles.scrimBand} data-testid={`dish-scrim-${recipeId}`}>
                <span className={styles.prepPill} data-testid={`dish-prep-pill-${recipeId}`}>
                  <Icon name="clock" size="sm" rtl="never" />
                  <NumericStat value={prepMin} unit={isAr ? "د" : "min"} lang={lang} />
                </span>

                <span className={styles.gearStrip} data-testid={`dish-gear-icons-${recipeId}`}>
                  {scrimIcons.map((glyph) => (
                    <span key={glyph} className={styles.gearBadge}>
                      <Icon name={glyph} size="sm" rtl="never" />
                    </span>
                  ))}
                </span>
              </div>
            </>
          }
        />
      </div>

      <div className={styles.body}>
        <div className={styles.titleRow}>
          {!isLocked && onOpenDetails ? (
            <button
              type="button"
              className={styles.titleTrigger}
              onClick={handleMediaOrTitleClick}
            >
              <h3 className={styles.title} dir="auto" data-testid={`dish-title-${recipeId}`}>
                {title}
              </h3>
            </button>
          ) : (
            <h3 className={styles.title} dir="auto" data-testid={`dish-title-${recipeId}`}>
              {title}
            </h3>
          )}
          {isWorkaround ? (
            <span className={styles.workaroundBadge} data-testid={`dish-workaround-chip-${recipeId}`}>
              {isAr ? "بطريقة بديلة" : "Stovetop Workaround"}
            </span>
          ) : null}
          {isLocked ? (
            <span className={styles.lockedBadge} data-testid={`dish-locked-chip-${recipeId}`}>
              <Icon name="lock" size="sm" rtl="never" />
              <span>{isAr ? "مقفول" : "Locked"}</span>
            </span>
          ) : null}
        </div>

        <div className={styles.statStrip} data-testid={`dish-stat-strip-${recipeId}`}>
          <div className={styles.statCell}>
            <NumericStat
              value={proteinG}
              unit={isAr ? "جم" : "g"}
              lang={lang}
              className={styles.statValue}
            />
            <span className={styles.statLabel}>{isAr ? "بروتين" : "Protein"}</span>
          </div>
          <div className={styles.statCell}>
            <NumericStat
              value={fatG}
              unit={isAr ? "جم" : "g"}
              lang={lang}
              className={styles.statValue}
            />
            <span className={styles.statLabel}>{isAr ? "دهون" : "Fat"}</span>
          </div>
          <div className={styles.statCell}>
            <NumericStat
              value={costEgp}
              unit={isAr ? "ج.م" : currency}
              kind="price"
              lang={lang}
              className={styles.statValue}
            />
            <span className={styles.statLabel}>{isAr ? "التكلفة" : "Cost"}</span>
          </div>
        </div>

        <div className={styles.cardFooterGroup}>
          {children ? <div className={styles.footerSlot}>{children}</div> : null}

          {isLocked && onUnlockGear ? (
            <button
              type="button"
              className={styles.inspectBtn}
              data-testid={`dish-unlock-gear-${recipeId}`}
              onClick={onUnlockGear}
            >
              <Icon name="lock" size="sm" rtl="never" />
              <span>{isAr ? "افتحها من معدات المطبخ" : "Unlock in Kitchen Gear"}</span>
              <Icon name="chevron-right" size="sm" rtl="mirror" />
            </button>
          ) : onOpenDetails ? (
            <button
              type="button"
              className={styles.inspectBtn}
              data-testid={`dish-open-sheet-${recipeId}`}
              onClick={onOpenDetails}
            >
              <span>{isAr ? "شوف الوصفة والخطوات" : "View Recipe & Steps"}</span>
              <Icon name="chevron-right" size="sm" rtl="mirror" />
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
