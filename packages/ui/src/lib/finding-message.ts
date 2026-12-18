const QUOTED = /(["'`‘“]).*?["'`’”]|\b\d+(?:\.\d+)?\b/g;

/** A message with its quoted names and numbers replaced by `mark`, so repeats of one diagnostic compare equal. */
export function messageShape(message: string, mark = "#"): string {
  return message.replaceAll(QUOTED, mark);
}

/** The names and numbers a message quotes: what tells repeats of one diagnostic apart. */
export function messageValues(message: string): string[] {
  return [...message.matchAll(QUOTED)].map(match => match[0]);
}

/**
 * The message of a row that stands for one diagnostic in several places, for a host's card: the lead's, with an
 * ellipsis where the findings it is rolled up with quote other values.
 */
export function rolledMessage<Finding extends { tool: string; rule: string; severity: string; message: string }>(
  lead: Finding, all: readonly Finding[],
): string {
  const shape = messageShape(lead.message);
  const differs = all.some(row => row.tool === lead.tool && row.rule === lead.rule && row.severity === lead.severity
    && row.message !== lead.message && messageShape(row.message) === shape);
  return differs ? messageShape(lead.message, "…") : lead.message;
}
