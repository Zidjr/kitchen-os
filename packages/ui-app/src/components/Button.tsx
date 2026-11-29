import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "escape";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: "md" | "lg";
  readonly fullWidth?: boolean;
}

const VARIANT_CLASS: Record<Exclude<ButtonVariant, "primary">, string | undefined> = {
  secondary: styles.secondary,
  quiet: styles.quiet,
  escape: styles.escape,
};

const SIZE_CLASS: Record<"md" | "lg", string | undefined> = {
  md: styles.sizeMd,
  lg: styles.sizeLg,
};

/**
 * Tactile workbench action button obeying the >=48px touch target floor.
 * Primary variant renders the 3-layer GPU-composited 3D pushable CTA (.shadow, .edge, .front)
 * with 34ms active press detent.
 */
export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  if (variant === "primary") {
    const classes = [
      styles.pushable,
      SIZE_CLASS[size],
      fullWidth ? styles.fullWidth : "",
      className ?? "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <button type={type} className={classes} data-pushable="3d" {...rest}>
        <span className={styles.shadow} aria-hidden="true" />
        <span className={styles.edge} aria-hidden="true" />
        <span className={styles.front}>{children}</span>
      </button>
    );
  }

  const classes = [
    styles.button,
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    fullWidth ? styles.fullWidth : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
