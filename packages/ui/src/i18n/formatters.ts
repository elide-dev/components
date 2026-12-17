/** One lazy instance per preset for the most recently used locale. Keep SSR memory bounded. */
function byLocale<T, Options>(Formatter: new (locale: string, options?: Options) => T, options?: Options) {
  let cached: { locale: string; value: T } | undefined;
  return (locale: string) => {
    if (cached?.locale !== locale) cached = { locale, value: new Formatter(locale, options) };
    return cached.value;
  };
}

export const benchmarkFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { maximumSignificantDigits: 15 });
export const changeFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { style: "percent", maximumSignificantDigits: 3 });
export const compactFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { notation: "compact", maximumSignificantDigits: 4 });
export const countFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat);
export const dayFormat = /* @__PURE__ */ byLocale(Intl.DateTimeFormat, { month: "short", day: "numeric", timeZone: "UTC" });
/** A duration in milliseconds, such as "14 ms" or "0.9 ms". */
export const durationMsFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { style: "unit", unit: "millisecond", maximumFractionDigits: 1 });
export const millisecondFormat = /* @__PURE__ */ byLocale(Intl.DateTimeFormat, {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit",
  timeZone: "UTC", timeZoneName: "short",
  fractionalSecondDigits: 3,
});
export const numericCollator = /* @__PURE__ */ byLocale(Intl.Collator, { numeric: true });
export const percentFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { style: "percent", maximumFractionDigits: 2 });
export const preciseFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { maximumSignificantDigits: 21 });
export const rateFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { style: "percent", minimumFractionDigits: 2 });
export const shareFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { style: "percent", maximumFractionDigits: 1 });
export const signedFormat = /* @__PURE__ */ byLocale(Intl.NumberFormat, { signDisplay: "exceptZero", maximumFractionDigits: 3 });
export const timestampFormat = /* @__PURE__ */ byLocale(Intl.DateTimeFormat, {
  year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  second: "2-digit", timeZone: "UTC", timeZoneName: "short",
});
