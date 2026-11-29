const LATN_LOCALE = "ar-EG-u-nu-latn";

export interface FormatNumberOptions {
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits?: number;
  readonly useGrouping?: boolean;
}

/**
 * Formats any numeric readout using Western digits (`ar-EG-u-nu-latn`) so Arabic RTL
 * and English LTR interfaces stay strictly tabular without Arabic-Indic digit drift.
 */
export function formatNumber(value: number, opts: FormatNumberOptions = {}): string {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const formatter = new Intl.NumberFormat(LATN_LOCALE, {
    minimumFractionDigits: opts.minimumFractionDigits,
    maximumFractionDigits: opts.maximumFractionDigits ?? 1,
    useGrouping: opts.useGrouping ?? false,
  });
  return formatter.format(value);
}

/**
 * Formats countdown seconds as `MM:SS` in Western tabular digits.
 */
export function formatTimer(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Normalizes Arabic text for offline Codex search by collapsing hamza, ya,
 * ta marbuta, tatweel, and Arabic diacritics (tashkeel).
 */
export function normalizeArabicSearch(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim()
    .toLowerCase();
}
