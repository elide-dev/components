import { useMemo } from "react";
import { useLocale } from "../i18n/locale-context";

/**
 * The one way durations and sizes read across the catalog: milliseconds below a second, seconds above it with
 * fewer decimals as they grow, and sizes in decimal units. Draw the text with `Measure`, which sets the unit quieter.
 */
export function durationFormat(locale: string) {
  const unit = (unit: string, digits: number, min = 0) =>
    spaced(new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "narrow", minimumFractionDigits: min, maximumFractionDigits: digits }));
  const ms = unit("millisecond", 1), msWhole = unit("millisecond", 0);
  const s2 = unit("second", 2, 2), s1 = unit("second", 1, 1), s0 = unit("second", 0);
  const tenths = unit("second", 1, 1);
  return {
    /** A measured duration: `8.5 ms`, `410 ms`, `9.44 s`, `47.9 s`, `212 s`. */
    exact: (value: number) => value < 10 ? ms.format(value) : value < 1000 ? msWhole.format(value)
      : value < 10_000 ? s2.format(value / 1000) : value < 100_000 ? s1.format(value / 1000) : s0.format(value / 1000),
    /** A ticking clock: whole seconds. */
    clock: (value: number) => s0.format(Math.floor(value / 1000)),
    /** A replay position. */
    position: (value: number) => tenths.format(value / 1000),
  };
}

/** The narrow unit (`s`, `ms`), always one space from its figure, on whichever side the locale puts it. */
function spaced(format: Intl.NumberFormat) {
  return {
    format(value: number) {
      const parts = format.formatToParts(value);
      const at = parts.findIndex(part => part.type === "unit");
      if (at < 0) return format.format(value);
      const figure = parts.filter(part => part.type !== "unit" && !(part.type === "literal" && !part.value.trim()))
        .map(part => part.value).join("");
      return at === 0 ? `${parts[at]!.value} ${figure}` : `${figure} ${parts[at]!.value}`;
    },
  };
}

export function useDurationFormat() {
  const { locale } = useLocale();
  return useMemo(() => durationFormat(locale), [locale]);
}

export type DurationFormat = ReturnType<typeof durationFormat>;

/** A byte count in decimal units: `412 B`, `402.1 kB`, `74.1 MB`. */
export function byteFormat(locale: string) {
  const units = byteUnits(locale);
  return (value: number) => {
    const step = Math.min(units.length - 1, Math.max(0, Math.floor(Math.log10(Math.max(1, value)) / 3)));
    return units[step]!.format(value / 1000 ** step);
  };
}

const byteFormats = new Map<string, ReturnType<typeof spaced>[]>();

/** Byte to terabyte formats for a locale, built once. */
function byteUnits(locale: string) {
  let units = byteFormats.get(locale);
  if (units) return units;
  const unit = (unit: string, digits: number) =>
    spaced(new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: digits }));
  units = [unit("byte", 0), unit("kilobyte", 1), unit("megabyte", 1), unit("gigabyte", 1), unit("terabyte", 1)];
  byteFormats.set(locale, units);
  return units;
}
