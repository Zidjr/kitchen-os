import styles from "./views.module.css";

/**
 * Touch-friendly numeric stepper (`>= 44x44px` - / + buttons + 16px numeric input)
 * so iOS Safari never zooms on focus and thumb adjustment is effortless.
 */
export function NumericStepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  ariaLabel,
  testId,
}: {
  readonly value: number;
  readonly onChange: (next: number) => void;
  readonly step?: number;
  readonly min?: number;
  readonly max?: number;
  readonly ariaLabel?: string;
  readonly testId?: string;
}) {
  const clamp = (raw: number) => Math.max(min, Math.min(max, raw));

  return (
    <div className={styles.numericStepper}>
      <button
        type="button"
        className={styles.stepperBtn}
        onClick={() => onChange(clamp(Math.round((value - step) * 100) / 100))}
        aria-label={ariaLabel ? `Decrease ${ariaLabel}` : "Decrease"}
        disabled={value <= min}
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step="any"
        className={`${styles.stepperInput} numeric`}
        value={value}
        aria-label={ariaLabel}
        data-testid={testId}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) {
            onChange(clamp(parsed));
          }
        }}
      />
      <button
        type="button"
        className={styles.stepperBtn}
        onClick={() => onChange(clamp(Math.round((value + step) * 100) / 100))}
        aria-label={ariaLabel ? `Increase ${ariaLabel}` : "Increase"}
        disabled={value >= max}
      >
        +
      </button>
    </div>
  );
}
