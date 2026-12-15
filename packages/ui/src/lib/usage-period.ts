const dayMs = 86_400_000;

export function calendarDay(id: string) {
  const time = Date.parse(id);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === id ? time : NaN;
}

/** Reject malformed or overlapping bounds before allocating daily slots for a billing year. */
export function invalidPeriod(periods: readonly { first: string; last: string; asOf: number }[]) {
  return periods.findIndex(({ first, last, asOf }, i) => {
    const length = (calendarDay(last) - calendarDay(first)) / dayMs + 1;
    return !Number.isInteger(length) || length < 1 || length > 366 ||
      !Number.isFinite(new Date(asOf).getTime()) || (i > 0 && first <= periods[i - 1]!.last);
  });
}
