/**
 * Tiny typed i18n. UI strings live in /messages/{ar,en}.json (never in code);
 * data strings ({ar, en} objects) go through `pick`. The locale is a device
 * preference in the store, so it works the same in a static export and in a
 * wrapped mobile app (no locale in the URL, no server).
 */
"use client";

import { useCallback } from "react";
import ar from "../../messages/ar.json";
import enJson from "../../messages/en.json";
import { formatNumber, money as fmtMoney, pick as pickText } from "@/engine/i18n";
import type { I18nText, Locale } from "@/engine/types";
import { useDemo } from "@/store/demo";

export type Messages = typeof ar;
const en: Messages = enJson;
const MESSAGES: Record<Locale, Messages> = { ar, en };

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
export type MessageKey = Leaves<Messages>;
export type Vars = Record<string, string | number>;

export function translate(locale: Locale, key: MessageKey, vars?: Vars): string {
  let node: unknown = MESSAGES[locale];
  for (const part of key.split(".")) node = (node as Record<string, unknown>)?.[part];
  let out = typeof node === "string" ? node : key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      const val = typeof v === "number" ? formatNumber(v, locale) : v;
      out = out.replaceAll(`{${k}}`, val);
    }
  }
  return out;
}

export const dirOf = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");

/** UI translation + data picking + number/money formatting for the current locale. */
export function useT() {
  const locale = useDemo((s) => s.prefs.locale);
  const currency = useDemo((s) => s.data.restaurant.currency);
  const minor = useDemo((s) => s.data.restaurant.currency_minor_units);

  const t = useCallback((key: MessageKey, vars?: Vars) => translate(locale, key, vars), [locale]);
  const pick = useCallback((text: I18nText | undefined | null) => pickText(text, locale), [locale]);
  const num = useCallback(
    (n: number, opts?: Intl.NumberFormatOptions) => formatNumber(n, locale, opts),
    [locale],
  );
  const money = useCallback(
    (minorAmount: number, opts?: { symbol?: boolean; sign?: boolean }) =>
      fmtMoney(minorAmount, currency, minor, locale, opts),
    [currency, minor, locale],
  );

  return { t, pick, num, money, locale, dir: dirOf(locale) } as const;
}
