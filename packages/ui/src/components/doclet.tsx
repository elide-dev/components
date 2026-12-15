import { docletClasses as css } from "../lib/styles/doclet";
import { kindGlyph } from "@elide-dev/code-core/doclet";
import type {
  AnnotationBadgeProps, NullnessBadgeProps, ApiSignatureProps, ApiMemberProps, JvmModuleDescriptorProps,
  JvmArtifactDetailsProps, NativeImageMetadataProps, BuildReportPreviewProps, BuildAttachmentsProps, DocsCatalogSwitcherProps,
} from "@elide-dev/code-core/doclet";
export type {
  AnnotationBadgeProps, NullnessBadgeProps, SignatureToken, ApiSignatureProps, ApiMemberProps, JvmModuleDescriptorProps,
  JvmArtifactDetailsProps, NativeImageMetadataProps, BuildReportPreviewProps, BuildAttachmentsProps, CatalogLink, DocsCatalogSwitcherProps,
} from "@elide-dev/code-core/doclet";
import { useState } from "react";
import { ArrowUpRight, ChartPie, ChevronRight, CircleAlert, Code, Download, FileArchive, SquareCheck } from "lucide-react";
import { useCodeMessages } from "../i18n/context";
import { keyed } from "../lib/utils";
import { copyButtonClasses } from "../lib/styles/copy-button";
import { useCopy } from "../lib/use-copy";

export function AnnotationBadge({ label, origin, color }: AnnotationBadgeProps) {
  return <span className={css.docBadge} style={{ color }} title={origin}>
    {label}{origin && <span className={css.srOnly}> ({origin})</span>}
  </span>;
}

export function NullnessBadge({ nullness, source }: NullnessBadgeProps) {
  const nullable = nullness.toLowerCase() === "nullable";
  return <AnnotationBadge label={nullness} origin={source} color={nullable ? "var(--warning-emphasis)" : "var(--success-emphasis)"} />;
}

export function ApiKindGlyph({ kind }: { kind: string }) {
  const { key, glyph, tone } = kindGlyph(kind);
  return <span title={kind} className={css.docGlyph} style={{ color: "var(--" + tone + "-emphasis)" }}>
    {key === "exception" ? (
      <svg aria-hidden width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
        <path d="M15 1 4 14h7l-2 9 11-13h-7z" />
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

function Signature({ parts, compact }: { parts: { item: Token; key: string }[]; compact?: boolean | undefined }) {
  return <code dir="ltr" className={css.docSignature} data-compact={compact || undefined}>{parts.map(({ item: t, key }) => {
    if (compact && t.hiddenInSummary) return null;
    if (!compact && t.href) return <a key={key} data-token={t.kind} href={t.href}>{t.text}</a>;
    // Spaces and punctuation inherit the surrounding code style.
    if (t.kind === "punct") return t.text;
    return <span key={key} data-token={t.kind}>{t.text}</span>;
  })}</code>;
}

// Member actions display text only. Build the clipboard string on demand.
function SignatureCopy({ tokens }: Pick<ApiSignatureProps, "tokens">) {
  const { codeBlock } = useCodeMessages();
  const { copied, copy } = useCopy();
  return <button type="button" className={`${copyButtonClasses.base} ${copyButtonClasses.padding} ${copyButtonClasses.tone} ${css.copyButton}`}
    onClick={event => copy(event.currentTarget, tokens.map(t => t.text).join(""))}>
    {copied ? codeBlock.copied : codeBlock.copy}
  </button>;
}

export function ApiMember({ anchor, tokens, description, annotations, facts, notes, source, defaultOpen }: ApiMemberProps) {
  const parts = keyed(tokens, tokenKey);
  return <details open={defaultOpen} className={css.docMember}>
    <summary>
      <ChevronRight aria-hidden size={14} />
      <Signature parts={parts} compact />
      {description && <span className={css.docBrief}>{description}</span>}
      {notes?.length ? <CircleAlert aria-hidden size={14} className={css.textPrimaryEmphasis} /> : null}
    </summary>
    <div id={anchor} className={css.docBody}>
      <Signature parts={parts} />
      <div className={css.apiMemberLayout}>
        <a className={css.textPrimaryEmphasis} href={"#" + encodeURIComponent(anchor)} aria-label={anchor}>#</a>
        {keyed(annotations, a => `${a.origin}:${a.label}`).map(({ item: a, key }) => <AnnotationBadge key={key} {...a} />)}
        {source && <a className={css.apiMemberLink} href={source.href}>{source.label} ↗</a>}
        <SignatureCopy tokens={tokens} />
      </div>
      {description && <p>{description}</p>}
      {keyed(facts, f => `${f.label}:${f.name ?? f.value}`).map(({ item: f, key }, i) => <div key={key}>
        {facts[i - 1]?.label !== f.label && <strong className={css.apiMemberTitle}>{f.label}</strong>}
        <div className={css.docFact}>
          <div>{f.name && <code className={css.code}>{f.name}</code>}
            {f.nullness && <NullnessBadge nullness={f.nullness} source={f.source} />}</div>
          <span>{f.value}</span>
        </div>
      </div>)}
      {notes && keyed(notes, note => `${note.kind}:${note.text}`).map(({ item: note, key }) => {
        const Icon = note.kind === "implSpec" ? SquareCheck : note.kind === "implNote" ? Code : CircleAlert;
        return <div role="note" key={key} className={css.docNote} data-kind={note.kind}>
          <Icon size={24} aria-hidden /><div><strong>{note.title}</strong><p>{note.text}</p></div>
        </div>;
      })}
    </div>
  </details>;
}

const directives = ["requires", "exports", "opens", "uses", "provides"] as const;

export function JvmModuleDescriptor(props: JvmModuleDescriptorProps) {
  return <details className={css.docModule}>
    <summary><code>{props.open && "open module "}{props.name}{props.version && "@" + props.version}
      {props.release && " · Java " + props.release}</code></summary>
    {props.mainClass && <p><code>{`Main-Class: ${props.mainClass}`}</code></p>}
    <dl>{directives.map(key => props[key]?.length ? <div key={key}>
      <dt>{key}</dt><dd><ul>{props[key].map(s => <li key={s}><code>{s}</code></li>)}</ul></dd>
    </div> : null)}</dl>
  </details>;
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
        return <li key={key}>{e.details ? <details>
          <summary><code>{e.name}</code></summary>
          {e.href && label}
          <pre tabIndex={0}>{e.details}</pre>
        </details> : label}</li>;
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

export function DocsCatalogSwitcher({ label, versions, modules }: DocsCatalogSwitcherProps) {
  return <details className={css.docSwitcher}><summary className={css.cursorPointer}>{label}</summary>
    <nav aria-label={label}>{Object.entries({ versions, modules }).map(([group, items]) =>
      <ul className={css.docsCatalogSwitcherList} key={group}>{items.map(item =>
        <li key={item.href + item.label}><a className={css.nativeImageMetadataLink} href={item.href}>{item.label}</a></li>)}</ul>)}</nav>
  </details>;
}

export { DocsCatalogSearch, type DocsCatalogSearchProps } from "./doclet-search";
