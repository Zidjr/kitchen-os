import styles from "./MetricPill.module.css";

export type PillTone = "neutral" | "sage" | "amber" | "terracotta" | "dessert" | "cobalt";

export interface MetricPillProps {
  readonly label: string;
  readonly value: string;
  readonly unit?: string;
  readonly tone?: PillTone;
  readonly compact?: boolean;
  readonly className?: string;
  readonly "data-testid"?: string;
}

const TONE_CLASS: Record<PillTone, string | undefined> = {
  neutral: styles.toneNeutral,
  sage: styles.toneSage,
  amber: styles.toneAmber,
  terracotta: styles.toneTerracotta,
  dessert: styles.toneDessert,
  cobalt: styles.toneCobalt,
};

/**
 * Neutral numeric telemetry & status badge (no moralized scores).
 */
export function MetricPill({
  label,
  value,
  unit,
  tone = "neutral",
  compact = false,
  className,
  "data-testid": testId,
}: MetricPillProps) {
  const classes = [styles.pill, TONE_CLASS[tone], compact ? styles.compact : "", className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} data-testid={testId}>
      <span className={styles.valueGroup}>
        <span className={styles.value}>{value}</span>
        {unit ? (
          <span className={styles.unit} dir="auto">
            {unit}
          </span>
        ) : null}
      </span>
      <span className={styles.label} dir="auto">
        {label}
      </span>
    </span>
  );
}
