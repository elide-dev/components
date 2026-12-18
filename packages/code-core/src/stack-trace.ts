/**
 * Stack traces from JavaScript runtimes (V8, Bun, Node, SpiderMonkey and
 * JavaScriptCore), Python, Ruby, the JVM (Java and Kotlin) and Elide's
 * polyglot traces, parsed into exceptions and frames for highlighting. Every frame
 * names its language where it can be known, because one Elide trace can pass
 * through TypeScript, Python and Kotlin.
 *
 * Exceptions are returned outermost first, the way the JVM prints them:
 * `exceptions[0]` is what the test saw, and each later entry is what caused
 * the one before it. Frames keep the order the runtime printed them, which is
 * recorded in `order`, because readers of each language expect their own.
 */

export type TraceLanguage = "js" | "python" | "ruby" | "jvm" | "elide";

/** A frame's language, as Elide's engine names them. */
export type FrameLanguage = "js" | "ts" | "python" | "ruby" | "java" | "kotlin" | "wasm";

/** Short labels for frame badges, matching Elide's own `[js]` tags. */
export const frameLanguageLabels: Record<FrameLanguage, string> = {
  js: "js", ts: "ts", python: "py", ruby: "rb", java: "java", kotlin: "kt", wasm: "wasm",
};

/** Where a frame's code lives. Only "app" frames are shown by default. */
export type FrameOrigin = "app" | "library" | "runtime";

export interface StackFrame {
  /** Function or method name, without its owner. */
  fn?: string;
  /** Receiver, class or package-qualified type, such as `Pool` or `org.example.Registry`. */
  owner?: string;
  /** What joins owner and name when it is not a dot: Ruby's `#` for instance methods. */
  separator?: string;
  /** The block or clause a Ruby frame runs in, such as `block in` or `rescue in`. */
  scope?: string;
  file?: string;
  line?: number;
  column?: number;
  /** End of the column range Elide reports for a guest frame, such as `2:29-49`. */
  endColumn?: number;
  language?: FrameLanguage;
  /** One of Elide's own host frames rather than guest code. */
  host?: boolean;
  /** Called through `new`. */
  construct?: boolean;
  /** An `async` frame. */
  async?: boolean;
  /** The source line the runtime printed with the frame (Python). */
  source?: string;
  /** Columns of `source` the runtime marked with carets, half-open. */
  mark?: readonly [number, number];
  origin: FrameOrigin;
  raw: string;
  /** The lines of the original text this frame came from, half-open, so a copy can reproduce them exactly. */
  lines?: [number, number];
  /** Where the runtime said the frame was, when a source map moved it to the original source. */
  generated?: { file: string; line?: number; column?: number };
}

export interface TraceException {
  /** Exception type, such as `TypeError` or `java.lang.IllegalStateException`. */
  type?: string;
  message?: string;
  /**
   * How this exception relates to the ones before it. Absent on the first.
   * A "member" is one of the errors an `AggregateError` or Python
   * `ExceptionGroup` collects, listed after the group itself.
   */
  relation?: "cause" | "context" | "suppressed" | "member";
  frames: StackFrame[];
  /** Frames the runtime elided, such as the JVM's `... 12 more`. */
  omitted?: number;
  /** Lines of the original text for the header, message and chain separators. */
  lines?: number[];
  /** The line that elided frames, such as `... 12 more`. */
  omittedLine?: number;
}

export interface ParsedTrace {
  language: TraceLanguage | null;
  /** False when the text was not recognised; show `raw` as plain text. */
  parsed: boolean;
  /** Frame order as printed. */
  order: "newest-first" | "oldest-first";
  exceptions: TraceException[];
  raw: string;
}

export interface TraceOptions {
  /** Force a language instead of detecting it. */
  language?: TraceLanguage;
  /** Path prefixes or package prefixes that are always the user's code. */
  appPrefixes?: readonly string[];
}

/** Guesses the language of a trace, or null. */
export function detectTraceLanguage(text: string): TraceLanguage | null {
  if (/^\s*[╭│├]─/m.test(stripAnsi(text))) return "elide";
  if (/^Traceback \(most recent call last\):/m.test(text) || /^\s*File "[^"]+", line \d+/m.test(text) || groupStart.test(text)) return "python";
  if (rubyFrame.test(text.split("\n").find(line => line.trim()) ?? "") || /^\s+from \S+:\d+:in [`']/m.test(text)) return "ruby";
  if (/^\s*at [\w$.<>/]+\((?:[\w$-]+\.(?:java|kt|kts|scala|groovy):\d+|Native Method|Unknown Source)\)/m.test(text)) return "jvm";
  if (/^\s*at .+?:\d+:\d+\)?\s*$/m.test(text) || /^[^@\s]*@.+:\d+:\d+\s*$/m.test(text)) return "js";
  return null;
}

export function parseStackTrace(text: string, options: TraceOptions = {}): ParsedTrace {
  const raw = stripAnsi(text.replace(/\r\n?/g, "\n"));
  const language = options.language ?? detectTraceLanguage(raw);
  const empty: ParsedTrace = { language, parsed: false, order: "newest-first", exceptions: [], raw };
  if (!language) return empty;
  const parse = { python: parsePython, ruby: parseRuby, jvm: parseJvm, js: parseJs, elide: parseElide }[language];
  const exceptions = parse(raw);
  finish(exceptions, language, options.appPrefixes ?? []);
  const parsed = exceptions.some(exception => exception.frames.length > 0);
  return { ...empty, parsed, order: language === "python" ? "oldest-first" : "newest-first", exceptions };
}

/** The distinct languages of a trace's frames, in order of appearance. Badges are worth showing only when there are several. */
export function traceLanguages(trace: Pick<ParsedTrace, "exceptions">): FrameLanguage[] {
  const seen = new Set<FrameLanguage>();
  for (const exception of trace.exceptions) for (const frame of exception.frames) if (frame.language) seen.add(frame.language);
  return [...seen];
}

function finish(exceptions: TraceException[], language: TraceLanguage, prefixes: readonly string[]) {
  for (const exception of exceptions) {
    for (const frame of exception.frames) {
      const inferred = frame.language ?? languageOf(language, frame);
      if (inferred) frame.language = inferred;
      frame.origin = originOf(language, frame, prefixes);
    }
  }
}

function languageOf(language: TraceLanguage, frame: StackFrame): FrameLanguage | undefined {
  const file = frame.file ?? "";
  if (/\.[cm]?tsx?$/.test(file)) return "ts";
  if (/\.kts?$/.test(file)) return "kotlin";
  if (/\.java$/.test(file)) return "java";
  if (/\.py$/.test(file)) return "python";
  if (/\.rb$/.test(file)) return "ruby";
  if (/\.wasm$/.test(file)) return "wasm";
  if (language === "python") return "python";
  if (language === "ruby") return "ruby";
  if (language === "js") return "js";
  return undefined;
}

// ANSI colours and OSC 8 hyperlinks, which Elide's terminal renderer emits.
function stripAnsi(text: string) {
  return text.replace(/\x1b\]8;[^\x07\x1b]*(?:\x07|\x1b\\)/g, "").replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
}

/** Runs of consecutive frames sharing a visibility, for folding library and runtime frames. */
export function frameRuns(frames: readonly StackFrame[]) {
  const runs: { origin: FrameOrigin; frames: StackFrame[] }[] = [];
  for (const frame of frames) {
    const shown = frame.origin === "app" ? "app" : frame.origin;
    const last = runs.at(-1);
    if (last && (last.origin === "app") === (shown === "app")) {
      last.frames.push(frame);
      // A folded run mixing library and runtime frames is labelled as library.
      if (shown === "library") last.origin = "library";
    } else {
      runs.push({ origin: shown, frames: [frame] });
    }
  }
  return runs;
}

const own = (exception: TraceException, index: number) => { (exception.lines ??= []).push(index); };
const span = (frame: StackFrame, index: number) => { frame.lines = [frame.lines?.[0] ?? index, index + 1]; return frame; };

/**
 * The original text of the given lines, in the runtime's order. Blank lines
 * between two chosen lines are kept, so a copied traceback reads as printed.
 */
export function traceText(trace: Pick<ParsedTrace, "raw">, indices: Iterable<number>): string {
  const all = trace.raw.split("\n");
  const chosen = [...new Set(indices)].filter(index => index >= 0 && index < all.length).sort((a, b) => a - b);
  const out: string[] = [];
  for (const [n, index] of chosen.entries()) {
    const previous = chosen[n - 1];
    if (previous !== undefined) for (let gap = previous + 1; gap < index && !all[gap]!.trim(); gap++) out.push(all[gap]!);
    out.push(all[index]!);
  }
  return out.join("\n");
}

/** Every original line an exception and its frames came from. */
export function exceptionLines(exception: TraceException): number[] {
  const lines = [...exception.lines ?? []];
  for (const frame of exception.frames) if (frame.lines) for (let index = frame.lines[0]; index < frame.lines[1]; index++) lines.push(index);
  if (exception.omittedLine !== undefined) lines.push(exception.omittedLine);
  return lines;
}

function exceptionOf(type?: string, message?: string, relation?: TraceException["relation"]): TraceException {
  const exception: TraceException = { frames: [] };
  if (type) exception.type = type;
  if (message !== undefined) exception.message = message;
  if (relation) exception.relation = relation;
  return exception;
}

// JavaScript --------------------------------------------------------------

const v8Frame = /^\s*at (?:(.+?) \((.+)\)|(.+))\s*$/;
const geckoFrame = /^\s*([^@\s]*)@(.+)$/;
const jsHeader = /^\s*(?:Uncaught )?([A-Z][\w$.]*(?:Error|Exception|Failure)|[A-Z][\w$]*Error\b|Error)(?:: ?(.*))?$/;

function parseJs(text: string): TraceException[] {
  const exceptions: TraceException[] = [];
  let current: TraceException | null = null;
  let relation: TraceException["relation"];
  // Inside Node's `[errors]: [ ... ]` list of an AggregateError, every header opens a member.
  let members = false;
  // Lines printed before an exception's header (Bun's source excerpt) belong to it.
  let pending: number[] = [];
  const open = (type?: string, message?: string) => {
    const opened = exceptionOf(type, message, relation ?? (members ? "member" : undefined));
    current = opened;
    exceptions.push(opened);
    relation = undefined;
    for (const index of pending) own(opened, index);
    pending = [];
    return opened;
  };
  for (const [index, printed] of text.split("\n").entries()) {
    // Node's inspector wraps an error's own properties, such as its cause, in braces.
    const line = printed.replace(/ \{$/, "").replace(/,$/, "");
    if (!line.trim()) continue;
    if (/^\s*\[errors\]: \[\s*$/.test(line)) { members = true; const active = current as TraceException | null; if (active) own(active, index); continue; }
    if (members && /^\s*\]\s*$/.test(line)) { members = false; const active = current as TraceException | null; if (active) own(active, index); continue; }
    // Bun and Deno print a source excerpt with line numbers and a caret line.
    if (/^\s*\d+\s*\|/.test(line) || /^\s*\^+\s*$/.test(line)) { pending.push(index); continue; }
    if (/^\s*\}\s*$/.test(line)) { const active = current as TraceException | null; if (active) own(active, index); continue; }
    const cause = /^\s*(?:Caused by:|\[cause\]:)\s*(.*)$/.exec(line);
    if (cause) {
      relation = "cause";
      const header = jsHeader.exec(cause[1] ?? "");
      if (header) open(header[1], header[2]);
      else pending.push(index);
      const active = current as TraceException | null;
      if (header && active) own(active, index);
      continue;
    }
    const v8 = v8Frame.exec(line);
    if (v8) {
      (current ?? open()).frames.push(span(jsFrame(v8[1], v8[2] ?? v8[3] ?? "", line), index));
      continue;
    }
    const gecko = geckoFrame.exec(line);
    if (gecko && /:\d+:\d+$/.test(gecko[2] ?? "")) {
      (current ?? open()).frames.push(span(jsFrame(gecko[1] || undefined, gecko[2] ?? "", line), index));
      continue;
    }
    const header = jsHeader.exec(line);
    const active = current as TraceException | null;
    if (header && (!active || active.frames.length || relation || members)) {
      own(open(header[1], header[2]), index);
    } else if (active && !active.frames.length) {
      active.message = active.message ? `${active.message}\n${line.trim()}` : line.trim();
      own(active, index);
    } else if (!active) {
      own(open(undefined, line.trim()), index);
    } else {
      own(active, index);
    }
  }
  return exceptions;
}

function jsFrame(callee: string | undefined, location: string, raw: string): StackFrame {
  const frame: StackFrame = { origin: "app", raw };
  let name = callee?.trim();
  if (name?.startsWith("async ")) { frame.async = true; name = name.slice(6); }
  if (name?.startsWith("new ")) { frame.construct = true; name = name.slice(4); }
  name = name?.replace(/ \[as [^\]]+\]$/, "");
  if (name) {
    const dot = name.lastIndexOf(".");
    if (dot > 0 && !frame.construct) { frame.owner = name.slice(0, dot); frame.fn = name.slice(dot + 1); }
    else frame.fn = name;
  }
  let place = location.trim();
  if (place.startsWith("async ")) { frame.async = true; place = place.slice(6); }
  const at = /^(.*?)(?::(\d+))?(?::(\d+))?$/.exec(place);
  let file = at?.[1] || place;
  if (file === "native" || file === "<anonymous>") return frame;
  file = file.replace(/^file:\/\//, "");
  frame.file = file;
  if (at?.[2]) frame.line = Number(at[2]);
  if (at?.[3]) frame.column = Number(at[3]);
  return frame;
}

// Python ------------------------------------------------------------------

const pyFrame = /^\s*File "([^"]+)", line (\d+)(?:, in (.+))?$/;
const pyChain: Record<string, "cause" | "context"> = {
  "The above exception was the direct cause of the following exception:": "cause",
  "During handling of the above exception, another exception occurred:": "context",
};

type Entry = readonly [index: number, line: string];
const groupStart = /^(\s*)[+|] Exception Group Traceback \(most recent call last\):\s*$/m;

function parsePython(text: string): TraceException[] {
  return pythonEntries(text.split("\n").map((line, index) => [index, line] as const));
}

function pythonEntries(entries: readonly Entry[]): TraceException[] {
  // Python prints the root cause first. Each later block names how the one
  // before it relates, so the chain is reversed into outermost-first order.
  // An exception group's members follow the group itself.
  const printed: { exception: TraceException; next?: "cause" | "context"; members?: TraceException[] }[] = [];
  let current: TraceException | null = null;
  let inTraceback = false;
  for (let k = 0; k < entries.length; k++) {
    const [index, line] = entries[k]!;
    const group = groupStart.exec(line);
    if (group && group.index === 0) {
      const read = readGroup(entries, k, group[1]?.length ?? 0);
      const [first, ...rest] = read.exceptions;
      if (first) { printed.push({ exception: first, members: rest }); current = first; }
      inTraceback = false;
      k = read.next - 1;
      continue;
    }
    const chain = pyChain[line.trim()];
    if (chain) {
      const last = printed.at(-1);
      if (last) { last.next = chain; own(last.exception, index); }
      current = null;
      inTraceback = false;
      continue;
    }
    if (/^Traceback \(most recent call last\):/.test(line)) {
      current = { frames: [], lines: [index] };
      printed.push({ exception: current });
      inTraceback = true;
      continue;
    }
    if (!line.trim()) continue;
    const match = pyFrame.exec(line);
    if (match) {
      if (!current) { current = { frames: [] }; printed.push({ exception: current }); inTraceback = true; }
      const fn = match[3]?.trim();
      current.frames.push({ file: match[1] ?? "", line: Number(match[2]), ...(fn ? { fn } : {}), origin: "app", raw: line, lines: [index, index + 1] });
      continue;
    }
    const frame = current?.frames.at(-1);
    if (inTraceback && frame && /^\s{4,}/.test(line)) {
      span(frame, index);
      const caret = /^(\s*)([~^]+)\s*$/.exec(line);
      const indent = frameIndent.get(frame);
      if (caret && frame.source !== undefined && indent !== undefined) {
        const start = Math.max(0, (caret[1]?.length ?? 0) - indent);
        frame.mark = [start, Math.min(frame.source.length, start + (caret[2]?.length ?? 0))];
      } else if (frame.source === undefined) {
        frame.source = line.trim();
        frameIndent.set(frame, line.length - line.trimStart().length);
      }
      continue;
    }
    if (current && inTraceback && /^\S/.test(line)) {
      own(current, index);
      const header = /^([A-Za-z_][\w.]*)(?:: ?(.*))?$/.exec(line);
      if (header?.[1]) { current.type = header[1]; if (header[2] !== undefined) current.message = header[2]; }
      else current.message = line;
      inTraceback = false;
      continue;
    }
    if (current && !inTraceback) { current.message = current.message ? `${current.message}\n${line}` : line; own(current, index); }
  }
  const exceptions: TraceException[] = [];
  for (let index = printed.length - 1; index >= 0; index--) {
    const entry = printed[index]!;
    exceptions.push(entry.exception, ...entry.members ?? []);
    const earlier = printed[index - 1];
    if (earlier?.next) earlier.exception.relation = earlier.next;
  }
  return exceptions;
}

/**
 * Reads one exception group drawn at `indent`:
 *
 *     + Exception Group Traceback (most recent call last):
 *     |   File "t.py", line 9, in <module>
 *     | ExceptionGroup: many (2 sub-exceptions)
 *     +-+---------------- 1 ----------------
 *       | ValueError: 1
 *       +---------------- 2 ----------------
 *       | TypeError: 2
 *       +------------------------------------
 *
 * Members are drawn two columns deeper and may be groups themselves.
 */
function readGroup(entries: readonly Entry[], start: number, indent: number): { exceptions: TraceException[]; next: number } {
  const pad = (line: string, column: number, mark: string) => line.length > column && !line.slice(0, column).trim() && line[column] === mark;
  const head: Entry[] = [[entries[start]![0], "Traceback (most recent call last):"]];
  let k = start + 1;
  for (; k < entries.length && pad(entries[k]![1], indent, "|"); k++) head.push([entries[k]![0], entries[k]![1].slice(indent + 2)]);
  const [group = exceptionOf(), ...causes] = pythonEntries(head);
  const members: TraceException[] = [];
  let member: Entry[] | null = null;
  const flush = () => {
    if (!member?.length) { member = null; return; }
    const nested = groupStart.exec(member[0]![1]);
    let list: TraceException[];
    if (nested && nested.index === 0 && (nested[1]?.length ?? 0) === indent + 2) list = readGroup(member, 0, indent + 2).exceptions;
    else {
      const body = member.map(([index, line]) => [index, line.slice(indent + 4)] as const);
      // A member without a traceback is just its header line.
      if (!/^Traceback /.test(body[0]![1])) body.unshift([body[0]![0], "Traceback (most recent call last):"]);
      list = pythonEntries(body);
    }
    if (list[0]) { list[0].relation = "member"; members.push(...list); }
    else for (const [index] of member) own(group, index);
    member = null;
  };
  for (; k < entries.length; k++) {
    const [index, line] = entries[k]!;
    const lead = line.length - line.trimStart().length;
    const text = line.trimStart();
    const separator = text.startsWith("+-") && ((lead === indent && text.startsWith("+-+")) || (lead === indent + 2 && !text.startsWith("+-+")));
    if (separator) {
      flush();
      own(group, index);
      if (/\d|\.\.\./.test(text)) { member = []; continue; }
      k++;
      break;
    }
    if (member && (!line.trim() || lead >= indent + 2)) { if (line.trim()) (member as Entry[]).push([index, line]); continue; }
    break;
  }
  flush();
  return { exceptions: [group, ...members, ...causes], next: k };
}

const frameIndent = new WeakMap<StackFrame, number>();

// Ruby --------------------------------------------------------------------

// `app/user.rb:12:in 'User#name': undefined method 'first' for nil (NoMethodError)`,
// then `\tfrom app/user.rb:30:in 'block in display'`. Ruby before 3.4 quotes with a backtick.
const rubyFrame = /^\s*(?:from |# )?(\S.*?):(\d+):in [`'](.+?)'(?:: (.*))?$/;

function parseRuby(text: string): TraceException[] {
  // Ruby prints the exception with its newest frame on one line, then a block
  // for each cause in turn, each starting the same way.
  const exceptions: TraceException[] = [];
  let current: TraceException | null = null;
  for (const [index, line] of text.split("\n").entries()) {
    if (!line.trim()) continue;
    const match = rubyFrame.exec(line);
    const continued = /^\s*(?:from |# )/.test(line);
    if (match && (continued || current === null || match[4] !== undefined)) {
      if (!continued || !current) {
        const message = match[4] ?? "";
        const typed = /^([\s\S]*?) \(([A-Z][\w:]*)\)$/.exec(message);
        current = exceptionOf(typed ? typed[2] : undefined, typed ? typed[1] : message || undefined, exceptions.length ? "cause" : undefined);
        exceptions.push(current);
        own(current, index);
      }
      current.frames.push(rubyFrameOf(match[1] ?? "", Number(match[2]), match[3] ?? "", line, index));
      continue;
    }
    if (current) {
      // A multi-line message continues after the first frame line, and the type closes it.
      const typed = /^(.*) \(([A-Z][\w:]*)\)$/.exec(line);
      if (typed?.[2] && !current.type) { current.type = typed[2]; current.message = `${current.message ?? ""}\n${typed[1]}`; }
      else current.message = current.message ? `${current.message}\n${line}` : line;
      own(current, index);
    } else {
      current = exceptionOf(undefined, line.trim());
      exceptions.push(current);
      own(current, index);
    }
  }
  return exceptions;
}

function rubyFrameOf(file: string, line: number, label: string, raw: string, index: number): StackFrame {
  const frame: StackFrame = { file, line, origin: "app", raw, lines: [index, index + 1] };
  const scoped = /^((?:(?:block(?: \(\d+ levels\))?|rescue|ensure) in )+)(.*)$/.exec(label);
  if (scoped) frame.scope = scoped[1]!.trim();
  const name = scoped ? scoped[2]! : label;
  const cut = Math.max(name.lastIndexOf("#"), name.lastIndexOf("."));
  if (cut > 0 && !name.startsWith("<")) {
    frame.owner = name.slice(0, cut);
    frame.fn = name.slice(cut + 1);
    if (name[cut] === "#") frame.separator = "#";
  } else frame.fn = name;
  return frame;
}

// JVM ---------------------------------------------------------------------

// Kotlin's backquoted names may hold spaces; a JVM method name holds none of . ; [ ] / ( ).
const jvmFrame = /^\s*at (?:([\w.$-]+(?:@[\w.-]+)?)\/{1,2})?([\w$.<>]+)\.([\w$<>-][^.;[\]/()]*)\((.*)\)\s*$/;
const jvmHeader = /^(?:Exception in thread "[^"]*" )?([a-zA-Z_$][\w$]*(?:\.[\w$]+)+)(?:: ?(.*))?$/;

function parseJvm(text: string): TraceException[] {
  const exceptions: TraceException[] = [];
  let current: TraceException | null = null;
  for (const [index, line] of text.split("\n").entries()) {
    if (!line.trim()) continue;
    const frame = jvmFrame.exec(line);
    if (frame && current) {
      const [, , owner, fn, place = ""] = frame;
      const parsed: StackFrame = { owner: owner ?? "", fn: fn ?? "", origin: "app", raw: line, lines: [index, index + 1] };
      const location = /^(.+?):(\d+)$/.exec(place);
      if (location) { parsed.file = location[1] ?? place; parsed.line = Number(location[2]); }
      else if (place && place !== "Native Method" && place !== "Unknown Source") parsed.file = place;
      current.frames.push(parsed);
      continue;
    }
    const more = /^\s*\.\.\. (\d+) (?:more|common frames omitted)\s*$/.exec(line);
    if (more && current) { current.omitted = (current.omitted ?? 0) + Number(more[1]); current.omittedLine = index; continue; }
    const chained = /^\s*(Caused by|Suppressed): (.*)$/.exec(line);
    const header = jvmHeader.exec(chained ? chained[2] ?? "" : line.trim());
    if (header && (chained || !current || current.frames.length)) {
      const opened = exceptionOf(header[1], header[2], chained ? (chained[1] === "Caused by" ? "cause" : "suppressed") : undefined);
      current = opened;
      exceptions.push(opened);
      own(opened, index);
      continue;
    }
    if (current && !current.frames.length) { current.message = current.message ? `${current.message}\n${line}` : line; own(current, index); }
    else if (!current) { current = { message: line.trim(), frames: [], lines: [index] }; exceptions.push(current); }
    else own(current, index);
  }
  return exceptions;
}

// Elide ------------------------------------------------------------------

// `╭─ [js] goodbye   tools/smoketests/err.js:2:29-49` for a guest frame, and
// `│─ dev.elide.Foo.bar   Foo.kt:25` for a host frame.
const elideFrame = /^\s*[╭│├]─+\s*(?:\[(\w+)\]\s+)?(.*?)\s{2,}(\S.*?)\s*$/;
const elideTags: Record<string, FrameLanguage> = {
  js: "js", javascript: "js", ts: "ts", typescript: "ts", py: "python", python: "python",
  rb: "ruby", ruby: "ruby", java: "java", kt: "kotlin", kotlin: "kotlin", wasm: "wasm",
};

function parseElide(text: string): TraceException[] {
  const exceptions: TraceException[] = [];
  let current: TraceException | null = null;
  for (const [index, line] of text.split("\n").entries()) {
    if (!line.trim()) continue;
    const frame = elideFrame.exec(line);
    if (frame) {
      current ??= (exceptions.push(exceptionOf()), exceptions.at(-1)!);
      current.frames.push(span(elideFrameOf(frame[1], frame[2] ?? "", frame[3] ?? "", line), index));
      continue;
    }
    const cause = /^\s*Caused by:\s*(.*)$/.exec(line);
    const header = /^\s*([\w$.]*(?:Error|Exception|Failure))(?::\s?(.*))?$/.exec(cause ? cause[1] ?? "" : line);
    if (cause || !current || current.frames.length) {
      current = exceptionOf(header?.[1], header ? header[2] : (cause?.[1] ?? line).trim(), cause ? "cause" : undefined);
      exceptions.push(current);
    } else {
      current.message = current.message ? `${current.message}\n${line.trim()}` : line.trim();
    }
    own(current, index);
  }
  return exceptions;
}

function elideFrameOf(tag: string | undefined, callee: string, location: string, raw: string): StackFrame {
  const frame: StackFrame = { origin: "app", raw };
  const language = tag ? elideTags[tag.toLowerCase()] : undefined;
  if (language) frame.language = language;
  else frame.host = true;
  const name = callee.trim();
  const dot = name.lastIndexOf(".");
  if (!language && dot > 0) { frame.owner = name.slice(0, dot); frame.fn = name.slice(dot + 1); }
  else if (name) frame.fn = name;
  const at = /^(.*?)(?::(\d+))?(?::(\d+)(?:-(\d+))?)?$/.exec(location);
  const file = at?.[1] ?? location;
  if (file && file !== "<unknown>") frame.file = file;
  if (at?.[2]) frame.line = Number(at[2]);
  if (at?.[3]) frame.column = Number(at[3]);
  if (at?.[4]) frame.endColumn = Number(at[4]);
  return frame;
}

/** Elide's wire form of an exception (`ExceptionSummary` in its protocol), with its whole cause chain. */
export interface ElideExceptionSummary {
  message: string;
  isSyntaxError?: boolean;
  isHostWrapped?: boolean;
  language?: string;
  sourceLocation?: { file: string; line: number; col?: number; endLine?: number; endCol?: number };
  stack: readonly { function: string; file: string; line: number; isGuest: boolean; language?: string }[];
  causedBy?: ElideExceptionSummary | null;
}

/** Builds a trace from Elide's structured exception, so nothing has to be parsed from text. */
export function traceFromElide(summary: ElideExceptionSummary, options: Pick<TraceOptions, "appPrefixes"> = {}): ParsedTrace {
  const exceptions: TraceException[] = [];
  const lines: string[] = [];
  for (let current: ElideExceptionSummary | null | undefined = summary, depth = 0; current; current = current.causedBy, depth++) {
    const header = /^([\w$.]*(?:Error|Exception|Failure)):\s?([\s\S]*)$/.exec(current.message);
    const exception = exceptionOf(header?.[1], header ? header[2] : current.message, depth ? "cause" : undefined);
    const header_ = `${depth ? "Caused by: " : ""}${current.message}`.split("\n");
    exception.lines = header_.map((_, n) => lines.length + n);
    lines.push(...header_);
    for (const [index, entry] of current.stack.entries()) {
      const language = entry.language ? elideTags[entry.language.toLowerCase()] : undefined;
      const tag = entry.isGuest && language ? `[${frameLanguageLabels[language]}] ` : "";
      const raw = `${index ? "│─" : "╭─"} ${tag}${entry.function}  ${entry.file || "<unknown>"}${entry.line ? `:${entry.line}` : ""}`;
      const frame = elideFrameOf(entry.isGuest ? (language ?? "js") : undefined, entry.function, `${entry.file || "<unknown>"}${entry.line ? `:${entry.line}` : ""}`, raw);
      if (!entry.isGuest && language) frame.language = language;
      frame.lines = [lines.length, lines.length + 1];
      exception.frames.push(frame);
      lines.push(raw);
    }
    exceptions.push(exception);
  }
  finish(exceptions, "elide", options.appPrefixes ?? []);
  return { language: "elide", parsed: true, order: "newest-first", exceptions, raw: lines.join("\n") };
}

// Origins -----------------------------------------------------------------

const jvmRuntime = /^(?:java|javax|jdk|sun|com\.sun|kotlin|kotlinx\.coroutines|scala)\./;
const jvmLibrary = /^(?:org\.junit|junit|org\.opentest4j|org\.gradle|org\.apache\.maven|org\.testng|io\.kotest|org\.spockframework|worker\.org\.gradle|org\.jetbrains\.kotlin)\./;

function originOf(language: TraceLanguage, frame: StackFrame, prefixes: readonly string[]): FrameOrigin {
  const file = frame.file ?? "";
  const owner = frame.owner ?? "";
  if (prefixes.some(prefix => file.startsWith(prefix) || owner.startsWith(prefix))) return "app";
  if (frame.host) return "runtime";
  if (language === "elide") return originOf(frame.language === "python" ? "python" : frame.language === "ruby" ? "ruby" : frame.language === "java" || frame.language === "kotlin" ? "jvm" : "js", frame, prefixes);
  if (language === "ruby") {
    if (/[\\/]gems[\\/]/.test(file)) return "library";
    if (file.startsWith("<internal:") || /[\\/]lib[\\/]ruby[\\/]\d/.test(file)) return "runtime";
    return "app";
  }
  if (language === "jvm") {
    if (jvmRuntime.test(`${owner}.`)) return "runtime";
    if (jvmLibrary.test(`${owner}.`)) return "library";
    if (/^(?:access\$|invokeSuspend$|invoke$)/.test(frame.fn ?? "") && /\$/.test(owner)) return "runtime";
    if (!frame.file) return "runtime";
    return "app";
  }
  if (language === "python") {
    if (/[\\/](?:_pytest|pluggy|unittest)[\\/]/.test(file)) return "library";
    if (/[\\/](?:site|dist)-packages[\\/]/.test(file)) return "library";
    if (file.startsWith("<frozen ") || /[\\/]lib[\\/]python\d+(?:\.\d+)?[\\/]/.test(file) || file.startsWith("<")) return "runtime";
    return "app";
  }
  if (/(?:^|[\\/])node_modules[\\/]/.test(file)) return "library";
  if (/^bun:test|[\\/](?:vitest|jest-circus|mocha)[\\/]/.test(file)) return "library";
  if (!file || /^(?:node|bun|deno|ext):/.test(file) || file.startsWith("internal/") || file === "native" || file.startsWith("<")) return "runtime";
  return "app";
}

/**
 * Splits a qualified name into the qualifier to shade back and the name that
 * matters: `java.io.` and `IOException`, `app/errors/` and `table.py`.
 */
export function splitQualified(name: string): readonly [qualifier: string, name: string] {
  const cut = Math.max(name.lastIndexOf("."), name.lastIndexOf("/"), name.lastIndexOf("\\"), name.lastIndexOf("::"));
  if (cut <= 0) return ["", name];
  // A file's extension belongs to its name: split before the last segment, not at its extension.
  const slash = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  if (slash >= 0) return [name.slice(0, slash + 1), name.slice(slash + 1)];
  const end = name.startsWith("::", cut) ? cut + 2 : cut + 1;
  return [name.slice(0, end), name.slice(end)];
}

// Source maps -------------------------------------------------------------

/** A version 3 source map, as bundlers and compilers write it. */
export interface SourceMapV3 {
  version: 3;
  file?: string;
  sourceRoot?: string;
  sources: readonly (string | null)[];
  names?: readonly string[];
  mappings: string;
}

type Segment = readonly [column: number, source: number, line: number, sourceColumn: number, name?: number];
const decoded = new WeakMap<SourceMapV3, Segment[][]>();
const base64 = new Map([..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"].map((char, index) => [char, index]));

function decodeMappings(map: SourceMapV3): Segment[][] {
  const cached = decoded.get(map);
  if (cached) return cached;
  const lines: Segment[][] = [];
  let source = 0, line = 0, column = 0, name = 0;
  for (const text of map.mappings.split(";")) {
    const segments: Segment[] = [];
    let generated = 0;
    for (const part of text.split(",")) {
      if (!part) continue;
      const values: number[] = [];
      let value = 0, shift = 0;
      for (const char of part) {
        const digit = base64.get(char);
        if (digit === undefined) break;
        value += (digit & 31) << shift;
        if (digit & 32) { shift += 5; continue; }
        values.push(value & 1 ? -(value >>> 1) : value >>> 1);
        value = 0; shift = 0;
      }
      generated += values[0] ?? 0;
      if (values.length < 4) continue;
      source += values[1]!; line += values[2]!; column += values[3]!;
      if (values.length > 4) { name += values[4]!; segments.push([generated, source, line, column, name]); }
      else segments.push([generated, source, line, column]);
    }
    segments.sort((a, b) => a[0] - b[0]);
    lines.push(segments);
  }
  decoded.set(map, lines);
  return lines;
}

/** The original position of a generated one, 1-based as traces print them, or null when the map does not cover it. */
export function originalPosition(map: SourceMapV3, generatedFile: string, line: number, column = 1): { file: string; line: number; column: number; name?: string } | null {
  const segments = decodeMappings(map)[line - 1];
  if (!segments?.length) return null;
  let found: Segment | undefined;
  for (const segment of segments) { if (segment[0] <= column - 1) found = segment; else break; }
  found ??= segments[0];
  if (!found) return null;
  const source = map.sources[found[1]];
  if (source == null) return null;
  const position: { file: string; line: number; column: number; name?: string } = { file: resolveSource(map.sourceRoot, source, generatedFile), line: found[2] + 1, column: found[3] + 1 };
  const name = found[4] !== undefined ? map.names?.[found[4]] : undefined;
  if (name) position.name = name;
  return position;
}

// Sources are relative to the generated file unless they carry their own scheme, like `webpack://`.
function resolveSource(root: string | undefined, source: string, generatedFile: string) {
  const joined = root ? `${root.replace(/\/?$/, "/")}${source}` : source;
  if (/^[a-z][\w+.-]*:/i.test(joined) && !joined.startsWith("file:")) return joined;
  if (joined.startsWith("file://")) return joined.slice(7);
  if (joined.startsWith("/")) return joined;
  const parts = generatedFile.split("/").slice(0, -1);
  for (const part of joined.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== "." && part) parts.push(part);
  }
  return parts.join("/");
}

/**
 * Moves frames from generated code to their original sources, the way Node's
 * `--enable-source-maps` prints them. Raw lines are rewritten to match, so a
 * copy reads as the remapped trace; each moved frame keeps the generated
 * position in `generated`. Frames without a map are left as they are.
 */
export function remapTrace(trace: ParsedTrace, maps: Readonly<Record<string, SourceMapV3>>, options: Pick<TraceOptions, "appPrefixes"> = {}): ParsedTrace {
  const lookup = (file: string) => maps[file] ?? maps[`file://${file}`] ?? maps[file.replace(/^file:\/\//, "")];
  const lines = trace.raw.split("\n");
  let changed = false;
  const exceptions = trace.exceptions.map(exception => ({
    ...exception,
    frames: exception.frames.map(frame => {
      const map = frame.file && frame.line ? lookup(frame.file) : undefined;
      const position = map ? originalPosition(map, frame.file!, frame.line!, frame.column) : null;
      if (!position) return frame;
      changed = true;
      const generated: NonNullable<StackFrame["generated"]> = { file: frame.file!, line: frame.line! };
      if (frame.column !== undefined) generated.column = frame.column;
      const before = `${frame.file}:${frame.line}${frame.column !== undefined ? `:${frame.column}` : ""}`;
      const after = `${position.file}:${position.line}:${position.column}`;
      const raw = frame.raw.includes(before) ? frame.raw.replace(before, after) : frame.raw;
      if (frame.lines) lines[frame.lines[0]] = lines[frame.lines[0]]!.replace(before, after);
      const moved: StackFrame = { ...frame, file: position.file, line: position.line, column: position.column, raw, generated };
      delete moved.endColumn;
      delete moved.language;
      return moved;
    }),
  }));
  if (!changed) return trace;
  const result = { ...trace, exceptions, raw: lines.join("\n") };
  finish(exceptions, trace.language ?? "js", options.appPrefixes ?? []);
  return result;
}
