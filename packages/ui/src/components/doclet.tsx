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
import { CopyButton } from "./copy-button";

export function AnnotationBadge({ label, origin, color }: AnnotationBadgeProps) {
  return <span className="eld-doc-badge" style={{ color }} title={origin}>
    {label}{origin && <span className="sr-only"> ({origin})</span>}
  </span>;
}

export function NullnessBadge({ nullness, source }: NullnessBadgeProps) {
  const nullable = nullness.toLowerCase() === "nullable";
  return <AnnotationBadge label={nullness} origin={source} color={nullable ? "var(--warning-emphasis)" : "var(--success-emphasis)"} />;
}

export function ApiKindGlyph({ kind }: { kind: string }) {
  const { key, glyph, tone } = kindGlyph(kind);
  return <span title={kind} className="eld-doc-glyph" style={{ color: "var(--" + tone + "-emphasis)" }}>
    {key === "exception" ? (
      <svg aria-hidden width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor">
        <path d="M15 1 4 14h7l-2 9 11-13h-7z" />
      </svg>
    ) : <span aria-hidden>{glyph}</span>}
    <span className="sr-only">{kind}</span>
  </span>;
}

export function ApiSignature({ tokens, compact }: ApiSignatureProps) {
  return <code dir="ltr" className="eld-doc-signature" data-compact={compact || undefined}>{tokens.map((t, i) => {
    if (compact && t.hiddenInSummary) return null;
    if (!compact && t.href) return <a key={i} data-token={t.kind} href={t.href}>{t.text}</a>;
    return <span key={i} data-token={t.kind}>{t.text}</span>;
  })}</code>;
}

export function ApiMember({ anchor, tokens, description, annotations, facts, notes, source, defaultOpen }: ApiMemberProps) {
  const messages = useCodeMessages();
  return <details open={defaultOpen} className="eld-doc-member">
    <summary>
      <ChevronRight aria-hidden size={14} />
      <ApiSignature tokens={tokens} compact />
      {description && <span className="eld-doc-brief">{description}</span>}
      {notes?.length ? <CircleAlert aria-hidden size={14} className="text-primary-emphasis" /> : null}
    </summary>
    <div id={anchor} className="eld-doc-body">
      <ApiSignature tokens={tokens} />
      <div className="flex flex-wrap items-center gap-2">
        <a className="text-primary-emphasis" href={"#" + encodeURIComponent(anchor)} aria-label={anchor}>#</a>
        {annotations.map((a, i) => <AnnotationBadge key={i} {...a} />)}
        {source && <a className="text-sm text-muted-foreground hover:underline" href={source.href}>{source.label} ↗</a>}
        <CopyButton value={tokens.map(t => t.text).join("")} label={messages.codeBlock.copy}
          className="ms-auto rounded-xs border-border text-muted-foreground [&_svg]:hidden" />
      </div>
      {description && <p>{description}</p>}
      {facts.map((f, i) => <div key={i}>
        {facts[i - 1]?.label !== f.label && <strong className="mb-1 block text-sm text-muted-foreground">{f.label}</strong>}
        <div className="eld-doc-fact">
          <div>{f.name && <code className="me-2 font-semibold">{f.name}</code>}
            {f.nullness && <NullnessBadge nullness={f.nullness} source={f.source} />}</div>
          <span>{f.value}</span>
        </div>
      </div>)}
      {notes?.map((note, i) => {
        const Icon = note.kind === "implSpec" ? SquareCheck : note.kind === "implNote" ? Code : CircleAlert;
        return <div role="note" key={i} className="eld-doc-note" data-kind={note.kind}>
          <Icon size={24} aria-hidden /><div><strong>{note.title}</strong><p>{note.text}</p></div>
        </div>;
      })}
    </div>
  </details>;
}

const directives = ["requires", "exports", "opens", "uses", "provides"] as const;

export function JvmModuleDescriptor(props: JvmModuleDescriptorProps) {
  return <details className="eld-doc-module">
    <summary><code>{props.open && "open module "}{props.name}{props.version && "@" + props.version}
      {props.release && " · Java " + props.release}</code></summary>
    {props.mainClass && <p><code>{`Main-Class: ${props.mainClass}`}</code></p>}
    <dl>{directives.map(key => props[key]?.length ? <div key={key}>
      <dt>{key}</dt><dd><ul>{props[key].map((s, i) => <li key={i}><code>{s}</code></li>)}</ul></dd>
    </div> : null)}</dl>
  </details>;
}

// The section names follow GraalVM, the Java module system and the JAR specification.
const jvmSections = { nativeImage: "Native Image", jpms: "JPMS", multiRelease: "Multi-release JAR" };
export function JvmArtifactDetails({
  name, format, modules, releases, multiRelease, bytecode, nativeSources, labels = jvmSections,
}: JvmArtifactDetailsProps) {
  return <section className="eld-doc-build">
    <h2><code>{name}</code> <small>{format} {bytecode}</small></h2>
    {!!nativeSources?.length && <div className="eld-doc-panel">
      <h3>{labels.nativeImage}</h3>
      <ul>{nativeSources.map(item => <li key={item.href}><a href={item.href}><code>{item.label}</code></a></li>)}</ul>
    </div>}
    {!!modules.length && <div className="eld-doc-panel"><h3>{labels.jpms}</h3>
      {modules.map((m, i) => <JvmModuleDescriptor key={i} {...m} />)}
    </div>}
    {(multiRelease || releases.length > 0) && <div className="eld-doc-panel">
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
  return <section className="eld-doc-build"><h2><code>{name}</code></h2>
    {artifact && <a className="text-primary-emphasis hover:underline" href={artifact.href}>{artifact.label}</a>}
    {properties && <dl>{Object.entries(properties).map(([key, value]) =>
      <div key={key}><dt><code>{key}</code></dt><dd><code>{value}</code></dd></div>)}</dl>}
    {Array.from(groups, ([category, items]) => <div className="eld-doc-panel" key={category}>
      <h3>{category} <small>({items.length})</small></h3>
      <ul>{items.map((e, i) => {
        const label = e.href ? <a href={e.href}><code>{e.name}</code></a> : <code>{e.name}</code>;
        return <li key={i}>{e.details ? <details>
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
  return <section className="eld-doc-report">
    <header>
      <ChartPie size={20} aria-hidden />
      <div><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</div>
      <a href={src} target="_blank" rel="noopener noreferrer">{openLabel}<ArrowUpRight aria-hidden size={15} /></a>
    </header>
    {!!totals?.length && <dl className="eld-doc-metrics">{totals.map(m =>
      <div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}</dl>}
    {!!segments?.length && <div className="eld-doc-distribution">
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
  return <ul className="eld-doc-files">{attachments.map(a => <li key={a.file}>
    <a href={a.file} download>
      <FileArchive size={18} aria-hidden />
      <span><strong>{a.kind}</strong><code>{a.name}</code></span>
      <Download size={16} aria-hidden />
    </a>
    {a.summary && <dl className="eld-doc-metrics">{Object.entries(a.summary).map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    {a.report && <BuildReportPreview {...a.report} />}
  </li>)}</ul>;
}

export function DocsCatalogSwitcher({ label, versions, modules }: DocsCatalogSwitcherProps) {
  return <details className="eld-doc-switcher"><summary className="cursor-pointer">{label}</summary>
    <nav aria-label={label}>{[versions, modules].map((items, i) =>
      <ul className="flex flex-wrap gap-3 py-1" key={i}>{items.map(item =>
        <li key={item.href + item.label}><a className="text-primary-emphasis hover:underline" href={item.href}>{item.label}</a></li>)}</ul>)}</nav>
  </details>;
}

export { DocsCatalogSearch, type DocsCatalogSearchProps } from "./doclet-search";
