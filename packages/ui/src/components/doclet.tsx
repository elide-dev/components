import { useState } from "react";
import { linkStyle, panel } from "../lib/explorer";

export interface AnnotationBadgeProps { label: string; origin?: string; color?: string }
export function AnnotationBadge({ label, origin, color }: AnnotationBadgeProps) {
  return <span className="inline-flex rounded-md border border-current px-1.5 py-0.5 font-mono text-xs text-primary-emphasis"
    style={{ color }} title={origin}>{label}{origin && <span className="sr-only"> ({origin})</span>}</span>;
}

export interface NullnessBadgeProps { nullness: string; source?: string }
export function NullnessBadge({ nullness, source }: NullnessBadgeProps) {
  return <AnnotationBadge label={nullness} origin={source} />;
}

export function ApiKindGlyph({ kind }: { kind: string }) {
  return <span title={kind} className="inline-grid size-6 place-items-center rounded-md bg-muted font-mono text-xs font-semibold">
    <span aria-hidden>{kind === "annotation" ? "@" : kind.slice(0, 1).toUpperCase()}</span>
    <span className="sr-only">{kind}</span>
  </span>;
}

export interface SignatureToken { kind: string; text: string; href?: string; hiddenInSummary?: boolean }
export interface ApiSignatureProps { tokens: readonly SignatureToken[]; compact?: boolean }
export function ApiSignature({ tokens, compact }: ApiSignatureProps) {
  return <code dir="ltr" className="whitespace-pre-wrap wrap-anywhere">{tokens.map((t, i) => {
    if (compact && t.hiddenInSummary) return null;
    if (!compact && t.href) return <a key={i} className={linkStyle} href={t.href}>{t.text}</a>;
    return <span key={i} className={t.kind === "name" ? "font-bold" :
      t.kind === "keyword" || t.kind === "annotation" ? "text-primary-emphasis" : undefined}>{t.text}</span>;
  })}</code>;
}

export interface ApiMemberProps {
  anchor: string;
  tokens: readonly SignatureToken[];
  description?: string;
  annotations: readonly AnnotationBadgeProps[];
  facts: readonly { label: string; value: string; nullness?: string; source?: string }[];
}
export function ApiMember({ anchor, tokens, description, annotations, facts }: ApiMemberProps) {
  return <details className="rounded-lg border border-border p-3 text-sm wrap-anywhere">
    <summary className="cursor-pointer"><ApiSignature tokens={tokens} compact /></summary>
    <div id={anchor} className="mt-3 grid gap-2">
      <div><a className={linkStyle} href={"#" + encodeURIComponent(anchor)} aria-label={anchor}>#</a>{" "}
        <ApiSignature tokens={tokens} /></div>
      <div className="flex flex-wrap gap-2">{annotations.map((a, i) => <AnnotationBadge key={i} {...a} />)}</div>
      {description && <p>{description}</p>}
      <dl>{facts.map((f, i) => <div key={i} className="flex flex-wrap gap-2 border-t border-border py-2">
        <dt className="font-semibold">{f.label}</dt><dd>{f.value} {f.nullness && <NullnessBadge nullness={f.nullness} source={f.source} />}</dd>
      </div>)}</dl>
    </div>
  </details>;
}

const directives = ["requires", "exports", "opens", "uses", "provides"] as const;
export type JvmModuleDescriptorProps = {
  name: string; version?: string; release?: number; open?: boolean; mainClass?: string;
} & Partial<Record<typeof directives[number], readonly string[]>>;
export function JvmModuleDescriptor(props: JvmModuleDescriptorProps) {
  return <details className="font-mono text-sm wrap-anywhere">
    <summary className="cursor-pointer">{`${props.open ? "open " : ""}module ${props.name}`}{props.version && "@" + props.version}
      {props.release && " · Java " + props.release}</summary>
    {props.mainClass && <div>{`Main-Class: ${props.mainClass}`}</div>}
    {directives.map(key => props[key]?.map((s, i) => <div key={key + i} className="ps-4">
      <span className="text-primary-emphasis">{key}</span> {s}
    </div>))}
  </details>;
}

export interface JvmArtifactDetailsProps {
  name: string; format: string; modules: readonly JvmModuleDescriptorProps[];
  releases: readonly number[]; multiRelease?: boolean; bytecode?: string;
}
export function JvmArtifactDetails({ name, format, modules, releases, multiRelease, bytecode }: JvmArtifactDetailsProps) {
  return <div className={panel}>
    <strong>{name} · {format}</strong>
    {bytecode && <code>{bytecode}</code>}
    {(multiRelease || releases.length > 0) && <code>{`Multi-Release: ${!!multiRelease}`}</code>}
    {releases.map(n => <code key={n}>{`META-INF/versions/${n}/`}</code>)}
    {modules.map((m, i) => <JvmModuleDescriptor key={i} {...m} />)}
  </div>;
}

export interface NativeImageMetadataProps {
  name: string;
  entries: readonly { category: string; name: string; href?: string; details?: string }[];
}
export function NativeImageMetadata({ name, entries }: NativeImageMetadataProps) {
  const groups = new Map<string, typeof entries[number][]>();
  for (const entry of entries) {
    if (!groups.has(entry.category)) groups.set(entry.category, []);
    groups.get(entry.category)!.push(entry);
  }
  return <div className={panel}><strong>{name}</strong>
    {Array.from(groups, ([category, items]) => <div key={category}>
      <strong>{category} ({items.length})</strong>
      {items.map((e, i) => <details key={i}>
        <summary className="cursor-pointer font-mono">{e.name}</summary>
        {e.href && <a className={linkStyle} href={e.href}>{e.name}</a>}
        {e.details && <pre className="overflow-auto whitespace-pre-wrap">{e.details}</pre>}
      </details>)}
    </div>)}
  </div>;
}

export interface BuildReportPreviewProps { title: string; src: string; previewLabel: string; openLabel: string }
export function BuildReportPreview({ title, src, previewLabel, openLabel }: BuildReportPreviewProps) {
  const [loaded, setLoaded] = useState(false);
  return <div>
    <a className={linkStyle} href={src} target="_blank" rel="noopener noreferrer">{openLabel}</a>
    <details onToggle={event => { if (event.currentTarget.open) setLoaded(true); }}>
      <summary className="cursor-pointer">{previewLabel}</summary>
      {loaded && <iframe className="h-96 w-full" title={title} src={src} sandbox="allow-scripts" referrerPolicy="no-referrer" />}
    </details>
  </div>;
}

export interface BuildAttachmentsProps {
  attachments: readonly { kind: string; name: string; file: string; summary?: Record<string, string>; report?: BuildReportPreviewProps }[];
}
export function BuildAttachments({ attachments }: BuildAttachmentsProps) {
  return <ul className="grid gap-2">{attachments.map(a => <li key={a.file} className={panel}>
    <strong>{a.kind}</strong><a className={linkStyle} href={a.file} download>{a.name}</a>
    {a.summary && <dl className="flex flex-wrap gap-4">{Object.entries(a.summary).map(([label, value]) =>
      <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-mono">{value}</dd></div>)}</dl>}
    {a.report && <BuildReportPreview {...a.report} />}
  </li>)}</ul>;
}

interface CatalogLink { label: string; href: string }
export interface DocsCatalogSwitcherProps { label: string; versions: readonly CatalogLink[]; modules: readonly CatalogLink[] }
export function DocsCatalogSwitcher({ label, versions, modules }: DocsCatalogSwitcherProps) {
  return <details className={panel}><summary className="cursor-pointer">{label}</summary>
    <nav aria-label={label}>{[versions, modules].map((items, i) =>
      <ul className="flex flex-wrap gap-3 py-1" key={i}>{items.map(item =>
        <li key={item.href + item.label}><a className={linkStyle} href={item.href}>{item.label}</a></li>)}</ul>)}</nav>
  </details>;
}

export interface DocsCatalogSearchProps {
  label: string; empty: string;
  entries: readonly (CatalogLink & { module: string; kind: string; summary?: string })[];
}
export function DocsCatalogSearch({ label, entries, empty }: DocsCatalogSearchProps) {
  const [value, setValue] = useState("");
  const query = value.trim().toLowerCase();
  const matches = [];
  if (query) for (const entry of entries) {
    if ([entry.module, entry.label, entry.kind, entry.summary].join(" ").toLowerCase().includes(query)) matches.push(entry);
    if (matches.length === 100) break;
  }
  return <div role="search" className={panel}>
    <label>{label}<input type="search" className="mt-1 block w-full rounded-md border border-border p-2"
      value={value} onChange={event => setValue(event.currentTarget.value)} /></label>
    {query && !matches.length && <p role="status">{empty}</p>}
    <ul>{matches.map(e => <li key={e.module + e.href}>
      <a className={linkStyle} href={e.href}>{e.module} · {e.label} ({e.kind})</a>
      {e.summary && <p>{e.summary}</p>}
    </li>)}</ul>
  </div>;
}
