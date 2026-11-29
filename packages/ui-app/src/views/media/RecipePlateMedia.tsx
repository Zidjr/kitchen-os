import React, { useEffect, useId, useRef, useState } from "react";
import type { BlueprintVessel, RecipeMedia } from "food-core";
import {
  encodeImageTo4x3Webp,
  resolveRecipeMediaBlobKey,
  type StoragePort,
} from "storage-local";
import { Icon } from "../../components/Icon.js";
import { BlueprintPlate, resolveBlueprintVessel } from "./BlueprintPlate.js";
import styles from "./RecipePlateMedia.module.css";

export interface RecipePlateMediaProps {
  readonly recipeId: string;
  readonly title: string;
  readonly media?: RecipeMedia;
  readonly storage?: StoragePort;
  readonly lang?: "en" | "ar";
  readonly slot?: string;
  readonly role?: string;
  readonly requiredCaps?: readonly string[];
  readonly flavorLabel?: string;
  readonly tone?: "terracotta" | "sage" | "honey" | "berry";
  readonly showCaptureControls?: boolean;
  readonly hideBlueprintStamp?: boolean;
  readonly variant?: "default" | "square" | "ambient";
  readonly onPhotoUnlocked?: (media: RecipeMedia) => void;
  readonly onSkipCapture?: () => void;
  readonly overlay?: React.ReactNode;
}

/**
 * Offline-first `4:3` recipe plate renderer. Hydrates locally stored WebP blobs from IndexedDB
 * (`StoragePort.getRecipeMediaBlob`), falls back to deterministic monochrome warm-ink SVG vessel
 * blueprints, and offers a solo "Cook & Snap to Unlock" camera/file capture flow.
 */
export function RecipePlateMedia({
  recipeId,
  title,
  media,
  storage,
  lang = "en",
  slot,
  role,
  requiredCaps,
  flavorLabel,
  tone = "terracotta",
  showCaptureControls = false,
  hideBlueprintStamp = false,
  variant = "default",
  onPhotoUnlocked,
  onSkipCapture,
  overlay,
}: RecipePlateMediaProps): React.ReactElement {
  const isAr = lang === "ar";
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const blobKey = media?.blob_key ?? resolveRecipeMediaBlobKey(recipeId);
  const vessel: BlueprintVessel = resolveBlueprintVessel(recipeId, {
    explicit: media?.blueprint_vessel,
    slot,
    role,
    requiredCaps,
  });

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    async function hydrateBlob(): Promise<void> {
      if (!storage) {
        setObjectUrl(null);
        return;
      }
      try {
        const blob = await storage.getRecipeMediaBlob(blobKey);
        if (!active) return;
        if (blob && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
          createdUrl = URL.createObjectURL(blob);
          setObjectUrl(createdUrl);
        } else {
          setObjectUrl(null);
        }
      } catch {
        if (active) setObjectUrl(null);
      }
    }

    void hydrateBlob();

    return () => {
      active = false;
      if (createdUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [storage, blobKey, media?.blob_key]);

  const resolvedSrc =
    objectUrl ??
    (media?.image_source && media.image_source !== "blueprint" ? (media.image_path ?? null) : null);
  const showPhoto = Boolean(resolvedSrc) && failedSrc !== resolvedSrc;
  const isCompactVariant = variant === "square" || variant === "ambient";
  const rootClass = variant === "ambient" ? styles.rootFill : variant === "square" ? styles.rootSquare : undefined;
  const frameClass =
    variant === "ambient"
      ? `${styles.frame} ${styles.frameAmbient}`
      : variant === "square"
        ? `${styles.frame} ${styles.frameSquare}`
        : styles.frame;

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const encoded = await encodeImageTo4x3Webp(file);
      if (storage) {
        await storage.saveRecipeMediaBlob(blobKey, encoded.blob);
      }
      if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
        setObjectUrl((prev) => {
          if (prev && typeof URL.revokeObjectURL === "function") {
            URL.revokeObjectURL(prev);
          }
          return URL.createObjectURL(encoded.blob);
        });
      }
      setFailedSrc(null);
      setJustUnlocked(true);
      setSkipped(false);
      onPhotoUnlocked?.({
        blob_key: blobKey,
        image_source: "user_photo",
        blueprint_vessel: vessel,
      });
    } catch {
      setErrorMsg(
        isAr
          ? "معرفناش نحفظ الصورة على جهازك. جرب تاني في أي وقت."
          : "Could not save photo locally. You can retry anytime.",
      );
    } finally {
      setSaving(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <div className={rootClass} data-testid={`recipe-plate-media-${recipeId}`}>
      <div className={frameClass}>
        {showPhoto && resolvedSrc ? (
          <img
            className={justUnlocked ? `${styles.photo} ${styles.photoRevealed}` : styles.photo}
            src={resolvedSrc}
            alt={variant === "ambient" ? "" : title}
            loading="lazy"
            onError={() => setFailedSrc(resolvedSrc)}
            data-testid={`recipe-plate-photo-${recipeId}`}
          />
        ) : (
          <BlueprintPlate
            vessel={vessel}
            lang={lang}
            flavorLabel={isCompactVariant ? undefined : flavorLabel}
            tone={tone}
            hideStamp={hideBlueprintStamp || isCompactVariant}
            fillContainer={isCompactVariant}
            testId={`recipe-plate-blueprint-${recipeId}`}
          />
        )}
        {overlay}
      </div>

      {showCaptureControls ? (
        <div className={styles.captureBar} data-testid={`cook-snap-controls-${recipeId}`}>
          <input
            ref={fileInputRef}
            id={inputId}
            className={styles.hiddenInput}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleFileChange(e)}
            aria-label={isAr ? "إضافة أو تغيير صورة الطبق" : "Add or change dish photo"}
            data-testid={`cook-snap-input-${recipeId}`}
          />
          {!showPhoto ? (
            <>
              <button
                type="button"
                className={styles.captureBtn}
                disabled={saving}
                onClick={() => fileInputRef.current?.click()}
                data-testid={`cook-snap-button-${recipeId}`}
              >
                <Icon name="camera" size="sm" rtl="never" />
                <span>
                  {saving
                    ? isAr
                      ? "جاري الحفظ…"
                      : "Saving…"
                    : isAr
                      ? "إضافة صورة للطبق"
                      : "Add Dish Photo"}
                </span>
              </button>
              <button
                type="button"
                className={styles.skipBtn}
                onClick={() => {
                  setSkipped(true);
                  onSkipCapture?.();
                }}
                data-testid={`cook-snap-skip-${recipeId}`}
              >
                {isAr ? "تخطي دلوقتي" : "Skip for Now"}
              </button>
            </>
          ) : (
            <button
              type="button"
              className={styles.changePhotoBtn}
              disabled={saving}
              onClick={() => fileInputRef.current?.click()}
              data-testid={`cook-snap-button-${recipeId}`}
            >
              <Icon name="camera" size="sm" rtl="never" />
              <span>
                {saving
                  ? isAr
                    ? "جاري الحفظ…"
                    : "Saving…"
                  : isAr
                    ? "تغيير الصورة"
                    : "Change Photo"}
              </span>
            </button>
          )}
          {skipped && !showPhoto ? (
            <p className={styles.skippedNote}>
              {isAr
                ? "تم الاحتفاظ بالمخطط — تقدر تضيف صورة في أي وقت."
                : "Kept as illustrated card — add a photo anytime."}
            </p>
          ) : null}
          {errorMsg ? <p className={styles.errorNote}>{errorMsg}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
