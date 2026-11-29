import React from "react";
import type { BlueprintVessel } from "food-core";
import styles from "./BlueprintPlate.module.css";

export const ALL_BLUEPRINT_VESSELS: readonly BlueprintVessel[] = [
  "skillet",
  "pot",
  "bowl",
  "jar",
  "dessert_cup",
  "chopper",
  "plate",
  "pan_lid",
  "mixer",
  "thermos",
];

function hashKey(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministically picks one of the 10 monochrome warm-ink kitchen vessel blueprints.
 */
export function resolveBlueprintVessel(
  recipeId: string,
  hint?: {
    readonly explicit?: BlueprintVessel;
    readonly slot?: string;
    readonly role?: string;
    readonly requiredCaps?: readonly string[];
  },
): BlueprintVessel {
  if (hint?.explicit) {
    return hint.explicit;
  }
  if (hint?.slot === "DESSERT") {
    return "dessert_cup";
  }
  if (hint?.role === "SAUCE") {
    return "jar";
  }
  const caps = hint?.requiredCaps ?? [];
  if (caps.includes("COVERED_SKILLET")) return "pan_lid";
  if (caps.includes("SEAR_SAUTE") || caps.includes("DEEP_PAN")) return "skillet";
  if (caps.includes("BOIL_SIMMER")) return "pot";
  if (caps.includes("WHIP_EMULSIFY") || caps.includes("SMOOTH_EMULSIFY")) return "mixer";
  if (caps.includes("CHOP_MINCE") || caps.includes("PUREE_SOFT")) return "chopper";
  if (hint?.slot === "BREAKFAST") return "bowl";
  if (hint?.slot === "LUNCH" || hint?.slot === "DINNER") return "plate";
  return ALL_BLUEPRINT_VESSELS[hashKey(recipeId) % ALL_BLUEPRINT_VESSELS.length] ?? "skillet";
}

function VesselArtwork({ vessel }: { readonly vessel: BlueprintVessel }): React.ReactElement {
  switch (vessel) {
    case "skillet":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <ellipse cx="48" cy="48" rx="30" ry="18" strokeWidth="2.2" />
          <ellipse cx="48" cy="48" rx="22" ry="12" strokeWidth="1.4" strokeDasharray="4 4" />
          <path d="M77 48h30" strokeWidth="3.5" />
          <circle cx="104" cy="48" r="2.2" strokeWidth="1.5" />
          <path d="M36 24c0-5 4-5 4-10M48 22c0-5 4-5 4-10M60 24c0-5 4-5 4-10" strokeWidth="1.5" />
        </svg>
      );
    case "pot":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <rect x="26" y="34" width="68" height="36" rx="10" strokeWidth="2.2" />
          <path d="M22 34h76M14 44h12M94 44h12" strokeWidth="2.2" />
          <path d="M44 26h32M56 26v-5a4 4 0 0 1 8 0v5" strokeWidth="2" />
          <path d="M36 52h48" strokeWidth="1.4" strokeDasharray="5 4" />
        </svg>
      );
    case "bowl":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <path d="M20 40h80a40 32 0 0 1-80 0Z" strokeWidth="2.2" />
          <path d="M42 74h36" strokeWidth="2.4" />
          <path d="M34 40c6-8 14-8 20 0M66 40c6-8 14-8 20 0" strokeWidth="1.6" />
          <line x1="28" y1="50" x2="92" y2="50" strokeWidth="1.4" strokeDasharray="4 4" />
        </svg>
      );
    case "jar":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <rect x="42" y="16" width="36" height="8" rx="3" strokeWidth="2.2" />
          <path d="M46 24v6l-8 8v34a8 8 0 0 0 8 8h28a8 8 0 0 0 8-8V38l-8-8v-6" strokeWidth="2.2" />
          <rect x="46" y="44" width="28" height="20" rx="3" strokeWidth="1.5" strokeDasharray="3 3" />
        </svg>
      );
    case "dessert_cup":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <path d="M30 34h60l-8 30a22 14 0 0 1-44 0Z" strokeWidth="2.2" />
          <path d="M46 76h28M60 66v10" strokeWidth="2.2" />
          <path d="M38 34c4-10 14-14 22-10 8-4 18 0 22 10" strokeWidth="1.8" />
          <circle cx="60" cy="20" r="4" strokeWidth="1.8" />
        </svg>
      );
    case "chopper":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <rect x="34" y="34" width="52" height="38" rx="8" strokeWidth="2.2" />
          <path d="M40 34l6-12h28l6 12" strokeWidth="2.2" />
          <line x1="60" y1="40" x2="60" y2="66" strokeWidth="2" />
          <path d="M46 50l28 6M74 50l-28 6" strokeWidth="1.8" />
        </svg>
      );
    case "plate":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <ellipse cx="60" cy="48" rx="40" ry="24" strokeWidth="2.2" />
          <ellipse cx="60" cy="48" rx="28" ry="15" strokeWidth="1.5" strokeDasharray="4 4" />
          <path d="M46 46c4-6 10-6 14 0s10 6 14 0" strokeWidth="1.6" />
        </svg>
      );
    case "pan_lid":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <path d="M22 48h68a10 10 0 0 1-10 18H32a10 10 0 0 1-10-18Z" strokeWidth="2.2" />
          <path d="M26 44c6-16 56-16 62 0" strokeWidth="2.2" />
          <path d="M51 30h12" strokeWidth="2.5" />
          <path d="M90 52h18" strokeWidth="3" />
        </svg>
      );
    case "mixer":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <rect x="52" y="14" width="16" height="24" rx="4" strokeWidth="2.2" />
          <line x1="60" y1="38" x2="60" y2="56" strokeWidth="2.2" />
          <path d="M44 72c0-10 8-16 16-16s16 6 16 16H44Z" strokeWidth="2.2" />
          <path d="M52 64h16" strokeWidth="1.6" strokeDasharray="3 3" />
        </svg>
      );
    case "thermos":
      return (
        <svg className={styles.vesselSvg} viewBox="0 0 120 90" aria-hidden="true">
          <rect x="44" y="14" width="32" height="10" rx="3" strokeWidth="2.2" />
          <rect x="40" y="24" width="40" height="52" rx="8" strokeWidth="2.2" />
          <path d="M48 38h24M48 52h24M48 64h16" strokeWidth="1.5" strokeDasharray="4 4" />
        </svg>
      );
  }
}

export interface BlueprintPlateProps {
  readonly vessel: BlueprintVessel;
  readonly lang?: "en" | "ar";
  readonly flavorLabel?: string;
  readonly tone?: "terracotta" | "sage" | "honey" | "berry";
  readonly hideStamp?: boolean;
  readonly fillContainer?: boolean;
  readonly testId?: string;
}

/**
 * Fog-of-War monochrome warm-ink vessel blueprint rendered on drafting parchment (`4:3`).
 */
export function BlueprintPlate({
  vessel,
  lang = "en",
  flavorLabel,
  tone = "terracotta",
  hideStamp = false,
  fillContainer = false,
  testId,
}: BlueprintPlateProps): React.ReactElement {
  const isAr = lang === "ar";
  const swatchClass =
    tone === "sage"
      ? `${styles.swatch} ${styles.swatchSage}`
      : tone === "honey"
        ? `${styles.swatch} ${styles.swatchHoney}`
        : tone === "berry"
          ? `${styles.swatch} ${styles.swatchBerry}`
          : styles.swatch;

  return (
    <div
      className={fillContainer ? `${styles.plate} ${styles.plateFill}` : styles.plate}
      data-blueprint-vessel={vessel}
      data-testid={testId ?? `blueprint-plate-${vessel}`}
      role="img"
      aria-label={
        isAr
          ? `مخطط طبق (${vessel}) — صوّر عند أول طهي`
          : `Recipe blueprint (${vessel}) — snap on first cook`
      }
    >
      {flavorLabel ? (
        <span className={styles.flavorDot}>
          <span className={swatchClass} aria-hidden="true" />
          <span>{flavorLabel}</span>
        </span>
      ) : null}

      <VesselArtwork vessel={vessel} />

      {!hideStamp ? (
        <div className={styles.stamp}>
          <span>{isAr ? "مخطط · صوّر عند أول طهي" : "BLUEPRINT · SNAP ON 1ST COOK"}</span>
          <span>{vessel.replace("_", " ").toUpperCase()}</span>
        </div>
      ) : null}
    </div>
  );
}
