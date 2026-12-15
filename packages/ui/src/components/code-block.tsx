import { codeBlockClasses as css } from "../lib/styles/code-block";
import * as React from "react";
import type { CodeInsights, CodeLine, InlineDecoration, LineDecoration, LineRange } from "../lib/code-model";
import { parseLineRanges, parseNotations } from "../lib/notations";
import { cn, keyed } from "../lib/utils";
import { formatMessage } from "../i18n/format";
import { useCodeMessages } from "../i18n/context";
import { CodeLines, type CodeAnnotationBadge, type CodeFold } from "./code-lines";
import { CodeSurface, CodeSurfaceTitleBar } from "./code-surface";
import { CodeSurfaceActions } from "./code-surface-actions";
import { codeSurfaceElevStyle, type CodeChrome } from "./code-surface-styles";
import { isShellLang, syncLines } from "./highlight";
import { getSyncHighlighter } from "./highlight-registry";
import { CodePanelActive } from "../lib/code-panel";
import { scheduleIdle } from "../lib/schedule";

export { CopyButton } from "./copy-button";

export interface CodeAnnotation {
  /** 1-based line (relative to `startLine`). */
  line: number;
  /** The note, shown in a numbered list under the code. */
  content: React.ReactNode;
}

/** One file of a multi-file block. */
export interface CodeFile {
  name: string;
  lang?: string | undefined;
  code: string;
  /** Pre-highlighted lines (e.g. from `highlightCode` at build time). */
  lines?: CodeLine[] | undefined;
  decorations?: LineDecoration[] | undefined;
  inline?: InlineDecoration[] | undefined;
  highlight?: string | number[] | undefined;
  /** Coverage and profile overlays. */
  insights?: CodeInsights | undefined;
}

/**
 * CodeBlock — the signature Elide code surface. Dark in both themes: window
 * chrome, a filename (or file tabs), a line-number gutter that hosts
 * decorations, and an optional vim-style status bar.
 *
 * Highlighting: pass `lines` from `highlightCode()` (build time, zero client
 * cost), or just `code` + `lang`: the block renders plain text on the server
 * and upgrades with a lazily loaded Shiki chunk (before paint when the grammar
 * is cached; see `preloadHighlighter`). Shell languages use the built-in shell
 * tokenizer. `[!code ++]`-style notation comments become decorations.
 * For shell sessions use `Terminal`; pair the two with `CodeSample`.
 */
export interface CodeBlockProps {
  /**
   * @deprecated `"terminal"` keeps the legacy rendering (the whole sample
   * shell-highlighted, no gutter). Use `Terminal`, which separates prompts,
   * commands and ANSI output and supports recordings.
   */
  variant?: "editor" | "terminal";
  filename?: string | undefined;
  lang?: string | undefined;
  code?: string;
  /** Several files, shown as tabs in the title bar (replaces `code`/`filename`/`lang`). */
  files?: CodeFile[];
  /** Pre-highlighted lines, e.g. `(await highlightCode(code, lang)).lines`. */
  lines?: CodeLine[] | undefined;
  /** Column-range decorations: word marks, Twoslash type hovers, links. */
  inline?: InlineDecoration[] | undefined;
  /** Coverage (edge strip) and profile (heat + sample share) overlays, by line. */
  insights?: CodeInsights | undefined;
  /** With `files`: the shown file, controlled (e.g. by a scene following execution). */
  activeFile?: string;
  /** Pre-rendered markup override (no line numbers or decorations). */
  children?: React.ReactNode;
  lineNumbers?: boolean;
  /** Number of the first line (default 1), e.g. for an excerpt. */
  startLine?: number;
  /** Per-line decorations, by 1-based line number (relative to `startLine`). `fold` ranges start collapsed. */
  decorations?: LineDecoration[] | undefined;
  /** Lines to highlight, as `"1,3-5"` or numbers. */
  highlight?: string | number[] | undefined;
  /** Parse `[!code ++]`-style notation comments (default true). */
  notations?: boolean;
  /** Soft-wrap long lines (default false), or show a toggle. */
  wrap?: boolean | "toggle";
  /** Make line numbers permalinks (`#<prefix>L12`); a string sets the prefix. */
  lineLinks?: boolean | string;
  /**
   * Base for the block's element ids (file tabs and panels, line anchors).
   * Defaults to the `lineLinks` prefix, the filename, or a generated id; set
   * it when separately rendered roots on one page would otherwise collide.
   */
  id?: string;
  /** Collapse to this many lines with a "Show more" control. */
  maxLines?: number;
  /** Numbered notes for lines (a code tour), listed under the code. */
  annotations?: CodeAnnotation[];
  /** Caption under the block; the block becomes a `<figure>`. */
  caption?: React.ReactNode;
  /** Extra title-bar controls (e.g. "Open in playground"). */
  actions?: React.ReactNode;
  statusBar?: boolean;
  /** Window controls; `auto` follows the viewer's OS (see `codeChromeScript`). */
  chrome?: CodeChrome;
  className?: string;
  /**
   * Make the code editable: a textarea lies over the highlighted rows, so the
   * highlighting, gutter and decorations stay while the reader types. Pair it
   * with `onCodeChange` and pass the new text back as `code`. One file only:
   * not with `files`, `lines` or `children`; notation comments stay as typed.
   * Tab indents; Escape, then Tab, moves focus on.
   */
  editable?: boolean;
  /** With `editable`: the text after each edit. */
  onCodeChange?: (code: string) => void;
  /** With `editable`: called on Mod+Enter (⌘↵ or Ctrl+Enter), to run the code. */
  onRun?: (() => void) | undefined;
}

/** The text one press of Tab inserts in an editable block. */
const INDENT = "    ";

interface CodeInputProps {
  code: string;
  label: string;
  onCodeChange?: ((code: string) => void) | undefined;
  onRun?: (() => void) | undefined;
}

/**
 * The textarea of an editable block. Its text is transparent and set in the
 * rows' font and metrics, so the caret and selection sit on the highlighted
 * text under it.
 */
function CodeInput({ code, label, onCodeChange, onRun }: CodeInputProps) {
  // After Escape, Tab leaves the block instead of indenting (no keyboard trap).
  const tabLeaves = React.useRef(false);
  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const input = event.currentTarget;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onRun?.();
    } else if (event.key === "Escape") {
      tabLeaves.current = true;
    } else if (event.key === "Tab" && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey && !tabLeaves.current) {
      event.preventDefault();
      input.setRangeText(INDENT, input.selectionStart, input.selectionEnd, "end");
      onCodeChange?.(input.value);
    } else if (event.key !== "Tab" && event.key !== "Shift") {
      tabLeaves.current = false;
    }
  }
  return (
    <textarea
      className={css.codeInput}
      value={code}
      aria-label={label}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      wrap="off"
      onChange={(event) => onCodeChange?.(event.currentTarget.value)}
      onKeyDown={onKeyDown}
    />
  );
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * Lines for `code`: provided lines, else synchronous (shell or plain) lines,
 * upgraded by Shiki after mount. Server and first client render agree, so
 * hydration never mismatches; a cached grammar upgrades before paint.
 * Hidden file panels keep their source but defer grammar work until selected.
 */
function useHighlightedLines(code: string, lang: string | undefined, provided: CodeLine[] | undefined, active: boolean): CodeLine[] {
  const initial = React.useMemo(() => provided ?? syncLines(code, lang), [provided, code, lang]);
  const [upgraded, setUpgraded] = React.useState<{ code: string; lang: string; lines: CodeLine[] }>();
  useIsomorphicLayoutEffect(() => {
    if (!active || provided || !lang || isShellLang(lang)) return;
    // Reopening a tab reuses its highlighted lines; no global source cache.
    if (upgraded?.code === code && upgraded.lang === lang) return;
    const ready = getSyncHighlighter()?.highlight(code, lang);
    if (ready) {
      setUpgraded({ code, lang, lines: ready });
      return;
    }
    let live = true;
    // First use compiles a grammar (a long task), so wait for an idle moment
    // rather than competing with page load and input.
    const run = () =>
      import("./shiki")
        .then((shiki) => (live && shiki.resolveLanguage(lang) ? shiki.highlightToLines(code, lang) : undefined))
        .then((lines) => {
          if (live && lines) setUpgraded({ code, lang, lines });
        })
        .catch(() => {
          // Highlighting is an enhancement; plain text stays.
        });
    const cancel = scheduleIdle(run);
    return () => {
      live = false;
      cancel();
    };
  }, [code, lang, provided, active, upgraded]);
  return provided ?? (upgraded && upgraded.code === code && upgraded.lang === lang ? upgraded.lines : initial);
}

function slug(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
}

interface PreparedFile {
  name?: string | undefined;
  lang?: string | undefined;
  /** Source without notation comments (what copy yields). */
  code: string;
  lines?: CodeLine[] | undefined;
  decorations: LineDecoration[];
  inline: InlineDecoration[];
  insights?: CodeInsights | undefined;
}

function prepare(file: CodeFile | (Omit<CodeFile, "name"> & { name?: string | undefined }), notations: boolean, extra?: LineDecoration[], exact = false): PreparedFile {
  // An editable block keeps a final newline: its last row is where the caret goes.
  const source = exact ? file.code : file.code.replace(/\n$/, "");
  const parsed = notations && !file.lines ? parseNotations(source) : { code: source, decorations: [], inline: [] };
  const highlighted = parseLineRanges(file.highlight).map((line): LineDecoration => ({ line, kind: "highlight" }));
  return {
    name: file.name,
    lang: file.lang,
    code: parsed.code,
    lines: file.lines,
    decorations: [...parsed.decorations, ...highlighted, ...(file.decorations ?? []), ...(extra ?? [])],
    inline: [...parsed.inline, ...(file.inline ?? [])],
    insights: file.insights,
  };
}

interface BodyProps {
  active?: boolean;
  file: PreparedFile;
  id: string;
  lineNumbers: boolean;
  startLine: number;
  wrapped: boolean;
  lineLinks?: string | undefined;
  maxLines?: number | undefined;
  annotations?: CodeAnnotation[] | undefined;
  label: string;
  children?: React.ReactNode;
  /** The textarea of an editable block, laid over the rows. */
  editor?: React.ReactNode;
}

// For unvisited tabs keep the source in SSR and the DOM without creating a
// row per line. Preserve deep links, provided markup and visited panel state.
function CodeBody(props: BodyProps) {
  const visible = React.useContext(CodePanelActive);
  const active = visible && (props.active ?? true);
  const [visited, setVisited] = React.useState(active);
  if (active && !visited) setVisited(true);
  if (!active && !visited && !props.lineLinks && !props.file.lines && props.children == null && !props.editor) {
    return <pre id={`${props.id}-code`} dir="ltr" className={css.codeBody}><code>{props.file.code}{"\n"}</code></pre>;
  }
  return <CodeBodyContent {...props} active={active} />;
}

function CodeBodyContent({ file, id, lineNumbers, startLine, wrapped, lineLinks, maxLines, annotations, label, children, editor, active = true }: BodyProps) {
  const m = useCodeMessages().codeBlock;
  const lines = useHighlightedLines(file.code, file.lang, file.lines, active && children == null);
  const [expandedFolds, setExpandedFolds] = React.useState<ReadonlySet<string>>(() => new Set());
  const [expanded, setExpanded] = React.useState(false);
  /** Line of the note under the pointer or focus. */
  const [activeLine, setActiveLine] = React.useState<number>();

  const { decorations, folds } = React.useMemo(() => {
    const foldRanges = file.decorations.filter((d) => d.kind === "fold");
    const decorations = foldRanges.length ? file.decorations.filter((d) => d.kind !== "fold") : file.decorations;
    const folds: CodeFold[] = foldRanges.flatMap((d) => {
      const range: LineRange = typeof d.line === "number" ? { start: d.line, end: d.line } : d.line;
      const key = `${range.start}-${range.end}`;
      if (expandedFolds.has(key)) return [];
      const count = range.end - range.start + 1;
      return [{ ...range, label: d.label ?? formatMessage(m.folded, { count }), onExpand: () => setExpandedFolds((open) => new Set(open).add(key)) }];
    });
    return { decorations, folds };
  }, [file.decorations, expandedFolds, m.folded]);
  const decorationLabels = React.useMemo(
    () => ({
      add: m.added,
      remove: m.removed,
      breakpoint: m.breakpoint,
      "breakpoint-hit": m.breakpoint,
      cursor: m.currentLine,
      warning: m.warning,
      error: m.error,
    }),
    [m],
  );
  const insightLabels = React.useMemo(
    () => ({
      covered: m.covered,
      notCovered: m.notCovered,
      partiallyCovered: m.partiallyCovered,
      samples: (percent: string) => formatMessage(m.samples, { percent }),
    }),
    [m],
  );
  const hovers = React.useMemo(() => file.inline.filter((d) => d.kind === "hover"), [file.inline]);
  const hoverId = React.useCallback((d: InlineDecoration) => `${id}-hover-${d.line}-${d.start}`, [id]);
  const lineLabel = React.useCallback((n: number) => formatMessage(m.line, { n }), [m.line]);
  const badges = React.useMemo<CodeAnnotationBadge[] | undefined>(() => annotations?.map((annotation, i) => ({
    line: annotation.line,
    index: i + 1,
    href: `#${id}-note-${i + 1}`,
    label: formatMessage(m.note, { n: i + 1 }),
  })), [annotations, id, m.note]);
  // Rows actually rendered: each collapsed fold shows as a single row.
  const rows = lines.length - folds.reduce((sum, fold) => sum + (fold.end - fold.start), 0);
  const collapsible = maxLines !== undefined && rows > maxLines + 1;
  const collapsed = collapsible && !expanded;
  // Unwrapped (or collapsed) code can overflow: a named, focusable group lets keyboard users scroll it.
  const scrollable = !wrapped;
  const preId = `${id}-code`;

  return (
    <>
      <pre
        id={preId}
        dir="ltr"
        className={cn(css.codeBody, children ? css.px4 : undefined, collapsed && css.collapsed)}
        style={collapsed ? ({ "--eld-visible-lines": maxLines } as React.CSSProperties) : undefined}
        tabIndex={scrollable ? 0 : undefined}
        role={scrollable ? "group" : undefined}
        aria-label={scrollable ? label : undefined}
      >
        {children ?? (
          <CodeLines
            lines={lines}
            lang={file.lang}
            lineNumbers={lineNumbers}
            startLine={startLine}
            decorations={decorations}
            decorationLabels={decorationLabels}
            inline={file.inline}
            insights={file.insights}
            insightLabels={insightLabels}
            hoverId={hoverId}
            lineLinks={lineLinks}
            lineLabel={lineLabel}
            folds={folds}
            annotations={badges}
            activeLine={activeLine}
            wrap={wrapped}
            overlay={editor}
          />
        )}
      </pre>
      {collapsible ? (
        <button
          type="button"
          className={css.codeExpand}
          aria-expanded={expanded}
          aria-controls={preId}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? m.showLess : formatMessage(m.showMore, { count: rows - maxLines })}
        </button>
      ) : null}
      {hovers.length ? (
        // Descriptions for type hovers: outside the code so they are never copied.
        <div hidden>
          {hovers.map((d) => (
            <span key={hoverId(d)} id={hoverId(d)}>
              {String(d.payload ?? "")}
            </span>
          ))}
        </div>
      ) : null}
      {annotations?.length ? (
        <ol className={css.annotations}>
          {keyed(annotations, (annotation) => `line-${annotation.line}`).map(({ item, key }, i) => (
            // Pointing at a note (or focusing something inside it) highlights its line.
            <li
              key={key}
              id={`${id}-note-${i + 1}`}
              data-n={i + 1}
              data-active={activeLine === item.line || undefined}
              onPointerEnter={() => setActiveLine(item.line)}
              onPointerLeave={() => setActiveLine(undefined)}
              onFocusCapture={() => setActiveLine(item.line)}
              onBlurCapture={() => setActiveLine(undefined)}
            >
              {item.content}
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
}

interface FilesInput {
  insights?: CodeInsights | undefined;
  files?: CodeFile[] | undefined;
  notations: boolean;
  filename?: string | undefined;
  lang?: string | undefined;
  code: string;
  lines?: CodeLine[] | undefined;
  inline?: InlineDecoration[] | undefined;
  highlight?: string | number[] | undefined;
  decorations?: LineDecoration[] | undefined;
  exact?: boolean;
}

/** The block's files (or its single source) with notations parsed and decorations merged. */
function usePreparedFiles({ files, notations, filename, lang, code, lines, inline, highlight, decorations, insights, exact }: FilesInput): PreparedFile[] {
  return React.useMemo(
    () =>
      files?.length
        ? files.map((file) => prepare(file, notations))
        : [prepare({ name: filename, lang, code, lines, inline, highlight, insights }, notations, decorations, exact)],
    [files, notations, filename, lang, code, lines, inline, highlight, decorations, insights, exact],
  );
}

type BodyDisplay = Pick<BodyProps, "lineNumbers" | "startLine" | "wrapped" | "maxLines" | "annotations">;

/** One body, or a tab panel per file (all in the DOM, readable without script; inactive ones hidden). */
function CodeBodies({
  files,
  multiFile,
  active,
  id,
  linkPrefix,
  bodyProps,
  label,
  children,
  editor,
}: {
  files: PreparedFile[];
  multiFile: boolean;
  active: number;
  id: string;
  linkPrefix?: string | undefined;
  bodyProps: BodyDisplay;
  label: string;
  children?: React.ReactNode;
  editor?: React.ReactNode;
}) {
  if (!multiFile) {
    return (
      <CodeBody {...bodyProps} file={files[0]!} id={id} lineLinks={linkPrefix} label={label} editor={editor}>
        {children}
      </CodeBody>
    );
  }
  return (
    <>
      {keyed(files, (file) => file.name ?? "file").map(({ item: file, key }, index) => (
        <div key={key} role="tabpanel" id={`${id}-panel-${index}`} aria-labelledby={`${id}-tab-${index}`} hidden={index !== active}>
          <CodeBody
            {...bodyProps}
            active={index === active}
            file={file}
            id={`${id}-${slug(key)}`}
            lineLinks={linkPrefix && `${linkPrefix}${slug(key)}-`}
            annotations={index === active ? bodyProps.annotations : undefined}
            label={file.name ?? label}
          />
        </div>
      ))}
    </>
  );
}

/** Defaults that depend on the (deprecated) terminal variant. */
function variantDefaults(variant: CodeBlockProps["variant"], lineNumbers: boolean | undefined, statusBar: boolean | undefined, lang: string | undefined) {
  const legacyTerminal = variant === "terminal";
  return {
    legacyTerminal,
    lineNumbers: lineNumbers ?? !legacyTerminal,
    statusBar: statusBar ?? !legacyTerminal,
    // The legacy terminal variant highlights the whole sample as shell.
    grammar: legacyTerminal ? (lang ?? "bash") : lang,
  };
}

/** Id prefix for permalinks, notes and tab panels: explicit, else the filename, else a React id. */
function blockId(lineLinks: CodeBlockProps["lineLinks"], filename: string | undefined, fallback: string, explicitId?: string): string {
  if (explicitId) return slug(explicitId) || "code";
  return slug(typeof lineLinks === "string" ? lineLinks : (filename ?? fallback)) || "code";
}

/** Wrap in a `<figure>` with a caption when one is given. */
function CodeFigure({ caption, className, children }: { caption?: React.ReactNode; className?: string | undefined; children: React.ReactElement }) {
  if (!caption) return children;
  return (
    <figure className={cn(css.codeFigure, className)}>
      {children}
      <figcaption className={css.codeCaption}>{caption}</figcaption>
    </figure>
  );
}

/** File names as tabs in the title bar (roving focus; arrow keys, Home, End). */
function FileTabs({ files, active, id, label, onSelect }: { files: PreparedFile[]; active: number; id: string; label: string; onSelect: (index: number) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = files.length - 1;
    const moves: Record<string, number> = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(next);
    ref.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }
  return (
    <div ref={ref} role="tablist" aria-label={label} className={css.fileTabs}>
      {keyed(files, (file) => file.name ?? "file").map(({ item: file, key }, index) => (
        <button
          key={key}
          type="button"
          role="tab"
          id={`${id}-tab-${index}`}
          aria-selected={index === active}
          aria-controls={`${id}-panel-${index}`}
          tabIndex={index === active ? 0 : -1}
          onClick={() => onSelect(index)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className={css.fileTab}
        >
          <bdi dir="ltr">{file.name}</bdi>
        </button>
      ))}
    </div>
  );
}

/** Status bar: file, encoding, language and line count. */
function StatusBar({ file }: { file: PreparedFile }) {
  const m = useCodeMessages().codeBlock;
  return (
    <div data-slot="code-block-status" className={css.status} style={codeSurfaceElevStyle}>
      {file.name ? (
        <span className={css.statusBarLabel}>
          <bdi dir="ltr">{file.name}</bdi>
        </span>
      ) : null}
      <span className={css.flex1} />
      <span className={css.statusItem}>
        {`utf-8 · ${file.lang ?? m.text} · ${formatMessage(m.lines, { count: file.code.split("\n").length })}`}
      </span>
    </div>
  );
}

function useActiveFile(prepared: PreparedFile[], activeFile: CodeBlockProps["activeFile"]) {
  const [chosen, setActive] = React.useState(0);
  const controlled = activeFile === undefined ? -1 : prepared.findIndex((file) => file.name === activeFile);
  const active = controlled >= 0 ? controlled : Math.min(chosen, prepared.length - 1);
  const current = prepared[active]!;
  return { active, current, setActive, multiFile: prepared.length > 1 };
}

function isEditable(editable: boolean, files: CodeBlockProps["files"], lines: CodeBlockProps["lines"], children: React.ReactNode) {
  return editable && !files?.length && !lines && children == null;
}

export function CodeBlock({
  id: idProp,
  variant = "editor",
  filename,
  lang,
  code = "",
  files,
  lines: linesProp,
  inline,
  insights,
  activeFile,
  children,
  lineNumbers: lineNumbersProp,
  startLine = 1,
  decorations,
  highlight,
  notations = true,
  wrap = false,
  lineLinks,
  maxLines,
  annotations,
  caption,
  actions,
  statusBar: statusBarProp,
  chrome = "auto",
  className,
  editable = false,
  onCodeChange,
  onRun,
}: CodeBlockProps) {
  const m = useCodeMessages();
  const reactId = React.useId();
  const { legacyTerminal, lineNumbers, statusBar, grammar } = variantDefaults(variant, lineNumbersProp, statusBarProp, lang);
  const [wrapChoice, setWrapped] = React.useState(wrap === true);
  const wrapped = wrap === "toggle" ? wrapChoice : wrap === true;

  // An editable block shows exactly what the reader typed: one file, highlighted live, no notations.
  const editing = isEditable(editable, files, linesProp, children);
  const prepared = usePreparedFiles({
    files,
    notations: notations && !editing,
    filename,
    lang: grammar,
    code,
    lines: linesProp,
    inline,
    highlight,
    decorations,
    insights,
    exact: editing,
  });
  const { active, current, setActive, multiFile } = useActiveFile(prepared, activeFile);
  const id = blockId(lineLinks, filename, reactId, idProp);
  const linkPrefix = lineLinks ? `${id}-` : undefined;

  // A single file is just a titled block; tabs start at two.
  const title = multiFile ? (
    <FileTabs files={prepared} active={active} id={id} label={m.codeBlock.files} onSelect={setActive} />
  ) : (
    (files?.[0]?.name ?? filename) ?? (legacyTerminal ? m.codeBlock.terminal : undefined)
  );

  const codeLabel = filename ?? m.codeSample.code;
  const surface = (
    <CodeSurface raised chrome={chrome} tone={legacyTerminal ? "dark" : "adaptive"} data-slot="code-block" className={caption ? undefined : className}>
      <CodeSurfaceTitleBar
        chrome={chrome}
        title={title}
        actions={
          <CodeSurfaceActions
            lang={current.lang}
            wrapped={wrap === "toggle" ? wrapped : undefined}
            onWrapChange={setWrapped}
            copyValue={current.code}
          >
            {actions}
          </CodeSurfaceActions>
        }
      />

      <CodeBodies
        files={prepared}
        multiFile={multiFile}
        active={active}
        id={id}
        linkPrefix={linkPrefix}
        bodyProps={{ lineNumbers, startLine, wrapped, maxLines, annotations }}
        label={codeLabel}
        editor={editing ? <CodeInput code={code} label={codeLabel} onCodeChange={onCodeChange} onRun={onRun} /> : undefined}
      >
        {children}
      </CodeBodies>

      {statusBar ? <StatusBar file={current} /> : null}
    </CodeSurface>
  );

  return <CodeFigure caption={caption} className={className}>{surface}</CodeFigure>;
}
