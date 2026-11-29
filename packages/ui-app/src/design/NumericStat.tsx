import type { HTMLAttributes } from "react";
import { formatNumber, type FormatNumberOptions } from "./formatNumber.js";
import styles from "./NumericStat.module.css";

export type NumericStatKind = "stat" | "timer" | "price";

export interface NumericStatProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  readonly value: number | string;
  readonly unit?: string;
  readonly kind?: NumericStatKind;
  readonly formatOptions?: FormatNumberOptions;
  readonly prefix?: string;
}

const KIND_CLASS: Record<NumericStatKind, string> = {
  stat: `stat-num ${styles["stat-num"] ?? ""}`,
  timer: `timer-display ${styles["timer-display"] ?? ""}`,
  price: `price-egp ${styles["price-egp"] ?? ""}`,
};

/**
 * Bidirectional-isolated tabular numeric readout (`dir="ltr"`, `unicode-bidi: isolate`)
 * enforcing `Intl.NumberFormat('ar-EG-u-nu-latn')` across English and Arabic views.
 */
export function NumericStat({
  value,
  unit,
  kind = "stat",
  formatOptions,
  prefix = "",
  className,
  ...rest
}: NumericStatProps) {
  const formatted = typeof value === "number" ? formatNumber(value, formatOptions) : value;
  const classes = [KIND_CLASS[kind], className ?? ""].filter(Boolean).join(" ");

  return (
    <span dir="ltr" className={classes} {...rest}>
      {prefix}
      {formatted}
      {unit ? ` ${unit}` : ""}
    </span>
  );
}
