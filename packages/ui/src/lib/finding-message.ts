const QUOTED = /(["'`‘“]).*?["'`’”]|\b\d+(?:\.\d+)?\b/g;

/** A message with its quoted names and numbers replaced by `mark`, so repeats of one diagnostic compare equal. */
export function messageShape(message: string, mark = "#"): string {
  return message.replaceAll(QUOTED, mark);
}

/** The names and numbers a message quotes: what tells repeats of one diagnostic apart. */
export function messageValues(message: string): string[] {
  return [...message.matchAll(QUOTED)].map(match => match[0]);
}
