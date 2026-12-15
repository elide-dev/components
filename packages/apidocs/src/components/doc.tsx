/** Documentation trees, signatures and code blocks as static markup. */
import { css } from "../styles/classes";
import type { ComponentChildren, JSX } from "preact";
import { annotationLabel } from "../theme";
import { usePage, type PageContext } from "../context";
import { ADMONITION_LABEL, optionalEnd, splitAngles } from "../structure";
import { Callout } from "./callout";
import { highlight } from "../highlight";
import type { Block, Inline, Token, Link, Table, Diagram } from "../model";
import { sanitize } from "../sanitize";
import { sanitizeSvg } from "../import/svg";
import { namespaceSvg } from "../diagram";
import { safeUrl } from "../url";
import { resolve, resolveRef, resolveToken, tokenText } from "../site";
import { layoutSignature } from "../signature";

export function Inlines({ nodes }: { nodes: Inline[] | undefined }) {
  // Static prose can repeat verbatim. Render it once in document order without synthetic IDs.
  const children = [];
  for (const node of nodes ?? []) children.push(<InlineNode node={node} />);
  return <>{children}</>;
}

function InlineNode({ node }: { node: Inline }): JSX.Element {
  const ctx = usePage();
  switch (node.kind) {
    case "text": return <>{node.text}</>;
    case "code": return <code>{node.text}</code>;
    case "emphasis": return <em><Inlines nodes={node.children} /></em>;
    case "strong": return <strong><Inlines nodes={node.children} /></strong>;
    case "break": return <br />;
    case "raw": return <span className={css.raw} dangerouslySetInnerHTML={{ __html: sanitize(node.html) }} />;
    case "strikethrough": return <del><Inlines nodes={node.children} /></del>;
    case "check": return <input type="checkbox" className={css["task-check"]} disabled checked={!!node.checked} aria-label={node.checked ? "Done" : "Not done"} />;
    case "image": {
      // A relative source is a path from the site's root; an unsafe one renders as its alternative text.
      const src = resolve(ctx.site, ctx.page, ".html", undefined, node.src);
      if (!src) return <>{node.alt}</>;
      return <img src={src} alt={node.alt} title={node.title} width={node.width} height={node.height} loading="lazy" decoding="async" />;
    }
    case "link": return <InlineLink node={node} />;
  }
}

function InlineLink({ node }: { node: Link }) {
  const ctx = usePage();
  const short = node.target ? shortLabel(node.children, node.target.id) : undefined;
  const text = short ? [{ kind: "text" as const, text: short }] : node.children;
  const label = node.code ? <code><Inlines nodes={text} /></code> : <Inlines nodes={text} />;
  const href = node.target ? resolveRef(ctx.site, ctx.page, ".html", node.target) : safeUrl(node.url);
  const title = short ? linkText(node.children) : undefined;
  return href ? <a href={href} title={title}>{label}</a> : label;
}

function linkText(nodes: Inline[] | undefined): string {
  return (nodes ?? []).map(n => (n.kind === "text" || n.kind === "code" ? n.text : "")).join("");
}

/**
 * The short form of a link whose text is its target's qualified name, as a Javadoc `{@link com.example.Frontend}`
 * gives when a file cannot import the type: "Frontend", or "Frontend.compile(Request)" for a member, with the
 * parameter types' packages dropped too. Text a writer chose (a label, a simple name) is kept: undefined then.
 */
export function shortLabel(children: Inline[] | undefined, targetId: string): string | undefined {
  const text = linkText(children).trim();
  if (!text || /\s/.test(text.replace(/,\s/g, ","))) return undefined;
  const head = text.split("(")[0]!;
  // Only text that names the target itself: its id, with a member's "#" and a nested type's "$" written as dots.
  if (!head.includes(".") || head !== targetId.split("(")[0]!.replace(/[#$]/g, ".")) return undefined;
  const parts = head.split(".");
  // The package is the run of lowercase segments before the first capitalized one.
  const first = parts.findIndex(part => /^[A-Z]/.test(part));
  if (first <= 0) return undefined;
  const params = text.includes("(") ? text.slice(text.indexOf("(")).replace(/[a-z][\w]*\.(?=[\w.]*[A-Z])/g, "") : "";
  return parts.slice(first).join(".") + params;
}

/** Blocks, with documentation headings shifted below the page's own (offset 1: an h2 in a comment becomes h3). */
export function Blocks({ nodes, offset = 1 }: { nodes: Block[] | undefined; offset?: number }) {
  const children = [];
  for (const node of nodes ?? []) children.push(<BlockNode node={node} offset={offset} />);
  return <>{children}</>;
}

function BlockNode({ node, offset }: { node: Block; offset: number }): JSX.Element {
  const ctx = usePage();
  switch (node.kind) {
    case "paragraph": return <p><Inlines nodes={node.children} /></p>;
    case "list": {
      const items = [];
      for (const item of node.items ?? []) items.push(<li><Blocks nodes={item} offset={offset} /></li>);
      return node.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case "code": return <CodeBlock code={node.text} language={node.language ?? ctx.language} />;
    case "diagram": return <DiagramBlock node={node} />;
    case "admonition":
      return (
        <Callout kind={node.tone} label={node.title?.length ? <Inlines nodes={node.title} /> : ADMONITION_LABEL[node.tone]}>
          <Blocks nodes={node.children} offset={offset + 1} />
        </Callout>
      );
    case "heading": {
      const Tag = `h${Math.min(6, Math.max(2, node.level) + offset)}` as "h3";
      return <Tag className={css["doc-heading"]}><Inlines nodes={node.children} /></Tag>;
    }
    case "quote": return <blockquote><Blocks nodes={node.children} offset={offset} /></blockquote>;
    case "raw": return <div className={css.raw} dangerouslySetInnerHTML={{ __html: sanitize(node.html) }} />;
    case "table": return <DocTable node={node} />;
  }
}

function DiagramBlock({ node }: { node: Diagram }) {
  // A model can come from any producer, so the SVG is checked again here; one that fails shows its source.
  const svg = node.svg === undefined ? undefined : sanitizeSvg(node.svg);
  if (!svg?.ok) return <CodeBlock code={node.source} language={node.language} />;
  return (
    <figure className={css.diagram}>
      <div className={css["diagram-scroll"]} dangerouslySetInnerHTML={{ __html: namespaceSvg(svg.svg) }} />
      {node.title && <figcaption className={css["diagram-caption"]}>{node.title}</figcaption>}
    </figure>
  );
}

function DocTable({ node }: { node: Table }) {
  return (
    <div className={css["table-scroll"]}>
      <table className={css["doc-table"]}>
        {node.caption && node.caption.length > 0 && <caption><Inlines nodes={node.caption} /></caption>}
        {node.head && node.head.length > 0 && (
          <thead>{node.head.map((row, r) => <tr key={r}>{row.map((cell, c) => <th key={c} scope="col"><Cell blocks={cell} /></th>)}</tr>)}</thead>
        )}
        <tbody>{(node.rows ?? []).map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}><Cell blocks={cell} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** A table cell or description: one paragraph renders as its inlines, anything else as blocks. */
export function Cell({ blocks }: { blocks: Block[] | undefined }) {
  if (blocks?.length === 1 && blocks[0]!.kind === "paragraph") return <Inlines nodes={blocks[0]!.children} />;
  return <Blocks nodes={blocks} offset={3} />;
}

export function CodeBlock({ code, language }: { code: string; language: string | undefined }) {
  const { outlined } = usePage();
  return (
    <div className={css["code-block"]}>
      <pre data-lang={language}><code>{highlight(code, language).map((run, i) => run.cls ? <span key={i} className={`hl-${run.cls}`}>{run.text}</span> : run.text)}</code></pre>
      {/* An outlined page leaves the control to the script, which adds it (copyButtons in client/behaviors.tsx). */}
      {!outlined && <CopyButton label="Copy code" />}
    </div>
  );
}

/** A copy button: hidden until the client script shows it, so pages without JavaScript carry no dead control. */
/** A copy button: it copies `text`, or without it the code block or signature it sits in. */
export function CopyButton({ label, text }: { label: string; text?: string }) {
  return <button type="button" className={css.copy} data-copy data-copy-text={text} hidden aria-label={label} title={label}>Copy</button>;
}

/** Tokens as code: types link to their pages, or to external documentation. */
/** `plain` writes type references as text, for places that must hold no links, such as a disclosure's summary. */
/**
 * Tokens as code. A type is a link, or in `plain` text (a member's row, which may hold no links) a span that still
 * shows the type's hover card (client/cards.ts).
 *
 * An `Optional<X>` is about its X: its hover card shows X's documentation under the title `Optional<X>` (`X?` on a
 * Kotlin page). A row (`plain`) on a Kotlin page, or on a Java page when the theme says so (`optionalAsNullable`),
 * writes it as `X?`; the full signature keeps the declared form.
 */
/** `declared` keeps an Optional as declared where `plain` would write it as X? (a row that is also the declaration). */
export function TokenList({ tokens, plain, cardTitle, declared }: { tokens: Token[] | undefined; plain?: boolean; cardTitle?: string; declared?: boolean }) {
  const ctx = usePage();
  const list = splitAngles(tokens);
  const out: ComponentChildren[] = [];
  let title = cardTitle;
  for (let i = 0; i < list.length; i++) {
    const token = list[i]!;
    const hint = token.nullnessSource ? `Non-null by default through ${token.nullnessSource}` : annotationLabel(ctx.theme, token);
    const end = optionalEnd(list, i);
    if (end !== undefined) {
      const optional = optionalToken(ctx, list, i, end, hint, plain, declared);
      out.push(optional.content);
      i = optional.last;
      continue;
    }
    const named = token.kind === "type" ? title : undefined;
    if (token.kind === "type") title = undefined;
    out.push(renderToken(ctx, token, hint, plain, named));
    if (token.kind === "punct" && token.text === "<" && !plain) out.push(<wbr />);
  }
  return <>{out}</>;
}

function optionalToken(ctx: PageContext, list: Token[], i: number, end: number, hint?: string, plain?: boolean, declared?: boolean) {
  const token = list[i]!;
  const inner = list.slice(i + 2, end);
  const kotlin = ctx.language === "kotlin";
  const card = kotlin ? `${tokenText(inner)}?` : tokenText(list.slice(i, end + 1));
  if (plain && !declared && (kotlin || ctx.theme.optionalAsNullable)) {
    return { content: <><TokenList plain tokens={inner} cardTitle={card} />?</>, last: end };
  }
  const head = inner.find(t => t.kind === "type");
  const resolved = resolveToken(ctx.site, ctx.page, ".html", token);
  const cardHref = head && resolveToken(ctx.site, ctx.page, ".html", head);
  const content = <a title={hint} {...(!plain && resolved ? { href: resolved } : {})}
    data-card-href={cardHref ?? (plain ? resolved : undefined)} data-card-title={cardHref ? card : undefined}>{token.text}</a>;
  return { content, last: i };
}

function renderToken(ctx: PageContext, token: Token, hint?: string, plain?: boolean, named?: string) {
  switch (token.kind) {
    case "punct": return hint ? <span title={hint}>{token.text}</span> : token.text;
    case "type":
    case "annotation": {
      // A summary cannot contain a link. Its placeholder anchor still supplies the type's hover card.
      const resolved = resolveToken(ctx.site, ctx.page, ".html", token);
      const outside = plain && resolved && /^[a-z][a-z0-9+.-]*:/i.test(resolved);
      return <a className={token.kind === "annotation" ? css["tk-a"] : undefined} title={hint}
        {...(!plain && resolved ? { href: resolved } : {})} data-card-href={plain && named ? resolved : undefined}
        data-card-title={resolved ? named : undefined} data-href={outside && !named ? resolved : undefined}>{token.text}</a>;
    }
    case "keyword": return <i className={VISIBILITY.has(token.text) ? css.v : undefined}>{token.text}</i>;
    case "name": return <b>{token.text}</b>;
    case "param": return <var>{token.text}</var>;
    default: return <span title={hint} className={TOKEN_CLASS[token.kind]}>{token.text}</span>;
  }
}

const TOKEN_CLASS: Record<string, string> = { typeParam: css["tk-tp"], literal: css["tk-l"] };

const VISIBILITY = new Set(["public", "protected", "private", "internal"]);

/**
 * A declaration's tokens without its "public" modifier, when the theme says every declaration documented is public
 * (`visibility: "public"`): there it says nothing. Listings and member signatures use this; a page's own header keeps
 * the full declaration.
 */
export function withoutImpliedVisibility(tokens: Token[], theme: { visibility?: string }): Token[] {
  if (theme.visibility !== "public") return tokens;
  const out: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token.kind === "keyword" && token.text === "public") {
      if (tokens[i + 1]?.kind === "punct" && /^\s+$/.test(tokens[i + 1]!.text)) i++;
      continue;
    }
    out.push(token);
  }
  return out;
}

/** A declaration signature, laid out over several lines when long, with a copy button. */
export function Signature({ tokens, annotations, large }: { tokens: Token[]; annotations?: Token[][] | undefined; large?: boolean }) {
  const { theme, outlined } = usePage();
  const shown = large ? tokens : withoutImpliedVisibility(tokens, theme);
  return (
    <div className={large ? `${css.sig} ${css["sig-large"]}` : css.sig}>
      <pre><code>
        {(annotations ?? []).map(a => <span key={tokenText(a)} className={css["sig-annotation"]}><TokenList tokens={a} />{"\n"}</span>)}
        <TokenList tokens={layoutSignature(shown)} />
      </code></pre>
      {/* A page's own declaration is its title in code: it has neither a copy button nor selectable text. */}
      {!outlined && <CopyButton label="Copy signature" />}
    </div>
  );
}

export function Badge({ tone, children, title, annotation }: { tone?: string; children: ComponentChildren; title?: string; annotation?: string | undefined }) {
  return <span className={tone ? `${css.badge} badge-${tone}` : css.badge} title={title} data-annotation={annotation}>{children}</span>;
}
