import type { ReactNode } from "react";
import styles from "./Card.module.css";

export type CardSurface = "default" | "elevated" | "inset" | "reward" | "warning";

export interface CardProps {
  readonly as?: "section" | "article" | "div";
  readonly surface?: CardSurface;
  readonly padding?: "sm" | "md" | "lg";
  readonly title?: string;
  readonly subtitle?: string;
  readonly headerAction?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  readonly "data-testid"?: string;
}

const SURFACE_CLASS: Record<CardSurface, string | undefined> = {
  default: styles.surfaceDefault,
  elevated: styles.surfaceElevated,
  inset: styles.surfaceInset,
  reward: styles.surfaceReward,
  warning: styles.surfaceWarning,
};

const PADDING_CLASS: Record<"sm" | "md" | "lg", string | undefined> = {
  sm: styles.paddingSm,
  md: styles.paddingMd,
  lg: styles.paddingLg,
};

/**
 * Tactile workbench container surface shared across meal cards, waves, and drawers.
 */
export function Card({
  as = "section",
  surface = "default",
  padding = "md",
  title,
  subtitle,
  headerAction,
  children,
  className,
  "data-testid": testId,
}: CardProps) {
  const Tag = as;
  const classes = [styles.card, SURFACE_CLASS[surface], PADDING_CLASS[padding], className ?? ""]
    .filter(Boolean)
    .join(" ");

  const hasHeader = Boolean(title || subtitle || headerAction);

  return (
    <Tag className={classes} data-testid={testId}>
      {hasHeader ? (
        <header className={styles.header}>
          <div className={styles.titles}>
            {title ? (
              <h2 className={styles.title} dir="auto">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className={styles.subtitle} dir="auto">
                {subtitle}
              </p>
            ) : null}
          </div>
          {headerAction ? <div className={styles.headerAction}>{headerAction}</div> : null}
        </header>
      ) : null}
      <div className={styles.body}>{children}</div>
    </Tag>
  );
}
