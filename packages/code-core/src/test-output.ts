// What a test printed: its standard streams and structured log records, in the order it emitted them.

export type TestOutputStream = "stdout" | "stderr" | "log";

/** One write by a test, or one log record. A run's output is these, in emission order. */
export interface TestOutputChunk {
  stream: TestOutputStream;
  /** As written, ANSI escapes included; a log record's message. */
  text: string;
  /** When it was written, in milliseconds from the test's start. */
  atMs?: number | undefined;
  /** A log record's level, such as `INFO` or `warning`, as its logger names it. */
  level?: string | undefined;
  /** A log record's logger, such as `acme.billing`. */
  logger?: string | undefined;
  /** The trace span it was written under, for tying a line to a span. */
  spanId?: string | undefined;
  /** Marks where lines were left out of an embedded copy: this many, kept in the complete log. Its text is empty. */
  omitted?: number | undefined;
}

/** One line of output, attributed to its stream, numbered across the whole output. */
export interface TestOutputLine {
  /** One-based, counting omitted lines, so a number matches the complete log. */
  number: number;
  stream: TestOutputStream;
  text: string;
  atMs?: number | undefined;
  level?: string | undefined;
  logger?: string | undefined;
  /** A marker for this many omitted lines, standing in their place. */
  omitted?: number | undefined;
}

/**
 * The output as lines. A chunk's trailing newline ends its last line; a chunk that does not end in one is still a
 * line of its own, since a test's writes to two streams interleave by write, not by character. A log record is one
 * line whatever it holds.
 */
export function outputLines(chunks: readonly TestOutputChunk[]): TestOutputLine[] {
  const lines: TestOutputLine[] = [];
  let number = 1;
  for (const chunk of chunks) {
    if (chunk.omitted) {
      lines.push({ number, stream: chunk.stream, text: "", omitted: chunk.omitted });
      number += chunk.omitted;
      continue;
    }
    const meta = {
      ...(chunk.atMs !== undefined ? { atMs: chunk.atMs } : {}),
      ...(chunk.level !== undefined ? { level: chunk.level } : {}),
      ...(chunk.logger !== undefined ? { logger: chunk.logger } : {}),
    };
    const parts = chunk.stream === "log" ? [chunk.text.replace(/\r?\n$/, "")] : chunk.text.replace(/\r?\n$/, "").split(/\r?\n/);
    for (const text of parts) lines.push({ number: number++, stream: chunk.stream, text, ...meta });
  }
  return lines;
}

/** The streams an output holds, in a fixed order. */
export function outputStreams(chunks: readonly TestOutputChunk[]): TestOutputStream[] {
  const present = new Set(chunks.filter(chunk => !chunk.omitted).map(chunk => chunk.stream));
  return (["stdout", "stderr", "log"] as const).filter(stream => present.has(stream));
}

/** The last `count` lines, for a glance at a row; an omission marker among them is kept. */
export function outputTail(chunks: readonly TestOutputChunk[], count: number): TestOutputLine[] {
  const lines = outputLines(chunks);
  return lines.slice(Math.max(0, lines.length - count));
}

/** Plain text of lines, escapes removed by `strip`, for copying: stderr and log lines as they were written. */
export function outputText(lines: readonly TestOutputLine[], strip: (text: string) => string): string {
  return lines.map(line => line.omitted ? `… ${line.omitted} lines omitted` : line.stream === "log" && line.level
    ? `${line.level}${line.logger ? ` ${line.logger}` : ""}: ${strip(line.text)}` : strip(line.text)).join("\n");
}
