/**
 * Shiki highlighting for Elide code surfaces.
 *
 * - Build time (Astro, MDX, RSC, scripts): `await highlightCode(code, lang)`
 *   returns serializable lines and decorations to spread into `<CodeBlock>`,
 *   optionally with Twoslash type hovers.
 * - Runtime: `CodeBlock` imports this module lazily when it meets an
 *   unhighlighted language; `preloadHighlighter()` warms it so blocks highlight
 *   before first paint.
 *
 * Uses Shiki's JavaScript regex engine (no WASM) and fine-grained grammars, and
 * a theme whose colors are `--code-syntax-*` variables (light or dark per surface), emitted as classes.
 */
import { codeTokenClasses as css } from "../lib/styles/code-token";
import {
  createHighlighterCore,
  type HighlighterCore,
  type LanguageRegistration,
  type ThemeRegistration,
  type ThemedToken,
} from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import type { CodeLine, CodeToken, InlineDecoration, LineDecoration } from "../lib/code-model";
import { parseNotations } from "../lib/notations";
import { isShellLang, shellLines } from "./highlight";
import { registeredLanguages, setSyncHighlighter } from "./highlight-registry";

type Loader = () => Promise<{ default: LanguageRegistration[] }>;

/**
 * Built-in grammars: the languages Elide runs and documents, plus the config
 * and data formats around them. Each is a static import, so bundlers emit one
 * lazy chunk per grammar and nothing else. Shell (bash, sh, zsh, …) needs no
 * grammar: the positional shell tokenizer handles it. JavaScript and JSX use
 * the TypeScript and TSX grammars (supersets; identical tokens), saving two
 * ~170 KB chunks. Add others with
 * `registerLanguage()` from `./highlight-registry`.
 */
const GRAMMARS: Record<string, Loader> = {
  typescript: () => import("shiki/langs/typescript.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  kotlin: () => import("shiki/langs/kotlin.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  pkl: () => import("shiki/langs/pkl.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  jsonc: () => import("shiki/langs/jsonc.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  toml: () => import("shiki/langs/toml.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  xml: () => import("shiki/langs/xml.mjs"),
  diff: () => import("shiki/langs/diff.mjs"),
};

const ALIASES: Record<string, string> = {
  ts: "typescript",
  mts: "typescript",
  cts: "typescript",
  javascript: "typescript",
  js: "typescript",
  mjs: "typescript",
  cjs: "typescript",
  jsx: "tsx",
  py: "python",
  kt: "kotlin",
  kts: "kotlin",
  yml: "yaml",
  htm: "html",
  svg: "xml",
  pom: "xml",
  patch: "diff",
};

/** Grammar loader for a Shiki id: built in, or registered by the consumer. */
function grammarFor(id: string): Loader | undefined {
  return GRAMMARS[id] ?? (registeredLanguages().grammars.get(id) as Loader | undefined);
}

/** Supported grammar ids (shell languages use the built-in shell tokenizer). */
export function supportedLanguages(): string[] {
  return [...Object.keys(GRAMMARS), ...registeredLanguages().grammars.keys()];
}

/** Resolve a friendly `lang` to a grammar id, or undefined if unsupported. */
export function resolveLanguage(lang: string | undefined): string | undefined {
  if (!lang) return undefined;
  const id = lang.toLowerCase();
  const resolved = ALIASES[id] ?? registeredLanguages().aliases.get(id) ?? id;
  return grammarFor(resolved) ? resolved : undefined;
}

const v = (name: string) => `var(--code-syntax-${name})`;

/** TextMate theme whose colors are the design-system syntax tokens. */
export const elideTheme: ThemeRegistration = {
  name: "elide",
  type: "dark",
  colors: { "editor.foreground": v("default"), "editor.background": "var(--code-background)" },
  fg: v("default"),
  bg: "var(--code-background)",
  settings: [
    { settings: { foreground: v("default") } },
    { scope: ["comment", "punctuation.definition.comment", "string.comment"], settings: { foreground: v("comment"), fontStyle: "italic" } },
    {
      scope: ["keyword", "storage", "storage.type", "storage.modifier", "keyword.control", "keyword.operator.new", "keyword.operator.expression", "variable.language", "entity.name.tag", "markup.heading", "punctuation.definition.template-expression"],
      settings: { foreground: v("keyword") },
    },
    { scope: ["string", "string.template", "punctuation.definition.string", "constant.other.symbol", "markup.inline.raw", "string.regexp"], settings: { foreground: v("string") } },
    { scope: ["constant.numeric", "constant.language", "constant.character", "constant.other", "support.constant", "markup.inserted"], settings: { foreground: v("number") } },
    { scope: ["entity.name.function", "support.function", "meta.function-call entity.name.function", "variable.function", "markup.deleted"], settings: { foreground: v("function") } },
    {
      scope: ["entity.name.type", "entity.name.class", "entity.name.namespace", "entity.other.inherited-class", "support.type", "support.class", "storage.type.primitive", "entity.name.type.module"],
      settings: { foreground: v("type") },
    },
    {
      scope: ["variable.parameter", "variable.other.property", "variable.other.object.property", "meta.object-literal.key", "support.variable.property", "entity.other.attribute-name", "variable.other.member", "meta.property-name", "support.type.property-name"],
      settings: { foreground: v("param") },
    },
    { scope: ["keyword.operator", "punctuation", "meta.brace"], settings: { foreground: v("default") } },
    { scope: ["markup.bold"], settings: { fontStyle: "bold" } },
    { scope: ["markup.italic"], settings: { fontStyle: "italic" } },
    { scope: ["markup.underline.link"], settings: { fontStyle: "underline" } },
  ],
};

/** Theme color → class (styled in code-surface.css), keeping server HTML small. */
const COLOR_CLASS: Record<string, string> = {
  [v("comment")]: css["tk-comment"],
  [v("keyword")]: css["tk-keyword"],
  [v("string")]: css["tk-string"],
  [v("number")]: css["tk-number"],
  [v("function")]: css["tk-function"],
  [v("type")]: css["tk-type"],
  [v("param")]: css["tk-param"],
};

/** Convert Shiki themed tokens into code-model lines. */
export function tokensToLines(tokens: ThemedToken[][]): CodeLine[] {
  return tokens.map((line) => ({
    tokens: line.map((token): CodeToken => {
      const classes: string[] = [];
      const colorClass = token.color ? COLOR_CLASS[token.color.toLowerCase()] ?? COLOR_CLASS[token.color] : undefined;
      if (colorClass) classes.push(colorClass);
      const style = token.fontStyle ?? 0;
      if (style & 1 && colorClass !== css["tk-comment"]) classes.push(css["tk-italic"]);
      if (style & 2) classes.push(css["tk-bold"]);
      if (style & 4) classes.push(css["tk-underline"]);
      return classes.length ? { text: token.content, style: { className: classes.join(" ") } } : { text: token.content };
    }),
  }));
}

/**
 * Nested highlighting: a string literal that holds another language is highlighted as that language, and so on
 * inward. `db.exec("CREATE TABLE …")` shows SQL inside the quotes; an HTML string shows markup, with its own
 * style and script blocks. The text never changes, only how runs of it are colored.
 */
const STRING = v("string");
const OPEN = /^[rRbBfFuU]{0,2}("""|'''|`|"|')/;
const MAX_DEPTH = 3;

/** The language a string's contents are written in, from a tag before it (`sql\`…\``) or from what it says. */
export function embeddedLanguage(text: string, host: string, tag?: string): string | undefined {
  const tagged = tag && resolveLanguage(tag.toLowerCase());
  if (tagged && tagged !== host) return tagged;
  if (host !== "sql" && (
    /^\s*(?:SELECT\s[\s\S]*\bFROM\s|INSERT\s+(?:OR\s+\w+\s+)?INTO\s|UPDATE\s+[\w."`]+\s+SET\s|DELETE\s+FROM\s|CREATE\s+(?:TABLE|INDEX|VIEW|VIRTUAL|UNIQUE|TEMP|TEMPORARY|TRIGGER)\s|DROP\s+(?:TABLE|INDEX|VIEW|TRIGGER)\s|ALTER\s+TABLE\s|PRAGMA\s+\w|WITH\s+(?:RECURSIVE\s+)?\w+[\s\S]*?\bAS\s*\()/i.test(text)
    || /^\s*(?:SELECT\s+\S|(?:BEGIN|COMMIT|ROLLBACK)(?:\s+TRANSACTION)?;?\s*$)/.test(text)
  )) return "sql";
  if (host !== "html" && /^\s*<(?:!doctype\s|[a-z][\w-]*(?:\s[^<>]*)?>)[\s\S]*>\s*$/i.test(text)) return "html";
  return undefined;
}

interface StringRun { lang: string; open: number; close: number; parts: { line: number; start: number; end: number }[] }

/** String literals in tokenized lines that hold another language. A literal split by interpolation keeps its language across the pieces. */
function stringRuns(lines: ThemedToken[][], host: string): StringRun[] {
  const runs: StringRun[] = [];
  let carried: { lang: string | undefined; quote: string } | undefined;
  for (let line = 0, at = 0; line < lines.length;) {
    const tokens = lines[line]!;
    if (at >= tokens.length) { line++; at = 0; continue; }
    {
      if (tokens[at]!.color !== STRING) { at++; continue; }
      const opened = carried ? undefined : OPEN.exec(tokens[at]!.content);
      const quote = carried?.quote ?? opened?.[1];
      if (!quote) { at++; continue; }
      // Gather the literal: string-colored tokens, across lines, up to the one that ends with the opening quote.
      const parts: StringRun["parts"] = [];
      let text = "", closed = false, row = line, index = at;
      for (;;) {
        const start = index;
        while (index < lines[row]!.length && lines[row]![index]!.color === STRING && !closed) {
          text += lines[row]![index]!.content;
          index++;
          closed = text.endsWith(quote) && !text.endsWith("\\" + quote) && text.length >= (opened ? opened[0].length + quote.length : quote.length);
        }
        parts.push({ line: row, start, end: index });
        if (closed || index < lines[row]!.length || row + 1 >= lines.length || lines[row + 1]![0]?.color !== STRING) break;
        text += "\n";
        row++;
        index = 0;
      }
      const open = opened ? opened[0].length : 0, close = closed ? quote.length : 0;
      const before = tokens.slice(0, at).map(token => token.content).join("");
      const lang = carried ? carried.lang : embeddedLanguage(text.slice(open, text.length - close), host, /([A-Za-z_]\w*)\s*$/.exec(before)?.[1]);
      if (lang && text.length > open + close) runs.push({ lang, open, close, parts });
      carried = closed ? undefined : { lang, quote };
      // Scanning resumes right after the literal, on whichever line it ended.
      line = row;
      at = index;
    }
  }
  return runs;
}

/**
 * Re-highlights embedded languages in place. A language whose grammar is not loaded yet is left as a string and
 * named in `missing`, so the caller can load it and run again.
 */
function nest(highlighter: HighlighterCore, lines: ThemedToken[][], host: string, timeLimit: number, missing: Set<string>, depth = 0): ThemedToken[][] {
  if (depth >= MAX_DEPTH) return lines;
  const out = lines.map(line => [...line]);
  // Last literal first, so earlier positions on a line stay valid.
  for (const run of stringRuns(lines, host).reverse()) {
    if (!loaded.has(run.lang)) { missing.add(run.lang); continue; }
    const text = run.parts.map(part => lines[part.line]!.slice(part.start, part.end).map(token => token.content).join("")).join("\n");
    const inner = text.slice(run.open, text.length - run.close);
    const nested = nest(highlighter, highlighter.codeToTokensBase(inner, { lang: run.lang, theme: "elide", tokenizeTimeLimit: timeLimit }), run.lang, timeLimit, missing, depth + 1);
    if (nested.length !== run.parts.length) continue;
    const quote = (content: string): ThemedToken[] => content ? [{ content, color: STRING, offset: 0 }] : [];
    for (let i = run.parts.length - 1; i >= 0; i--) {
      const part = run.parts[i]!;
      out[part.line]!.splice(part.start, part.end - part.start,
        ...(i === 0 ? quote(text.slice(0, run.open)) : []), ...nested[i]!, ...(i === run.parts.length - 1 ? quote(text.slice(text.length - run.close)) : []));
    }
  }
  return out;
}

/**
 * Per-line tokenize budget (vscode-textmate stops a line when it runs out and
 * leaves the rest unstyled). The first line also pays for compiling the
 * grammar's regexes, so slow machines can exceed Shiki's 500 ms default.
 * Runtime keeps a generous guard against pathological lines; build time
 * passes 0 (no limit) so output never depends on machine speed.
 */
export const RUNTIME_TOKENIZE_LIMIT = 2000;

/**
 * Regexes compile for ES2024, not the newest the browser has. With native inline flags (`(?i:…)`, ES2025) the
 * engine's literal prefilter in Shiki 4.6 reads a case-insensitive group as case-sensitive, so `SELECT` and
 * `CREATE TABLE` went uncolored in browsers that have the feature while `select` worked. ES2024 expands those
 * groups, and gives the same tokens in every browser and at build time.
 */
const REGEX_TARGET = "ES2024";

let core: Promise<HighlighterCore> | undefined;
const loaded = new Set<string>();

function getCore(): Promise<HighlighterCore> {
  core ??= createHighlighterCore({ themes: [elideTheme], langs: [], engine: createJavaScriptRegexEngine({ forgiving: true, target: REGEX_TARGET }) }).then(
    (highlighter) => {
      setSyncHighlighter({
        highlight(code, lang) {
          if (isShellLang(lang)) return shellLines(code);
          const id = resolveLanguage(lang);
          if (!id || !loaded.has(id)) return undefined;
          const missing = new Set<string>();
          const tokens = nest(highlighter, highlighter.codeToTokensBase(code, { lang: id, theme: "elide", tokenizeTimeLimit: RUNTIME_TOKENIZE_LIMIT }), id, RUNTIME_TOKENIZE_LIMIT, missing);
          // An embedded language still to load: decline, so the caller takes the path that can wait for it.
          return missing.size ? undefined : tokensToLines(tokens);
        },
      });
      return highlighter;
    },
  );
  return core;
}

async function ensureLanguage(highlighter: HighlighterCore, id: string): Promise<void> {
  if (loaded.has(id)) return;
  const grammar = await grammarFor(id)!();
  await highlighter.loadLanguage(...grammar.default);
  loaded.add(id);
}

/** Load Shiki and the given languages so code blocks highlight before first paint. */
export async function preloadHighlighter(langs: readonly string[] = ["typescript"]): Promise<void> {
  const highlighter = await getCore();
  await Promise.all(langs.map(resolveLanguage).filter((id): id is string => !!id).map((id) => ensureLanguage(highlighter, id)));
}

/**
 * Highlight to model lines (plain lines for unsupported languages).
 * `timeLimit` is the per-line tokenize budget in ms (0: none).
 */
export async function highlightToLines(code: string, lang: string | undefined, timeLimit = RUNTIME_TOKENIZE_LIMIT, nested = true): Promise<CodeLine[]> {
  if (lang && isShellLang(lang)) return shellLines(code);
  const id = resolveLanguage(lang);
  if (!id) return code.split("\n").map((text) => ({ tokens: text ? [{ text }] : [] }));
  const highlighter = await getCore();
  await ensureLanguage(highlighter, id);
  const base = highlighter.codeToTokensBase(code, { lang: id, theme: "elide", tokenizeTimeLimit: timeLimit });
  if (!nested) return tokensToLines(base);
  // Each pass may find a deeper language to load; it is bounded by the nesting depth.
  for (let pass = 0; ; pass++) {
    const missing = new Set<string>();
    const tokens = nest(highlighter, base, id, timeLimit, missing);
    if (!missing.size || pass >= MAX_DEPTH) return tokensToLines(tokens);
    await Promise.all([...missing].map(language => ensureLanguage(highlighter, language)));
  }
}

export interface TwoslashOptions {
  /**
   * A TypeScript module exposing the JavaScript compiler API. Defaults to
   * `typescript` when it provides one (TypeScript ≤ 6), else
   * `@typescript/typescript6` (alongside native TypeScript 7).
   */
  typescript?: unknown;
  /** Directory of the compiler's `lib.*.d.ts` files (derived when possible). */
  tsLibDirectory?: string;
  /** Options forwarded to the twoslasher, e.g. `compilerOptions`. */
  compilerOptions?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Import an optional build-time module without letting bundlers resolve it:
 * the specifier is assembled at runtime, so browser bundles never include
 * Twoslash or the TypeScript compiler behind it.
 */
function importOptional(...parts: string[]): Promise<unknown> {
  const specifier = parts.join("");
  return import(/* @vite-ignore */ /* webpackIgnore: true */ specifier);
}

interface CompilerApi {
  module: unknown;
  /** Directory containing the compiler's `lib.*.d.ts` files. */
  libDirectory?: string | undefined;
}

/**
 * A TypeScript module with the JavaScript compiler API (native TypeScript 7
 * has none) and its lib directory. Node only: used by Twoslash at build time.
 */
async function compilerApi(provided: unknown, libDirectory?: string): Promise<CompilerApi> {
  const usable = (candidate: unknown) => {
    const module = (candidate as { default?: unknown })?.default ?? candidate;
    return typeof (module as { createProgram?: unknown })?.createProgram === "function" ? module : undefined;
  };
  if (provided) return { module: usable(provided) ?? provided, libDirectory };
  const { createRequire } = (await importOptional("node:", "module")) as typeof import("node:module");
  const { dirname, join } = (await importOptional("node:", "path")) as typeof import("node:path");
  const { existsSync } = (await importOptional("node:", "fs")) as typeof import("node:fs");
  const require = createRequire(join(process.cwd(), "noop.js"));
  const hasLibs = (directory: string | undefined) => !!directory && existsSync(join(directory, "lib.es5.d.ts"));
  const resolveDirectory = (from: NodeJS.Require, specifier: string) => {
    try {
      return dirname(from.resolve(specifier));
    } catch {
      return undefined;
    }
  };
  /** Where `lib.*.d.ts` live: beside the compiler, in `typescript/lib`, or in TS 7's platform package. */
  const findLibs = (compilerDirectory: string | undefined) => {
    const typescriptDirectory = resolveDirectory(require, "typescript/package.json");
    const platform = typescriptDirectory
      ? resolveDirectory(createRequire(join(typescriptDirectory, "package.json")), `@typescript/typescript-${process.platform}-${process.arch}/package.json`)
      : undefined;
    return [compilerDirectory, typescriptDirectory && join(typescriptDirectory, "lib"), platform && join(platform, "lib")].find(hasLibs);
  };
  for (const specifier of [["type", "script"].join(""), ["@typescript/", "typescript6"].join("")]) {
    const module = usable(await importOptional(specifier).catch(() => undefined));
    if (!module) continue;
    return { module, libDirectory: libDirectory ?? findLibs(resolveDirectory(require, specifier)) };
  }
  throw new Error("Twoslash needs TypeScript's JavaScript compiler API: install `typescript` (≤ 6) or `@typescript/typescript6`.");
}

export interface HighlightOptions {
  /** Parse `[!code ++]`-style notation comments into decorations (default true). */
  notations?: boolean;
  /** Highlight languages embedded in string literals, such as SQL in a query call (default true). */
  nested?: boolean;
  /** TypeScript type hovers and errors (build time only; requires the `twoslash` package). */
  twoslash?: boolean | TwoslashOptions;
}

/** Serializable highlight result: spread it into `<CodeBlock {...result} />`. */
export interface HighlightedCode {
  /** Source with notation comments and Twoslash markup removed. */
  code: string;
  lang?: string | undefined;
  lines: CodeLine[];
  decorations: LineDecoration[];
  inline: InlineDecoration[];
}

interface TwoslashNode {
  type: string;
  line: number;
  character: number;
  length: number;
  text?: string;
  docs?: string;
}

/**
 * Highlight `code` for a code block. Runs anywhere (Node at build time or the
 * browser); Twoslash needs Node with `twoslash` and `typescript` installed.
 */
export async function highlightCode(code: string, lang?: string, options: HighlightOptions = {}): Promise<HighlightedCode> {
  let source = code.replace(/\n$/, "");
  const inline: InlineDecoration[] = [];
  const decorations: LineDecoration[] = [];
  if (options.twoslash) {
    const { typescript, tsLibDirectory, ...twoslashOptions } = options.twoslash === true ? ({} as TwoslashOptions) : options.twoslash;
    // `twoslash/core` takes the compiler as an argument instead of importing `typescript` itself.
    const { createTwoslasher } = (await importOptional("two", "slash/core")) as {
      createTwoslasher: (options: { tsModule: unknown; tsLibDirectory?: string | undefined; vfsRoot: string }) => (code: string, extension: string, options?: object) => { code: string; nodes: TwoslashNode[] };
    };
    const extension = lang === "tsx" ? "tsx" : lang === "js" || lang === "javascript" ? "js" : "ts";
    const compiler = await compilerApi(typescript, tsLibDirectory);
    const twoslash = createTwoslasher({ tsModule: compiler.module, tsLibDirectory: compiler.libDirectory, vfsRoot: process.cwd() })(
      source,
      extension,
      twoslashOptions,
    );
    source = twoslash.code.replace(/\n$/, "");
    for (const node of twoslash.nodes) {
      // A `^?` query and the hover it repeats share a position: keep one.
      if (inline.some((d) => d.line === node.line + 1 && d.start === node.character)) continue;
      if ((node.type === "hover" || node.type === "query") && node.text) {
        const payload = node.docs ? `${node.text}\n\n${node.docs}` : node.text;
        inline.push({ line: node.line + 1, start: node.character, end: node.character + node.length, kind: "hover", payload });
      } else if (node.type === "error" && node.text) {
        inline.push({ line: node.line + 1, start: node.character, end: node.character + node.length, kind: "hover", tone: "danger", payload: node.text });
        decorations.push({ line: node.line + 1, kind: "error", label: node.text });
      }
    }
  }
  if (options.notations !== false) {
    const parsed = parseNotations(source);
    source = parsed.code;
    // Twoslash positions refer to the pre-notation source: follow removed lines.
    const remapped = inline.flatMap((decoration) => {
      const line = parsed.lineMap(decoration.line);
      return line ? [{ ...decoration, line }] : [];
    });
    const remappedLines = decorations.flatMap((decoration) => {
      const line = typeof decoration.line === "number" ? parsed.lineMap(decoration.line) : undefined;
      return line ? [{ ...decoration, line }] : [];
    });
    inline.splice(0, inline.length, ...remapped, ...parsed.inline);
    decorations.splice(0, decorations.length, ...remappedLines, ...parsed.decorations);
  }
  // Build-time output must be complete and deterministic: no tokenize time limit.
  const lines = await highlightToLines(source, lang, 0, options.nested !== false);
  return { code: source, lang, lines, decorations, inline };
}
