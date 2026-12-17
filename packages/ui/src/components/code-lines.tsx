import { codeLinesClasses as css } from "../lib/styles/code-lines";
import * as React from "react";
import type { CodeInsights, CodeLine, CodeToken, InlineDecoration, LineDecoration, LineDecorationKind } from "../lib/code-model";
import { decorationCovers } from "../lib/code-model";
import { segmentLine } from "../lib/segments";
import { DRAWN } from "../lib/terminal-glyphs";
import { tokenStyleToCss } from "../lib/token-style";

/** Token text; on a terminal, box-drawing and block characters become drawn cells. */
function tokenText(text: string, draw: boolean): React.ReactNode {
  if (!draw || !DRAWN.test(text)) return text;
  const parts: React.ReactNode[] = [];
  let run = "";
  for (const ch of text) {
    if (!DRAWN.test(ch)) {
      run += ch;
      continue;
    }
    if (run) parts.push(run);
    run = "";
    parts.push(
      <span key={parts.length} className={css.glyph} data-glyph={ch}>
        {ch}
      </span>,
    );
  }
  if (run) parts.push(run);
  return parts;
}

// Tokens have no state or lifecycle. Render their native nodes directly rather
// than retaining two component instances per token in large code surfaces.
function renderToken(token: CodeToken, links: boolean, draw: boolean, key: number) {
  const style = tokenStyleToCss(token.style);
  // A terminal cell's background fills the whole row, as the grid does, not just the glyph box.
  const own = token.cursor ? css.cursor : token.style?.className;
  const className = draw && token.style?.background && !token.cursor ? (own ? `${own} ${css.cellBackground}` : css.cellBackground) : own;
  if (draw && token.column !== undefined && token.columns !== undefined) {
    const glyph = token.text.length === 1 && DRAWN.test(token.text);
    const positionedStyle = { ...style, insetInlineStart: `${token.column}ch`,
      inlineSize: glyph ? undefined : `${token.columns}ch` };
    const positionedClass = `${css.cell}${className ? ` ${className}` : ''}${glyph ? ` ${css.glyph}` : ''}`;
    // The VT owns cell widths, including wide graphemes. Position runs at their
    // recorded columns so ANSI segmentation and glyph rounding cannot move art.
    return <span key={key} className={positionedClass} style={positionedStyle} data-glyph={glyph ? token.text : undefined}>{token.text}</span>;
  }
  const text = tokenText(token.text, draw);
  if (token.href && links) {
    return (
      <a key={key} href={token.href} className={className ? `${css.codeLink} ${className}` : css.codeLink} style={style} rel="noreferrer">
        {text}
      </a>
    );
  }
  if (!style && !className) return <React.Fragment key={key}>{text}</React.Fragment>;
  return (
    <span key={key} className={className} style={style}>
      {text}
    </span>
  );
}

/** Wrap a segment covered by one inline decoration. */
function InlineWrapper({ decoration, id, children }: { decoration: InlineDecoration; id?: string | undefined; children: React.ReactNode }) {
  switch (decoration.kind) {
    case "mark":
      return <mark className={css.mark}>{children}</mark>;
    case "hover":
      // A tooltip trigger: the text is drawn by CSS from data-hover and the
      // accessible description lives outside the code, so neither is copied.
      return (
        <button type="button" className={css.hover} data-tone={decoration.tone} data-hover={String(decoration.payload ?? "")} aria-describedby={id}>
          {children}
        </button>
      );
    case "link":
      return (
        <a className={css.codeLink} href={String(decoration.payload ?? "")} rel="noreferrer">
          {children}
        </a>
      );
    default:
      return <span className={css[decoration.kind]}>{children}</span>;
  }
}

function LineTokens({
  tokens,
  inline,
  links,
  draw,
  hoverId,
}: {
  tokens: readonly CodeToken[];
  inline: readonly InlineDecoration[];
  links: boolean;
  draw: boolean;
  hoverId?: ((decoration: InlineDecoration) => string) | undefined;
}) {
  if (!inline.length) {
    let column = 0;
    return <>{tokens.map((token) => {
      const node = renderToken(token, links, draw, column);
      column += token.text.length;
      return node;
    })}</>;
  }
  return (
    <>
      {segmentLine(tokens, inline).map(({ column, pieces, decoration }) => {
        const children = pieces.map((piece) => renderToken(piece.token, links && !decoration, draw, piece.column));
        if (!decoration) return <React.Fragment key={column}>{children}</React.Fragment>;
        return (
          <InlineWrapper key={column} decoration={decoration} id={decoration.kind === "hover" ? hoverId?.(decoration) : undefined}>
            {children}
          </InlineWrapper>
        );
      })}
    </>
  );
}

/** Decorations that draw a glyph in the marks column. */
const MARKED = new Set<LineDecorationKind>(["add", "remove", "breakpoint", "breakpoint-hit", "cursor", "warning", "error"]);

export interface CodeFold {
  start: number;
  end: number;
  /** Accessible name and visible text, e.g. "5 lines hidden". */
  label: string;
  onExpand: () => void;
}

export interface CodeAnnotationBadge {
  line: number;
  /** 1-based note number. */
  index: number;
  href: string;
  label: string;
}

/** Localized names for coverage and profile overlays. */
export interface InsightLabels {
  covered: string;
  notCovered: string;
  partiallyCovered: string;
  samples: (percent: string) => string;
}

export interface CodeLinesProps {
  lines: readonly CodeLine[];
  /** Fixed VT-cell runs supplied by a recording snapshot. */
  positioned?: boolean;
  /** Coverage (edge strip) and profile (heat tint + share) overlays, by line number. */
  insights?: CodeInsights | undefined;
  insightLabels?: InsightLabels;
  /** Grammar name, exposed as `language-*` for tools and agents reading the DOM. */
  lang?: string | undefined;
  /** Terminal rows draw prompts; editor rows draw line numbers. */
  variant?: "editor" | "terminal";
  lineNumbers?: boolean;
  /** Number of the first line (default 1). */
  startLine?: number;
  decorations?: readonly LineDecoration[];
  /** Column-range decorations (word marks, type hovers, links). */
  inline?: readonly InlineDecoration[];
  /** Element id for a hover decoration's hidden description (see `aria-describedby`). */
  hoverId?: (decoration: InlineDecoration) => string;
  /** Make line numbers permalinks with ids `${lineLinks}L${n}`. */
  lineLinks?: string | undefined;
  /** Accessible name for a line-number link. */
  lineLabel?: (line: number) => string;
  /** Collapsed regions: their rows render as one expand button. */
  folds?: readonly CodeFold[] | undefined;
  /** Numbered badges linking each annotated line to its note. */
  annotations?: readonly CodeAnnotationBadge[] | undefined;
  /** Line whose note the reader is pointing at (highlighted with a transition). */
  activeLine?: number | undefined;
  /** Localized accessible names per decoration kind (a decoration's own `label` wins). */
  decorationLabels?: Partial<Record<LineDecorationKind, string>>;
  /** Accessible name for an exit status dot. */
  exitLabel?: (code: number) => string;
  /** Soft-wrap long lines (wrapped text hangs under the content, never the gutter). */
  wrap?: boolean;
  /**
   * Content laid over the rows, inside the same box (`CodeBlock`'s editable
   * textarea): it inherits the gutter's sizes, so its text lines up with the
   * rows' content.
   */
  overlay?: React.ReactNode;
  /** Render token links (disable inside `aria-hidden` screens). Default true. */
  links?: boolean;
  /** Extra element per row (e.g. a copy button on command rows). */
  rowAction?: ((line: CodeLine, index: number) => React.ReactNode) | undefined;
  /**
   * Replace (rather than mutate) a row's content when it changes. For animated
   * screens: moved text nodes count as layout shifts; new nodes do not.
   */
  remountChangedRows?: boolean;
}

/** Content identity of a row: its text, styles, cursor and links. */
function rowKey(line: CodeLine): string {
  let key = "";
  for (const token of line.tokens) {
    key += `${token.text}\u0000${token.style ? JSON.stringify(token.style) : ""}${token.cursor ? "\u0001" : ""}${token.href ?? ""}\u0002`;
  }
  return key;
}

interface RowInsight {
  coverage?: "hit" | "miss" | "partial" | undefined;
  /** 1–4, relative to the hottest line. */
  heat?: number | undefined;
  /** Share of all samples, formatted. */
  share?: string | undefined;
}

/** Coverage state and profile heat for one line. */
function rowInsight(number: number, insights: CodeInsights | undefined, hottest: number): RowInsight {
  const coverage = insights?.coverage?.[number];
  const profile = insights?.profile;
  const self = profile?.lines[number]?.self ?? 0;
  return {
    coverage: !coverage ? undefined : coverage.hits === 0 ? "miss" : coverage.branches && coverage.branches.covered < coverage.branches.total ? "partial" : "hit",
    heat: self && hottest ? Math.max(1, Math.ceil((self / hottest) * 4)) : undefined,
    share: self && profile?.total ? `${Math.round((self / profile.total) * 100)}%` : undefined,
  };
}

/** Accessible names for a row's decorations, exit status and insights. */
function rowLabels(line: CodeLine, applied: readonly LineDecoration[] | undefined, insight: RowInsight, props: CodeRowOptions): string | undefined {
  if (!applied?.length && line.exitCode === undefined && !insight.coverage && !insight.share) return undefined;
  const labels = (applied ?? []).map((decoration) => decoration.label ?? props.decorationLabels?.[decoration.kind]).filter(Boolean);
  if (line.exitCode !== undefined && props.exitLabel) labels.push(props.exitLabel(line.exitCode));
  const names = props.insightLabels;
  if (insight.coverage && names) labels.push(insight.coverage === "hit" ? names.covered : insight.coverage === "miss" ? names.notCovered : names.partiallyCovered);
  if (insight.share && names) labels.push(names.samples(insight.share));
  return labels.length ? labels.join(", ") : undefined;
}

type CodeRowOptions = Omit<CodeLinesProps, "lines">;

interface RowProps {
  line: CodeLine;
  index: number;
  number: number;
  /** Samples on the hottest line of the file (scales the heat tint). */
  hottest: number;
  props: CodeRowOptions;
}

/** The row's data attributes: drive gutter glyphs, overlays and accessible names from CSS. */
function rowAttributes(line: CodeLine, number: number, hottest: number, props: CodeRowOptions): Record<string, string | number | boolean | undefined> {
  const applied = props.decorations?.length ? props.decorations.filter((decoration) => decorationCovers(decoration, number)) : undefined;
  const insight = rowInsight(number, props.insights, hottest);
  return {
    "data-n": props.lineNumbers && !props.lineLinks ? number : undefined,
    "data-kind": line.kind,
    "data-exit": line.exitCode === undefined ? undefined : line.exitCode === 0 ? "ok" : "fail",
    "data-decor": applied?.length ? [...new Set(applied.map((decoration) => decoration.kind))].join(" ") : undefined,
    "data-tone": applied?.find((decoration) => decoration.tone)?.tone,
    "data-sr": rowLabels(line, applied, insight, props),
    "data-coverage": insight.coverage,
    "data-heat": insight.heat,
    "data-share": insight.share,
    "data-annotation-active": props.activeLine === number || undefined,
  };
}

/** Empty permalink: CSS draws the number, so it is never copied. */
function LineNumberLink({ prefix, number, label }: { prefix: string; number: number; label: string }) {
  return <a className={css.lineNumber} id={`${prefix}L${number}`} href={`#${prefix}L${number}`} aria-label={label} data-n={number} />;
}

/** Numbered links from a line to its notes. */
function RowBadges({ badges }: { badges: readonly CodeAnnotationBadge[] }) {
  return (
    <span className={css.annotationBadges}>
      {badges.map((badge) => (
        <a key={badge.index} className={css.annotationBadge} href={badge.href} aria-label={badge.label} data-n={badge.index} />
      ))}
    </span>
  );
}

/** Columns of leading whitespace (a tab is four, the surface's tab size), so a wrapped line can hang under its own indentation. */
function indentStyle(line: CodeLine): React.CSSProperties | undefined {
  const first = line.tokens[0]?.text ?? "";
  const lead = /^[ \t]*/.exec(first)?.[0] ?? "";
  if (!lead) return undefined;
  const columns = [...lead].reduce((n, c) => n + (c === "\t" ? 4 : 1), 0);
  return { "--eld-indent": `${columns}ch` } as React.CSSProperties;
}

const NO_BADGES: readonly CodeAnnotationBadge[] = [];
const NO_INLINE: readonly InlineDecoration[] = [];

interface RowProps {
  line: CodeLine;
  index: number;
  number: number;
  /** Samples on the hottest line of the file (scales the heat tint). */
  hottest: number;
  props: CodeRowOptions;
}

/** One grid row: `[marks] [number] [prompt] [content]`, plus optional overlays and action. */
function CodeRow({ line, index, number, hottest, props }: RowProps) {
  const { "data-share": share, ...attributes } = rowAttributes(line, number, hottest, props);
  const badges = props.annotations?.length ? props.annotations.filter((annotation) => annotation.line === number) : NO_BADGES;
  const lineInline = props.inline?.length ? props.inline.filter((decoration) => decoration.line === number) : NO_INLINE;
  return (
    <span className={css.line} {...attributes}>
      {props.lineNumbers && props.lineLinks ? <LineNumberLink prefix={props.lineLinks} number={number} label={props.lineLabel?.(number) ?? String(number)} /> : null}
      {line.prompt !== undefined ? (
        // Empty and hidden from AT: its pseudo-elements draw the cwd and glyph.
        <span className={css.prompt} aria-hidden data-prompt={line.prompt} data-cwd={line.cwd} />
      ) : null}
      <span className={css.content} key={props.remountChangedRows ? rowKey(line) : undefined} style={indentStyle(line)}>
        <LineTokens tokens={line.tokens} inline={lineInline} links={props.links ?? true} draw={props.variant === "terminal"} hoverId={props.hoverId} />
        {"\n"}
      </span>
      {/* Empty and hidden: CSS draws the share (the row's name carries it), so it is never copied. */}
      {share ? <span className={css.heat} aria-hidden data-share={share} /> : null}
      {badges.length ? <RowBadges badges={badges} /> : null}
      {props.rowAction?.(line, index)}
    </span>
  );
}

// VT snapshots preserve unchanged row identities. Compare display options as well
// so locale, decorations and callbacks still update when a row's text does not.
const RecordingRow = React.memo(CodeRow, (before, after) => {
  if (before.line !== after.line || before.index !== after.index || before.number !== after.number || before.hottest !== after.hottest) return false;
  const a = before.props, b = after.props;
  const keys = Object.keys(a) as (keyof CodeRowOptions)[];
  return keys.length === Object.keys(b).length && keys.every(key => Object.is(a[key], b[key]));
});

/**
 * One CSS-grid row per line: `[marks] [number] [prompt] [content]`. Gutter
 * glyphs, numbers and prompts are pseudo-elements, so they are never selected
 * or copied and wrapped content keeps a hanging indent. Each row ends with a
 * newline so `textContent` reads as the original text.
 */
export const CodeLines = React.memo(function CodeLines(props: CodeLinesProps) {
  const { lines, overlay, ...rowOptions } = props;
  const { lang, variant = "editor", lineNumbers = false, startLine = 1, decorations, wrap = false, folds } = rowOptions;
  const Row = props.positioned ? RecordingRow : CodeRow;
  const last = startLine + lines.length - 1;
  const marks = lines.some((line) => line.exitCode !== undefined) || !!decorations?.some((d) => MARKED.has(d.kind));
  const hottest = Math.max(0, ...Object.values(props.insights?.profile?.lines ?? {}).map((line) => line.self));
  return (
    <code
      className={lang ? `${css.lines} language-${lang}` : css.lines}
      data-variant={variant}
      data-positioned={props.positioned || undefined}
      data-wrap={wrap || undefined}
      data-marks={marks || undefined}
      data-numbers={lineNumbers || undefined}
      data-overlay={overlay ? true : undefined}
      style={lineNumbers ? ({ "--eld-code-digits": String(last).length } as React.CSSProperties) : undefined}
    >
      {lines.map((line, index) => {
        // Rows are keyed by line number: positional identity (a source line, a screen row).
        const number = line.number ?? startLine + index;
        const fold = folds?.find((candidate) => number >= candidate.start && number <= candidate.end);
        if (!fold) return <Row key={number} line={line} index={index} number={number} hottest={hottest} props={rowOptions} />;
        if (number !== fold.start) return null;
        return (
          <span key={number} className={css.foldRow}>
            <button type="button" className={css.fold} aria-expanded={false} aria-label={fold.label} data-label={fold.label} onClick={fold.onExpand} />
            {"\n"}
          </span>
        );
      })}
      {overlay}
    </code>
  );
});
