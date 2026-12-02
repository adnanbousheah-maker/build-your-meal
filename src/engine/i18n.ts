/**
 * Locale helpers shared by the app and the engine. Money stays an integer in
 * minor units until here, the edge, where it is formatted.
 */
import type { I18nText, Locale } from "./types";

export function pick(text: I18nText | undefined | null, locale: Locale): string {
  if (!text) return "";
  return text[locale] || text[locale === "ar" ? "en" : "ar"] || "";
}

/** BCP-47 tag per UI locale. Arabic uses Arabic-Indic digits (١٢٣). */
export function intlLocale(locale: Locale): string {
  return locale === "ar" ? "ar-JO-u-nu-arab" : "en-JO";
}

export function formatNumber(n: number, locale: Locale, opts: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat(intlLocale(locale), opts).format(n);
}

export function formatPercent(ratio: number, locale: Locale): string {
  return formatNumber(ratio, locale, { style: "percent", maximumFractionDigits: 0 });
}

export interface CurrencyInfo {
  code: string;
  minor: number;
  symbol: I18nText;
}

/** Currencies offered in the brand editor (Jordan first, then the region). */
export const CURRENCIES: CurrencyInfo[] = [
  { code: "JOD", minor: 3, symbol: { ar: "د.أ", en: "JOD" } },
  { code: "SAR", minor: 2, symbol: { ar: "ر.س", en: "SAR" } },
  { code: "AED", minor: 2, symbol: { ar: "د.إ", en: "AED" } },
  { code: "KWD", minor: 3, symbol: { ar: "د.ك", en: "KWD" } },
  { code: "QAR", minor: 2, symbol: { ar: "ر.ق", en: "QAR" } },
  { code: "BHD", minor: 3, symbol: { ar: "د.ب", en: "BHD" } },
  { code: "OMR", minor: 3, symbol: { ar: "ر.ع", en: "OMR" } },
  { code: "EGP", minor: 2, symbol: { ar: "ج.م", en: "EGP" } },
  { code: "IQD", minor: 0, symbol: { ar: "د.ع", en: "IQD" } },
  { code: "USD", minor: 2, symbol: { ar: "$", en: "$" } },
];

export function currencyInfo(code: string): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? { code, minor: 2, symbol: { ar: code, en: code } };
}

/**
 * Format integer minor units: 3800 JOD → "٣٫٨٠٠ د.أ" (ar) / "3.800 JOD" (en).
 */
export function money(
  minor: number,
  currency: string,
  minorUnits: number,
  locale: Locale,
  opts: { symbol?: boolean; sign?: boolean } = {},
): string {
  const { symbol = true, sign = false } = opts;
  const value = minor / 10 ** minorUnits;
  // Intl places the sign with the right bidi marks for Arabic.
  const num = formatNumber(value, locale, {
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
    signDisplay: sign ? "exceptZero" : "auto",
  });
  if (!symbol) return num;
  const sym = currencyInfo(currency).symbol[locale];
  return locale === "ar" ? `${num} ${sym}` : `${sym} ${num}`;
}
