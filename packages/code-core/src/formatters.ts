/** One lazy instance per preset for the most recently used locale. Keep SSR memory bounded. */
export function byLocale<T, Options>(Formatter: new (locale: string, options?: Options) => T, options?: Options) {
  let cached: { locale: string; value: T } | undefined;
  return (locale: string) => {
    if (cached?.locale !== locale) cached = { locale, value: new Formatter(locale, options) };
    return cached.value;
  };
}

export const preciseFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { maximumSignificantDigits: 21 });
const summaryFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { notation: "compact" });

/** Leave figures intact until the locale actually supplies a magnitude (e.g. 万 starts at 10,000). */
export function summarizeNumber(value: number, locale: string): string | undefined {
  if (!Number.isFinite(value) || Math.abs(value) < 1000) return undefined;
  const parts = summaryFormat(locale).formatToParts(value);
  if (!parts.some(part => part.type === "compact")) return undefined;
  return parts.map(part => part.type === "compact" && part.value === "K" && /^en(-|$)/i.test(locale)
    ? "k" : part.value).join("");
}

/** Rounding a near miss to “24k / 24k” would imply the target was met. */
export function summarizePair(a: number, b: number, locale: string): boolean {
  const first = summarizeNumber(a, locale), second = summarizeNumber(b, locale);
  return !!(first || second) && (a === b || first !== second);
}
