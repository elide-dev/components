import { fileSourceViewerClasses as css } from "../lib/styles/file-source-viewer";
import { useMemo, useRef, useState } from "react";
import { Explorer, type ExplorerItem, type ExplorerLabels } from "../lib/explorer";
import { control, linkStyle, panel } from "../lib/explorer-styles";
import { cn } from "../lib/utils";
import { SourceInspector, type SourceInspection } from "./source-inspector";

type Excerpt = Omit<SourceInspection, "origin">;

export interface RepositoryFile {
  /** Unique repository-relative path at the viewer's revision. */
  path: string;
  previousPath?: string;
  changed?: boolean;
  coverageGap?: boolean;
  binary?: boolean;
  /** Direct link to the pinned file or initial range. */
  href?: string;
  source?: Excerpt;
}

export interface DirectoryPage {
  files: readonly RepositoryFile[];
  /** Absent when the directory is complete. */
  next?: string | undefined;
}

export interface FileSourceViewerProps {
  repository: string;
  revision: string;
  files: readonly RepositoryFile[];
  /** Unloaded directory paths. Pages contain full repository-relative paths. */
  directories?: readonly string[] | undefined;
  loadDirectory?: ((directory: string, revision: string, cursor?: string) => Promise<DirectoryPage>) | undefined;
  /** Supply a bounded excerpt for the requested path and revision, or null if gone. */
  loadSource?: (path: string, revision: string) => Promise<Excerpt | null>;
  labels: ExplorerLabels & Record<"all" | "changed" | "gaps" | "load" | "loading" | "binary" | "open" | "back", string>;
  className?: string;
}

interface LoadedPage extends DirectoryPage {
  pending?: boolean;
  failed?: boolean;
}

function useDirectoryPages({ directories, loadDirectory, revision, labels }:
  Pick<FileSourceViewerProps, "directories" | "loadDirectory" | "revision" | "labels">) {
  const [pages, setPages] = useState(() => new Map<string, LoadedPage>());
  const actions = useMemo(() => (directories ?? []).flatMap(directory => {
    const page = pages.get(directory);
    if (!loadDirectory || (page && !page.pending && !page.failed && page.next === undefined)) return [];
    return [{ id: "\0" + directory, groups: directory.split("/"), action: true, disabled: page?.pending,
      label: page?.pending ? labels.loading : page?.failed ? labels.missing + " · " + labels.load : labels.load }];
  }), [directories, loadDirectory, pages, labels.loading, labels.missing, labels.load]);

  async function more(directory: string) {
    if (!loadDirectory) return;
    const page = pages.get(directory) ?? { files: [] };
    if (page.pending) return;
    function update(value: LoadedPage) {
      setPages(current => new Map(current).set(directory, value));
    }
    update({ ...page, pending: true });
    try {
      const next = await loadDirectory(directory, revision, page.next);
      update({ files: [...page.files, ...next.files], next: next.next });
    } catch {
      update({ ...page, failed: true });
    }
  }

  return { pages, actions, more };
}

/** A new snapshot has its own requests, loaded pages and selection. */
export function FileSourceViewer(props: FileSourceViewerProps) {
  return <div className={css.layout}><Snapshot key={JSON.stringify([props.repository, props.revision])} {...props} /></div>;
}

function FileOrigin({ repository, revision, selected }: { repository: string; revision: string; selected: RepositoryFile }) {
  return (
    <div className={css.snapshotLayout}>
      <bdi>{repository} · {revision}</bdi>
      {selected.previousPath && <bdi>{selected.previousPath} →</bdi>}
      {selected.href ? <a className={linkStyle} href={selected.href}>{selected.path}</a> : <bdi>{selected.path}</bdi>}
    </div>
  );
}

type FileFilter = "all" | "changed" | "gaps";

function matchesFilter(file: RepositoryFile, filter: FileFilter) {
  return filter === "all" || (filter === "changed" ? file.changed || file.previousPath : file.coverageGap);
}

function Snapshot({ repository, revision, files, directories, loadDirectory, loadSource, labels, className }: FileSourceViewerProps) {
  const { pages, actions, more } = useDirectoryPages({ directories, loadDirectory, revision, labels });
  const [filter, setFilter] = useState<FileFilter>("all");
  const [path, setPath] = useState<string>();
  const [source, setSource] = useState<Excerpt | null>();
  const [open, setOpen] = useState(false);
  const request = useRef(0);
  const byPath = useMemo(() => {
    const index = new Map<string, RepositoryFile>();
    for (const file of files) index.set(file.path, file);
    for (const page of pages.values()) {
      for (const file of page.files) index.set(file.path, file);
    }
    return index;
  }, [files, pages]);
  const selected = path === undefined ? undefined : byPath.get(path);
  const items = useMemo(() => {
    const rows: ExplorerItem[] = [];
    for (const file of byPath.values()) {
      if (!matchesFilter(file, filter)) continue;
      const parts = file.path.split("/");
      const label = parts.pop()!;
      rows.push({ id: file.path, groups: parts, label });
    }
    return rows.concat(actions);
  }, [byPath, filter, actions]);

  async function select(id: string) {
    if (id.startsWith("\0")) return more(id.slice(1));
    const file = byPath.get(id);
    if (!file) return;
    const serial = ++request.current;
    setPath(id);
    setSource(undefined);
    setOpen(false);
    if (file.binary) return;
    try {
      const result = file.source ?? await loadSource?.(id, revision);
      if (serial === request.current) setSource(result?.revision === revision && result.path === id ? result : null);
    } catch {
      if (serial === request.current) setSource(null);
    }
  }

  const origin = selected && <FileOrigin repository={repository} revision={revision} selected={selected} />;
  const included = selected && matchesFilter(selected, filter);
  return (
    <SourceInspector split inspection={open && source && selected ? { ...source, origin } : null}
      onSelect={activeId => setSource(current => current && { ...current, activeId })}
      onBack={() => setOpen(false)} backLabel={labels.back}>
      <div className={cn(css.snapshotLayoutGridMinW0, className)}>
        <div className={css.snapshotLayoutFlexFlexWrap}>
          {(["all", "changed", "gaps"] as const).map(key => <button type="button" key={key}
            className={control} aria-pressed={filter === key} onClick={() => setFilter(key)}>{labels[key]}</button>)}
        </div>
        <Explorer items={items} labels={labels} selectedId={included ? path : undefined} onSelect={select} />
        {selected && <div className={panel}>
          {!open && origin}
          {!included && <button className={control} type="button" onClick={() => setFilter("all")}>{labels.reveal}</button>}
          {source ? <button type="button" className={control} disabled={open} onClick={() => setOpen(true)}>{labels.open}</button>
            : <p role="status">{selected.binary ? labels.binary : source === null ? labels.missing : labels.loading}</p>}
        </div>}
      </div>
    </SourceInspector>
  );
}
