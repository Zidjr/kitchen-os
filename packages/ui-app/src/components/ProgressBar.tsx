import { useId } from "react";
import styles from "./ProgressBar.module.css";

export type ProgressTone = "primary" | "sage" | "dessert";

export interface ProgressBarProps {
  readonly label: string;
  readonly value: number;
  readonly max: number;
  readonly valueText: string;
  readonly tone?: ProgressTone;
  readonly thresholdPct?: number;
  readonly helperText?: string;
}

const FILL_TONE_CLASS: Record<ProgressTone, string | undefined> = {
  primary: styles.fillPrimary,
  sage: styles.fillSage,
  dessert: styles.fillDessert,
};

function clampPct(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (value / max) * 100));
}

/**
 * Neutral non-shaming progress bar for daily protein floor and prep checkpoints.
 */
export function ProgressBar({
  label,
  value,
  max,
  valueText,
  tone = "sage",
  thresholdPct,
  helperText,
}: ProgressBarProps) {
  const labelId = useId();
  const safeMax = Number.isFinite(max) && max > 0 ? max : 1;
  const clampedValue = Number.isFinite(value) ? Math.max(0, Math.min(safeMax, value)) : 0;
  const widthPct = clampPct(clampedValue, safeMax);
  const clampedThreshold =
    typeof thresholdPct === "number" && Number.isFinite(thresholdPct)
      ? Math.max(0, Math.min(100, thresholdPct))
      : undefined;

  return (
    <div className={styles.wrapper}>
      <div className={styles.labelRow}>
        <span id={labelId} className={styles.label} dir="auto">
          {label}
        </span>
        <span className={styles.valueText} dir="auto">
          {valueText}
        </span>
      </div>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clampedValue}
        aria-valuetext={valueText}
        className={styles.track}
      >
        <div
          className={`${styles.fill} ${FILL_TONE_CLASS[tone]}`}
          style={{ width: `${widthPct}%` }}
        />
        {clampedThreshold !== undefined ? (
          <span
            data-testid="progress-threshold-marker"
            className={styles.thresholdMarker}
            style={{ insetInlineStart: `${clampedThreshold}%` }}
            aria-hidden="true"
          />
        ) : null}
      </div>
      {helperText ? (
        <p className={styles.helperText} dir="auto">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
