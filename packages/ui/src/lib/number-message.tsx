import { SummaryNumber } from "../components/summary-number";
import { formatMessage } from "../i18n/format";
import { countFormat } from "../i18n/formatters";
import { summarizeNumber, summarizePair } from "./summary-number";

/** Keep the count where the translator put it, including in right-to-left text. */
export function numberMessage(template: string, values: Record<string, number>, locale: string, embedded = false) {
  const [a, b] = Object.values(values);
  const compact = a !== undefined && (b === undefined ? summarizeNumber(a, locale) : summarizePair(a, b, locale));
  if (!compact) {
    const number = countFormat(locale);
    return formatMessage(template, Object.fromEntries(Object.entries(values).map(([key, n]) => [key, number.format(n)])));
  }
  // Use the placeholder's position for repeated occurrences in a custom translation.
  const parts = [];
  let start = 0;
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    const key = match[1]!;
    if (!Object.hasOwn(values, key)) continue;
    parts.push(template.slice(start, match.index), <SummaryNumber key={match.index} value={values[key]!} embedded={embedded} />);
    start = match.index + match[0].length;
  }
  return <>{parts}{template.slice(start)}</>;
}
