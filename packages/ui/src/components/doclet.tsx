import { docletClasses as css } from "../lib/styles/doclet";
import { kindGlyph } from "@elide-dev/code-core/doclet";
import type {
  AnnotationBadgeProps, NullnessBadgeProps, ApiSignatureProps, ApiMemberProps, ApiLanguage, JvmModuleDescriptorProps,
  JvmArtifactDetailsProps, NativeImageMetadataProps, BuildReportPreviewProps, BuildAttachmentsProps, DocsCatalogSwitcherProps,
} from "@elide-dev/code-core/doclet";
export type {
  AnnotationBadgeProps, NullnessBadgeProps, SignatureToken, ApiSignatureProps, ApiMemberProps, ApiLanguage, JvmModuleDescriptorProps,
  JvmArtifactDetailsProps, NativeImageMetadataProps, BuildReportPreviewProps, BuildAttachmentsProps, CatalogLink, DocsCatalogSwitcherProps,
} from "@elide-dev/code-core/doclet";
import type React from "react";
import { Fragment, type ReactNode, useLayoutEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ChartPie, ChevronRight, CircleAlert, Code, Copy, Download, FileArchive, Link2, SquareCheck, TriangleAlert } from "../lib/icons";
import { useCodeMessages, useMessages } from "../i18n/context";
import { Disclosure } from "../lib/disclosure";
import { KEYWORDS, LEX, PRIMITIVES, signatureParts } from "../lib/declaration";
import { keyed } from "../lib/utils";
import { copyButtonClasses } from "../lib/styles/copy-button";
import { useCopy } from "../lib/use-copy";

export function AnnotationBadge({ label, origin, color }: AnnotationBadgeProps) {
  return <span className={css.docBadge} style={{ color }} title={origin}>
    {label}{origin && <span className={css.srOnly}> ({origin})</span>}
  </span>;
}

export function NullnessBadge({ nullness, source }: NullnessBadgeProps) {
  // Nullable is the case a caller has to handle, so it alone takes the caution color. Non-null is the quiet default.
  const nullable = nullness.toLowerCase() === "nullable";
  return <span className={css.docNullness} data-nullable={nullable || undefined} title={source}>
    {nullness}{source && <span className={css.srOnly}> ({source})</span>}
  </span>;
}

/** One mark for every language: its short name in the same tile, never a vendor logo. */
const LANGUAGES: Record<ApiLanguage, readonly [mark: string, name: string]> = {
  jvm: ["JVM", "JVM (Java, Kotlin)"], java: ["Java", "Java"], kotlin: ["Kt", "Kotlin"],
  javascript: ["JS", "JavaScript"], typescript: ["TS", "TypeScript"], python: ["Py", "Python"],
};

export function LanguageMark({ language }: { language: ApiLanguage }) {
  const [mark, name] = LANGUAGES[language] ?? [language, language];
  return <span className={css.docLanguageMark} data-language={language} title={name}>
    <span aria-hidden>{mark}</span><span className={css.srOnly}>{name}</span>
  </span>;
}

export function ApiKindGlyph({ kind }: { kind: string }) {
  const { key, glyph, tone } = kindGlyph(kind);
  return <span title={kind} className={css.docGlyph} style={{ color: "var(--eld-kind-" + tone + ")" }}>
    {key === "exception" ? (
      <svg aria-hidden width="1.1em" height="1.1em" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={0.5} strokeLinejoin="round">
        <path d="M14.5 1.5 3.5 13.5h7.5L9 22.5l11.5-12.5H13z" />
      </svg>
    ) : <span aria-hidden>{glyph}</span>}
    <span className={css.srOnly}>{kind}</span>
  </span>;
}

export function ApiSignature({ tokens, compact }: ApiSignatureProps) {
  return <Signature parts={keyed(tokens, tokenKey)} compact={compact} />;
}

type Token = ApiSignatureProps["tokens"][number];
const tokenKey = (token: Token) => `${token.kind}:${token.text}`;

type Part = { item: Token; key: string };

/** The last part of a kind; the website's library target predates `findLast`. */
function lastOf(parts: readonly Part[], kind: string): Part | undefined {
  for (let index = parts.length - 1; index >= 0; index--) if (parts[index]!.item.kind === kind) return parts[index];
  return undefined;
}

/** Where a link leads, for its tooltip: the site of an outside reference, nothing for a page of this one. */
function linkHost(href: string) {
  try { return /^https?:/.test(href) ? new URL(href).hostname.replace(/^www\./, "") : undefined; } catch { return undefined; }
}

function renderToken({ item: t, key }: Part, compact?: boolean, links = true) {
  if (compact && t.hiddenInSummary) return null;
  // A token can carry the space or line break that follows it. Keep that outside the link so only the name is marked.
  if (!compact && links && t.href) {
    const name = t.text.trim(), at = t.text.indexOf(name);
    return <Fragment key={key}>{t.text.slice(0, at)}<a data-token={t.kind} href={t.href} title={linkHost(t.href)}>{name}</a>{t.text.slice(at + name.length)}</Fragment>;
  }
  // Spaces and punctuation inherit the surrounding code style.
  if (t.kind === "punct") return t.text;
  // A constant is colored as what it is: quoted text as a string, anything else as a number or name.
  const literal = t.kind === "literal" ? (/^["'`]/.test(t.text) ? "string" : "value") : undefined;
  return <span key={key} data-token={t.kind} data-literal={literal}>{t.text}</span>;
}

/** Longer than this and a declaration is stacked before it is measured, so server output is already readable. */
const STACK_AT = 72;
/** Characters a collapsed declaration may take before it is measured. */
const SUMMARY_AT = 44;
/** Characters the fold mark and its space take. */
const FOLD_MARK = 4;
/** What precedes the name folds away once it is longer than this and the declaration is stacked. */
const FOLD_AT = 24;
const textOf = (parts: readonly Part[]) => parts.reduce((text, p) => text + p.item.text, "");

type SignatureLayout = NonNullable<ReturnType<typeof signatureParts<Part>>>;

/**
 * Where the name starts in what leads up to the list. A qualifier such as `fs/promises.` belongs with the name: it is
 * never folded, and a collapsed row leaves it to the page's heading.
 */
function nameStart(layout: SignatureLayout | undefined) {
  if (!layout) return -1;
  let at = layout.lead.findIndex(p => p.item.kind === "name");
  while (at > 0 && (layout.lead[at - 1]!.item.kind === "namespace" || /^[./:]+$/.test(layout.lead[at - 1]!.item.text))) at--;
  return at;
}

/** Characters a collapsed declaration may take in its row, measured from the name's own width. */
function useSummaryBudget(code: React.RefObject<HTMLElement | null>, active: boolean, params: number | undefined) {
  const [budget, setBudget] = useState(SUMMARY_AT);
  useLayoutEffect(() => {
    const el = code.current, row = el?.closest("summary") ?? el?.parentElement;
    if (!el || !row || !active || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const name = el.querySelector<HTMLElement>("[data-token=name]");
      const ch = name && name.offsetWidth / Math.max(1, name.textContent.length);
      // A description beside the declaration keeps a share of the row.
      if (ch && row.clientWidth) setBudget(Math.floor((row.clientWidth - 56) * (row.querySelector("[data-brief]") ? 0.7 : 1) / ch));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    measure();
    return () => observer.disconnect();
  }, [code, active, params]);
  return budget;
}

/**
 * Three layouts, tried in order: the whole declaration on one line, the same line with the prefix folded into a
 * mark, and one parameter per line. Never a size change, never a ragged wrap. `tight` says the first stacked line
 * still does not fit beside the actions.
 */
function useLineFit(code: React.RefObject<HTMLElement | null>, layout: SignatureLayout | undefined, active: boolean, length: number, prefixLength: number) {
  const [mode, setMode] = useState<"line" | "folded" | "stacked">(length > STACK_AT ? "stacked" : "line");
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const el = code.current;
    if (!el || !layout || !active || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      // The face is monospaced, so the closing parenthesis gives the width of every character.
      const tail = el.querySelector<HTMLElement>("[data-part=tail]");
      const ch = tail && tail.offsetWidth / Math.max(1, tail.textContent.length);
      // The actions float beside the first line, so a one-line declaration has that much less room.
      const side = el.closest("header")?.querySelector<HTMLElement>("[data-side]");
      // An inline element reports no width of its own, so the room is its block container's.
      const room = (el.parentElement ?? el).clientWidth;
      if (!ch || !room) return;
      const fits = (chars: number) => chars * ch <= room - (side ? side.offsetWidth + 28 : 0);
      setMode(fits(length) ? "line" : prefixLength > FOLD_MARK && fits(length - prefixLength + FOLD_MARK) ? "folded" : "stacked");
      // Stacked in a narrow place, the first line may still not fit beside the actions. Then the prefix folds too.
      setTight(!fits(textOf(layout.lead).length));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [code, layout, active, length, prefixLength]);
  return { mode, tight };
}

/** What a collapsed member shows: its name and as many parameter names as fit, all, then two, then one, then none. */
function summarize(layout: SignatureLayout, prefixLength: number, budget: number) {
  const name = layout.lead.find(p => p.item.kind === "name")?.item.text.trim() ?? "";
  const written = layout.params.map(group => textOf(group).replace(/,\s*$/, "").trim());
  const names = layout.params.map((group, i) => (lastOf(group, "param") ?? lastOf(group, "type"))?.item.text.trim()
    ?? written[i]!.replace(/^[[\]\s]+|[[\]\s]+$/g, ""));
  // Whatever is left out stands as a mark that opens what it replaced: one before the name for the rest of the
  // declaration, one in the list for the parameters as written.
  const rest = prefixLength > 0 || layout.tail.length > 1;
  const fits = (shown: string[]) => (rest ? FOLD_MARK : 0) + name.length + 2 + shown.join(", ").length + FOLD_MARK + 1 <= budget;
  const shown = [names, names.slice(0, 2), names.slice(0, 1)].find(fits) ?? [];
  const abbreviated = shown.length < names.length || written.some((text, i) => text !== names[i]);
  return { name, names, shown, rest, abbreviated };
}

// The row is itself the toggle, so a mark here is a pointer aid with nothing to focus: opening the member shows the
// same text in full, with its links.
function SummaryMark({ full, where }: { full: readonly Part[]; where: string }) {
  return (
    <span data-part="prefix" data-mark={where}>
      <span data-fold aria-hidden>[…]</span>
      <span data-full aria-hidden>{full.map(part => renderToken(part, false, false))}</span>
    </span>
  );
}

function CompactSignature({ code, parts, layout, prefixLength, budget }: {
  code: React.RefObject<HTMLElement | null>; parts: readonly Part[]; layout: SignatureLayout; prefixLength: number; budget: number;
}) {
  const { name, names, shown, rest, abbreviated } = summarize(layout, prefixLength, budget);
  return <code ref={code} dir="ltr" className={css.docSignature} data-compact data-folded>
    {rest && <SummaryMark full={parts} where="rest" />}
    <span data-token="name">{name}</span>(
    {shown.map((param, i) => <Fragment key={param}>{i > 0 && ", "}<span data-token="param">{param}</span></Fragment>)}
    {abbreviated && <>{shown.length > 0 && (shown.length < names.length ? ", " : " ")}<SummaryMark full={layout.params.flat()} where="list" /></>}
    )
  </code>;
}

function FullSignature({ code, layout, nameAt: at, prefixLength, mode, tight }: {
  code: React.RefObject<HTMLElement | null>; layout: SignatureLayout; nameAt: number; prefixLength: number;
  mode: ReturnType<typeof useLineFit>["mode"]; tight: boolean;
}) {
  // Annotations, modifiers and a return type come before the name in some languages. When the declaration is already
  // long they fold into a mark that opens on hover or focus, so the name is the first thing read.
  const stacked = mode === "stacked";
  const prefix = layout.lead.slice(0, at), folded = mode === "folded" || (stacked && (prefixLength > FOLD_AT || (tight && prefixLength > FOLD_MARK)));
  return <code ref={code} dir="ltr" className={css.docSignature} data-stacked={stacked || undefined} data-folded={folded || undefined}>
    <span data-part="lead">
      {prefix.length > 0 && <span data-part="prefix" tabIndex={folded ? 0 : undefined}>
        {folded && <span data-fold aria-hidden>[…]</span>}
        <span data-full>{prefix.map(part => renderToken(part))}</span>
      </span>}
      {layout.lead.slice(at).map(part => renderToken(part))}
    </span>
    <span data-part="params">{layout.params.map(group => <span key={group[0]!.key} data-part="param">{group.map(part => renderToken(part))}</span>)}</span>
    <span data-part="tail">{renderToken(layout.tail[0]!)}</span>
    {/* What follows the list, such as a throws clause or a return type, takes its own line when stacked. */}
    {layout.tail.length > 1 && <span data-part="after">{layout.tail.slice(1).map(part => renderToken(part))}</span>}
  </code>;
}

function Signature({ parts, compact }: { parts: Part[]; compact?: boolean | undefined }) {
  const layout = useMemo(() => signatureParts(parts), [parts]);
  const code = useRef<HTMLElement>(null);
  const length = textOf(parts).length;
  // What comes before the name: annotations, modifiers, and in some languages the return type.
  const nameAt = useMemo(() => nameStart(layout), [layout]);
  const prefixLength = layout ? textOf(layout.lead.slice(0, nameAt)).trim().length : 0;
  const budget = useSummaryBudget(code, Boolean(compact && layout), layout?.params.length);
  const { mode, tight } = useLineFit(code, layout, !compact, length, prefixLength);
  if (compact && layout) return <CompactSignature code={code} parts={parts} layout={layout} prefixLength={prefixLength} budget={budget} />;
  if (!layout) return <code dir="ltr" className={css.docSignature} data-compact={compact || undefined}>{parts.map(part => renderToken(part, compact))}</code>;
  return <FullSignature code={code} layout={layout} nameAt={nameAt} prefixLength={prefixLength} mode={mode} tight={tight} />;
}

// Member actions display text only. Build the clipboard string on demand.
function SignatureCopy({ tokens }: Pick<ApiSignatureProps, "tokens">) {
  const { codeBlock } = useCodeMessages();
  const { copied, copy } = useCopy();
  return <button type="button" className={`${copyButtonClasses.base} ${copyButtonClasses.padding} ${copyButtonClasses.tone} ${css.copyButton}`}
    onClick={event => copy(event.currentTarget, tokens.map(t => t.text).join(""))}>
    <Copy aria-hidden size={12} />{copied ? codeBlock.copied : codeBlock.copy}
  </button>;
}

// Words that are code wherever they appear: the absent values, and anything written as a call.
const INLINE_CODE = /`[^`\n]+`|(?<![-\w])(?:null|None|undefined|nil|NaN|True|False)(?![-\w])|\b[A-Za-z_]\w*=[\w.'"]+|\b[A-Za-z_][\w.]*\([\w.,<>[\] ]*\)/g;

/** Member prose arrives as plain text. Code named in it is set in the code face so it reads as a value, not a word. */
function prose(text: string | undefined) {
  if (!text) return text;
  const out: ReactNode[] = [];
  let at = 0;
  for (const match of text.matchAll(INLINE_CODE)) {
    if (match.index > at) out.push(text.slice(at, match.index));
    // Backticks mark code explicitly, as in Markdown; they are not shown.
    const code = match[0].startsWith("`") ? match[0].slice(1, -1) : match[0];
    out.push(<code key={match.index} className={css.docInline}>{code}</code>);
    at = match.index + match[0].length;
  }
  if (!out.length) return text;
  if (at < text.length) out.push(text.slice(at));
  return out;
}


/** Reads a type written as plain text: every name in it is a type, so each can be colored and linked. */
function typeTokens(text: string): Token[] {
  const tokens: Token[] = [];
  // A qualified name such as `java.util.List` is one type, so it is colored and linked as one.
  const lex = new RegExp(LEX.source.replace("([A-Za-z_$][\\w$]*)", "([A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)*)"), "y");
  for (let at = 0, match; at < text.length && (lex.lastIndex = at, match = lex.exec(text)); at += match[0].length) {
    const [raw, , annotation, quoted, number, word] = match;
    tokens.push({ kind: annotation ? "annotation" : quoted || number ? "literal" : !word ? "punct" : KEYWORDS.has(word) && !PRIMITIVES.has(word) ? "keyword" : "type", text: raw });
  }
  return tokens;
}

const MDN = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/";
const NODE = "https://nodejs.org/api/";
const PYTHON = "https://docs.python.org/3/library/";
const fromEntries = (base: string, names: string, suffix = "") => Object.fromEntries(names.split(" ").map(name => [name, base + name + suffix]));
const JAVASCRIPT_TYPES: Record<string, string> = {
  ...fromEntries(MDN, "Object Function Array Promise Error TypeError RangeError Date Map Set WeakMap WeakSet RegExp Symbol BigInt ArrayBuffer SharedArrayBuffer DataView Uint8Array Iterator AsyncIterator"),
  string: MDN + "String", number: MDN + "Number", boolean: MDN + "Boolean", bigint: MDN + "BigInt", symbol: MDN + "Symbol",
  Buffer: NODE + "buffer.html#class-buffer", URL: NODE + "url.html#class-url", URLSearchParams: NODE + "url.html#class-urlsearchparams",
  AbortSignal: NODE + "globals.html#class-abortsignal", AbortController: NODE + "globals.html#class-abortcontroller",
  EventEmitter: NODE + "events.html#class-eventemitter", FileHandle: NODE + "fs.html#class-filehandle",
};
const PYTHON_TYPES: Record<string, string> = {
  ...fromEntries(PYTHON + "stdtypes.html#", "str bytes bytearray list dict tuple set frozenset range memoryview"),
  ...fromEntries(PYTHON + "functions.html#", "int float bool complex object"),
  ...fromEntries(PYTHON + "exceptions.html#", "Exception OSError ValueError TypeError KeyError IndexError TimeoutError FileNotFoundError PermissionError RuntimeError NotImplementedError"),
  Path: PYTHON + "pathlib.html#pathlib.Path", Any: PYTHON + "typing.html#typing.Any", Callable: PYTHON + "collections.abc.html#collections.abc.Callable",
  Iterable: PYTHON + "collections.abc.html#collections.abc.Iterable", Awaitable: PYTHON + "collections.abc.html#collections.abc.Awaitable",
};
const KNOWN_TYPES: Partial<Record<ApiLanguage, Record<string, string>>> = { javascript: JAVASCRIPT_TYPES, typescript: JAVASCRIPT_TYPES, python: PYTHON_TYPES };

/** Gives each type its documentation address: the caller's own first, then the language's standard reference. */
function linkTypes<T extends Token>(tokens: readonly T[], language: ApiLanguage | undefined, typeLinks: Readonly<Record<string, string>> | undefined): T[] {
  const known = language && KNOWN_TYPES[language];
  return tokens.map(token => {
    if (token.kind !== "type" || token.href) return token;
    const name = token.text.trim(), href = typeLinks && Object.hasOwn(typeLinks, name) ? typeLinks[name] : known && Object.hasOwn(known, name) ? known[name] : undefined;
    return href ? { ...token, href } : token;
  });
}

function hostedOnGitHub(href: string) {
  try { return /(^|\.)github\.com$/.test(new URL(href, "https://local.invalid").hostname); } catch { return false; }
}

/** The GitHub mark, from Octicons (MIT). Used only on links to GitHub. */
function GitHubMark() {
  return <svg aria-hidden width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
    <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
  </svg>;
}

export function ApiMember(props: ApiMemberProps) {
  return <ApiMemberView {...props} />;
}

type MemberFact = Omit<ApiMemberProps["facts"][number], "value"> & {
  /** What is said about it. Plain text has the code it names set in the code face. */
  value?: ReactNode;
  /** Marks placed after the type. */
  badges?: ReactNode;
};

export type ApiMemberBodyProps = Omit<ApiMemberProps, "anchor" | "defaultOpen" | "bordered" | "description" | "facts"> & {
  /** Omit when the member has no address of its own on the page. */
  anchor?: string | undefined;
  /** Accessible name of the link to the member. Defaults to the anchor. */
  anchorLabel?: string | undefined;
  description?: ReactNode;
  facts: readonly MemberFact[];
  /** Drawn in place of the declaration when it cannot be given as tokens. */
  heading?: ReactNode;
  /** Extra controls, placed before the copy button. */
  actions?: ReactNode;
  /** Shown first in the tags row, and at the end of the collapsed row, such as a support status. */
  tags?: ReactNode;
  /** Shown after everything said about the member, such as an example. */
  children?: ReactNode;
};

export type ApiMemberViewProps = ApiMemberBodyProps & Pick<ApiMemberProps, "defaultOpen" | "bordered"> & { className?: string | undefined }
  & Omit<React.HTMLAttributes<HTMLElement>, keyof ApiMemberBodyProps | "id">;

/** A member as a row that opens: the collapsed row names it, the body says everything else. */
export function ApiMemberView({ defaultOpen, bordered, className, anchor, anchorLabel, tokens: given, description, annotations, facts, notes, source,
  upstream, typeLinks, deprecation, since, seeAlso, language, heading, actions, tags, children, ...rest }: ApiMemberViewProps) {
  const member = { anchor, anchorLabel, tokens: given, description, annotations, facts, notes, source, upstream, typeLinks, deprecation, since, seeAlso,
    language, heading, actions, tags, children };
  const tokens = useMemo(() => linkTypes(member.tokens, member.language, member.typeLinks), [member.tokens, member.language, member.typeLinks]);
  // A heading supplied as content is drawn once: in the row while closed, in the body once open.
  const [open, setOpen] = useState(!!defaultOpen);
  return <details {...rest} open={defaultOpen} onToggle={event => { setOpen(event.currentTarget.open); rest.onToggle?.(event); }} className={className ? `${css.docMember} ${className}` : css.docMember}
    data-bordered={bordered || undefined} data-deprecated={deprecation ? "" : undefined}>
    <summary>
      <ChevronRight aria-hidden size={14} />
      {heading ? !open && <code dir="ltr" className={css.docSignature} data-compact>{heading}</code> : <Signature parts={keyed(tokens, tokenKey)} compact />}
      {typeof description === "string" && description && <span className={css.docBrief} data-brief>{prose(description)}</span>}
      {(tags || notes?.length) ? <span className={css.summaryEnd}>
        {tags}{notes?.length ? <CircleAlert aria-hidden size={14} className={css.noteMark} /> : null}
      </span> : null}
    </summary>
    <ApiMemberBody {...member} tokens={tokens} />
  </details>;
}

const rich = (value: ReactNode) => typeof value === "string" ? prose(value) : value;

type MemberProps = ApiMemberBodyProps;

/** Upstream reference, source, anchor and copy, floated at the member's top corner. */
function MemberActions({ anchor, anchorLabel, source, upstream, actions, copy }: Pick<MemberProps, "anchor" | "anchorLabel" | "source" | "upstream" | "actions"> & {
  copy: ApiSignatureProps["tokens"] | undefined;
}) {
  return (
        <span className={css.apiMemberActions}>
          {/* Source is an icon alone: GitHub's mark when that is where it goes. The label is its name and tooltip. */}
          {/* The reference this API follows is named, since that is what tells Node.js from Python at a glance. */}
          {upstream && <a className={css.apiMemberAnchor} href={upstream.href} title={linkHost(upstream.href)}>
            {upstream.label}<ArrowUpRight aria-hidden size={12} />
          </a>}
          {source && <a className={css.apiMemberAnchor} href={source.href} title={source.label}>
            {hostedOnGitHub(source.href) ? <GitHubMark /> : <ArrowUpRight aria-hidden size={13} />}
            <span className={css.srOnly}>{source.label}</span>
          </a>}
          {anchor && <a className={css.apiMemberAnchor} href={"#" + encodeURIComponent(anchor)} aria-label={anchorLabel ?? anchor} title={anchor}>
            <Link2 aria-hidden size={12} /><span aria-hidden>#</span>
          </a>}
          {actions}
          {copy && <SignatureCopy tokens={copy} />}
        </span>
  );
}

/** Tags sit on their own row at the body's edge, with everything else said about the member. */
function MemberTags({ tags, annotations, since, language }: Pick<MemberProps, "tags" | "annotations" | "since" | "language">) {
  if (!tags && annotations.length === 0 && !since && !language) return null;
  return (
      <div className={css.apiMemberLayout}>
        {tags}
        {keyed(annotations, a => `${a.origin}:${a.label}`).map(({ item: a, key }) => <AnnotationBadge key={key} {...a} />)}
        {(language || since) && <span className={css.apiMemberMeta}>
          {since && <span className={css.apiMemberSince}>{since}</span>}
          {language && <LanguageMark language={language} />}
        </span>}
      </div>
  );
}

type Fact = MemberProps["facts"][number];
type Note = NonNullable<MemberProps["notes"]>[number];

function FactRow({ fact: f, continues, types }: { fact: Fact; continues: boolean; types: (text: string) => ReactNode }) {
  return <div className={css.docFact} data-continues={continues || undefined}>
    {/* One label per run of facts: the column stays aligned and the label is not repeated. */}
    <strong className={css.apiMemberTitle}>{!continues && f.label}</strong>
    <div>{f.name && <code className={css.code}>{f.name}</code>}
      {f.type && <code dir="ltr" className={css.factType}>{types(f.type)}</code>}
      {f.defaultValue && <code className={css.factDefault}>= {f.defaultValue}</code>}
      {f.nullness && <NullnessBadge nullness={f.nullness} source={f.source} />}
      {f.marks?.map(mark => <span key={mark} className={css.docNullness}>{mark}</span>)}{f.badges}</div>
    <span>{rich(f.value)}</span>
  </div>;
}

const noteIcons = { implSpec: SquareCheck, implNote: Code, warning: TriangleAlert } as const;

function NoteRow({ note }: { note: Note }) {
  const Icon = noteIcons[note.kind as keyof typeof noteIcons] ?? CircleAlert;
  return (
    <div role="note" className={css.docNote} data-kind={note.kind}>
      <strong><Icon size={13} aria-hidden />{note.title}</strong>
      <p>{prose(note.text)}</p>
    </div>
  );
}

/** Described references read as rows, like parameters. A bare list of names stays one wrapping line. */
function SeeAlso({ seeAlso }: { seeAlso: MemberProps["seeAlso"] }) {
  if (!seeAlso?.links.length) return null;
  if (seeAlso.links.some(link => link.description)) {
    return seeAlso.links.map((link, i) => (
      <div key={link.href} className={css.docFact} data-continues={i > 0 || undefined} data-see>
        <strong className={css.apiMemberTitle}>{i === 0 && seeAlso.label}</strong>
        <div className={css.seeAlsoRow}><a className={css.seeAlsoLink} href={link.href}>{link.label}</a></div>
        <span>{prose(link.description)}</span>
      </div>
    ));
  }
  return <div className={css.docFact} data-see>
    <strong className={css.apiMemberTitle}>{seeAlso.label}</strong>
    <div className={css.seeAlso}>{seeAlso.links.map((link, i) => <Fragment key={link.href}>{i > 0 && ", "}<a className={css.seeAlsoLink} href={link.href}>{link.label}</a></Fragment>)}</div>
  </div>;
}

/** One grid for everything said about the member: the first column names the kind of statement, the rest states it. */
function MemberFacts({ deprecation, facts, notes, seeAlso, types }: Pick<MemberProps, "deprecation" | "facts" | "notes" | "seeAlso"> & {
  types: (text: string) => ReactNode;
}) {
  if (!deprecation && facts.length === 0 && !notes?.length && !seeAlso?.links.length) return null;
  return (
      <div className={css.docFacts}>
        {deprecation && <div role="note" className={css.docNote} data-kind="deprecated">
          <strong><TriangleAlert size={13} aria-hidden />{deprecation.title}</strong>
          <p>{deprecation.since && <span className={css.apiMemberSince}>{deprecation.since} · </span>}{prose(deprecation.text)}</p>
        </div>}
        {keyed(facts, f => `${f.label}:${f.name ?? f.type ?? (typeof f.value === "string" ? f.value : "")}`).map(({ item: f, key }, i) =>
          <FactRow key={key} fact={f} continues={facts[i - 1]?.label === f.label} types={types} />)}
        {notes && keyed(notes, note => `${note.kind}:${note.text}`).map(({ item: note, key }) => <NoteRow key={key} note={note} />)}
        <SeeAlso seeAlso={seeAlso} />
      </div>
  );
}

/**
 * Everything a member says once it is open: the declaration as its heading, tags, and one grid of statements.
 * Shared by every view of a declaration so they read the same. Place it inside an element with the member class.
 */
export function ApiMemberBody({ anchor, anchorLabel, tokens: given, description, annotations, facts, notes, source, upstream, typeLinks, deprecation, since, seeAlso, language, heading, actions, tags, children }: ApiMemberBodyProps) {
  const tokens = useMemo(() => linkTypes(given, language, typeLinks), [given, language, typeLinks]);
  const parts = useMemo(() => keyed(tokens, tokenKey), [tokens]);
  const types = (text: string) => keyed(linkTypes(typeTokens(text), language, typeLinks), tokenKey).map(part => renderToken(part));
  return (
    <div id={anchor} className={css.docBody}>
      {/* The declaration is the member's heading: what it is, how it is marked, and the two things to take away. */}
      <header className={css.apiMemberHead}>
        {/* The actions float at the top corner so the declaration's later lines can use the full width. */}
        <span className={css.apiMemberSide} data-side>
        <MemberActions anchor={anchor} anchorLabel={anchorLabel} source={source} upstream={upstream} actions={actions} copy={heading ? undefined : tokens} />
        </span>
        <div className={css.apiMemberIdentity}>
          {heading ? <code dir="ltr" className={css.docSignature}>{heading}</code> : <Signature parts={parts} />}
        </div>
      </header>
      {/* Tags sit on their own row at the body's edge, with everything else said about the member. */}
      <MemberTags tags={tags} annotations={annotations} since={since} language={language} />
      {description && <p className={css.docLead}>{rich(description)}</p>}
      {/* One grid for everything said about the member: the first column names the kind of statement, the rest states it. */}
      <MemberFacts deprecation={deprecation} facts={facts} notes={notes} seeAlso={seeAlso} types={types} />
      {children}
    </div>
  );
}

const directives = ["requires", "exports", "opens", "uses", "provides"] as const;

export function JvmModuleDescriptor(props: JvmModuleDescriptorProps) {
  return <Disclosure className={css.docModule} summary={<code>{props.open && "open module "}{props.name}{props.version && "@" + props.version}
      {props.release && " · Java " + props.release}</code>}>
    {props.mainClass && <p><code>{`Main-Class: ${props.mainClass}`}</code></p>}
    <dl>{directives.map(key => props[key]?.length ? <div key={key}>
      <dt>{key}</dt><dd><ul>{props[key].map(s => <li key={s}><code>{s}</code></li>)}</ul></dd>
    </div> : null)}</dl>
  </Disclosure>;
}

// The section names follow GraalVM, the Java module system and the JAR specification.
const jvmSections = { nativeImage: "Native Image", jpms: "JPMS", multiRelease: "Multi-release JAR" };
export function JvmArtifactDetails({
  name, format, modules, releases, multiRelease, bytecode, nativeSources, labels = jvmSections,
}: JvmArtifactDetailsProps) {
  return <section className={css.docBuild}>
    <h2><code>{name}</code> <small>{format} {bytecode}</small></h2>
    {!!nativeSources?.length && <div className={css.docPanel}>
      <h3>{labels.nativeImage}</h3>
      <ul>{nativeSources.map(item => <li key={item.href}><a href={item.href}><code>{item.label}</code></a></li>)}</ul>
    </div>}
    {!!modules.length && <div className={css.docPanel}><h3>{labels.jpms}</h3>
      {modules.map(m => <JvmModuleDescriptor key={`${m.name}:${m.version}:${m.release}`} {...m} />)}
    </div>}
    {(multiRelease || releases.length > 0) && <div className={css.docPanel}>
      <h3>{labels.multiRelease}</h3>
      <code>{`Multi-Release: ${!!multiRelease}`}</code>
      <ul>{releases.map(n => <li key={n}><code>{`META-INF/versions/${n}/`}</code></li>)}</ul>
    </div>}
  </section>;
}

export function NativeImageMetadata({ name, entries, artifact, properties }: NativeImageMetadataProps) {
  const groups = new Map<string, typeof entries[number][]>();
  for (const entry of entries) {
    if (!groups.has(entry.category)) groups.set(entry.category, []);
    groups.get(entry.category)!.push(entry);
  }
  return <section className={css.docBuild}><h2><code>{name}</code></h2>
    {artifact && <a className={css.nativeImageMetadataLink} href={artifact.href}>{artifact.label}</a>}
    {properties && <dl>{Object.entries(properties).map(([key, value]) =>
      <div key={key}><dt><code>{key}</code></dt><dd><code>{value}</code></dd></div>)}</dl>}
    {Array.from(groups, ([category, items]) => <div className={css.docPanel} key={category}>
      <h3>{category} <small>({items.length})</small></h3>
      <ul>{keyed(items, e => `${e.name}:${e.details ?? ""}`).map(({ item: e, key }) => {
        const label = e.href ? <a href={e.href}><code>{e.name}</code></a> : <code>{e.name}</code>;
        return <li key={key}>{e.details ? <Disclosure summary={<code>{e.name}</code>}>
          {e.href && label}
          <pre tabIndex={0}>{e.details}</pre>
        </Disclosure> : label}</li>;
      })}</ul>
    </div>)}
  </section>;
}

export function BuildReportPreview({ title, src, previewLabel, openLabel, subtitle, metrics }: BuildReportPreviewProps) {
  const [loaded, setLoaded] = useState(false);
  const totals = metrics?.filter(m => m.percentage == null);
  const segments = metrics?.filter(m => m.percentage != null);
  return <section className={css.docReport}>
    <header>
      <ChartPie size={20} aria-hidden />
      <div><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</div>
      <a href={src} target="_blank" rel="noopener noreferrer">{openLabel}<ArrowUpRight aria-hidden size={15} /></a>
    </header>
    {!!totals?.length && <dl className={css.docMetrics}>{totals.map(m =>
      <div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}</dl>}
    {!!segments?.length && <div className={css.docDistribution}>
      <div aria-hidden>{segments.map(m => <span key={m.label} style={{ flexGrow: Math.max(0, m.percentage!) }} />)}</div>
      <dl>{segments.map(m => <div key={m.label}><dt>{m.label}</dt><dd>{m.value} ({m.percentage}%)</dd></div>)}</dl>
    </div>}
    <details onToggle={event => { if (event.currentTarget.open) setLoaded(true); }}>
      <summary><ChevronRight aria-hidden size={15} />{previewLabel}</summary>
      {loaded && <iframe title={title} src={src} sandbox="allow-scripts" referrerPolicy="no-referrer" />}
    </details>
  </section>;
}

export function BuildAttachments({ attachments }: BuildAttachmentsProps) {
  return <ul className={css.docFiles}>{attachments.map(a => <li key={a.file}>
    <a href={a.file} download>
      <FileArchive size={18} aria-hidden />
      <span><strong>{a.kind}</strong><code>{a.name}</code></span>
      <Download size={16} aria-hidden />
    </a>
    {a.summary && <dl className={css.docMetrics}>{Object.entries(a.summary).map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    {a.report && <BuildReportPreview {...a.report} />}
  </li>)}</ul>;
}

/** A version reads as code ("1.6.3", "v2"); a channel or a module name reads as a word. */
const VERSION = /^v?\d/;

/**
 * Where the reader is in a catalog, and where else they can go: one labelled segment per axis, the current choice
 * filled. It stays open because it is small and the current version is worth seeing on every page.
 */
export function DocsCatalogSwitcher({ label, versions, modules, currentVersion, currentModule }: DocsCatalogSwitcherProps) {
  const { catalogSwitcher: m } = useMessages();
  const id = useId();
  const groups = [
    { key: "versions", name: m.versions, items: versions, current: currentVersion },
    { key: "modules", name: m.modules, items: modules, current: currentModule },
  ].filter(group => group.items.length);
  return <nav className={css.docSwitcher} aria-label={label}>
    {groups.map(group => <div className={css.docSwitcherGroup} key={group.key}>
      <span className={css.docSwitcherName} id={id + group.key}>{group.name}</span>
      <ul className={css.docSwitcherSegment} aria-labelledby={id + group.key}>{group.items.map(item =>
        <li key={item.href + item.label}>
          <a className={css.docSwitcherLink} href={item.href} aria-current={item.href === group.current ? "page" : undefined}
            data-code={VERSION.test(item.label) || undefined}>{item.label}</a>
        </li>)}</ul>
    </div>)}
  </nav>;
}

export { DocsCatalogSearch, type DocsCatalogSearchProps } from "./doclet-search";
