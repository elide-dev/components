import { activateCoverage, coverageReport, type CoverageGroup, type CoverageViewer } from "@elide-dev/code-core/coverage";
import { hierarchy, treemap, treemapBinary } from "d3-hierarchy";
import { useMemo, useRef, useState } from "react";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import { coverageColor, coverageScale } from "../lib/coverage-color";
import { cn } from "../lib/utils";
import { CoverageMeter } from "./coverage-meter";

export interface CoverageFile {
  /** Unique, repository-relative path with forward slashes. */
  path: string;
  covered: number | null;
  total: number | null;
}

export interface CoverageTreemapProps {
  label: string;
  files: readonly CoverageFile[];
  selectedPath?: string | null;
  onSelect?: (path: string) => void;
  className?: string;
}

interface Tile extends CoverageGroup {
  children?: CoverageGroup[];
}

function layout({ prefix, covered, total, groups }: ReturnType<typeof coverageReport>) {
  const root = hierarchy<Tile>({ path: prefix, covered, total, children: groups })
    .sum(tile => tile.children ? 0 : tile.total);
  return treemap<Tile>().tile(treemapBinary).size([2, 1])(root).children ?? [];
}

/** Tile area represents executable lines. The list ranks all descendants by missed lines. */
export function CoverageTreemap({ label, files, selectedPath, onSelect, className }: CoverageTreemapProps) {
  const m = useMessages();
  const { locale } = useLocale();
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 });
  const trail = useRef<HTMLElement>(null);
  const [viewer, setViewer] = useState<CoverageViewer>({ directory: "", localPath: null });
  const selected = selectedPath === undefined ? viewer.localPath : selectedPath;
  const { directory } = viewer;
  const report = useMemo(() => coverageReport(files, directory), [files, directory]);
  const { prefix, rows, summary, missing } = report;
  const tiles = useMemo(() => layout(report), [report]);
  const parts = prefix.split("/").filter(Boolean);

  function open(path: string) {
    const change = activateCoverage(report, viewer, path, selectedPath !== undefined);
    if (!change) return;
    if (change.focus) trail.current?.focus();
    setViewer(change.viewer);
    if (change.select !== undefined) onSelect?.(change.select);
  }

  return (
    <div className={cn("grid min-w-0 grid-cols-1 gap-4", className)}>
      <nav ref={trail} tabIndex={-1} aria-label={m.breadcrumbs.navLabel} className="flex flex-wrap items-center gap-2 text-sm">
        {[label, ...parts].map((part, i) => {
          const path = i ? parts.slice(0, i).join("/") + "/" : "";
          return (
            <span key={path} className="wrap-anywhere">
              {i > 0 && <span aria-hidden className="me-2 text-muted-foreground">/</span>}
              {path === prefix ? <bdi aria-current="location" className="font-semibold">{part}</bdi> :
                <button type="button" className="cursor-pointer text-primary-emphasis underline"
                  onClick={() => open(path)}>{part}</button>}
            </span>
          );
        })}
        <span className="ms-auto font-mono text-xs font-medium tabular-nums" aria-live="polite">
          {summary.kind === "value"
            ? `${number.format(summary.covered)} / ${number.format(summary.total)} (${percent.format(summary.fraction)})`
            : m.coverageMeter[summary.kind]}
        </span>
      </nav>
      {tiles.length > 0 && (
        <div className="relative h-64 overflow-hidden rounded-lg">
          {tiles.map(({ data, x0, x1, y0, y1 }) => {
            const ratio = data.covered / data.total;
            const folder = data.path.endsWith("/");
            const name = data.path.slice(prefix.length);
            const counts = `${number.format(data.covered)} / ${number.format(data.total)}`;
            const title = `${name} · ${counts} (${percent.format(ratio)})`;
            return (
              <button type="button" key={data.path} title={title} aria-label={`${percent.format(ratio)} ${name} ${counts}`}
                aria-pressed={folder ? undefined : selected === data.path} onClick={() => open(data.path)}
                className="absolute grid cursor-pointer content-center overflow-hidden rounded-lg border-2 border-card text-foreground [container-type:size] hover:inset-ring-2 hover:inset-ring-foreground/50 focus-visible:z-10 focus-visible:-outline-offset-2 aria-pressed:inset-ring-2 aria-pressed:inset-ring-foreground"
                style={{
                  insetInlineStart: `${50 * x0}%`, top: `${100 * y0}%`,
                  width: `${50 * (x1 - x0)}%`, height: `${100 * (y1 - y0)}%`,
                  backgroundColor: coverageColor(ratio),
                }}>
                <span className="hidden truncate text-[clamp(0.75rem,min(15cqw,36cqh),1.75rem)] leading-tight font-semibold tracking-tight tabular-nums [@container(width>=44px)_and_(height>=32px)]:block">
                  {percent.format(ratio)}
                </span>{" "}
                <bdi className="hidden truncate px-1 font-mono text-[clamp(0.6875rem,12cqw,0.8125rem)] font-medium [@container(width>=68px)_and_(height>=54px)]:block">{name}</bdi>{" "}
                <span className="mt-2 hidden text-xs tabular-nums [@container(width>=112px)_and_(height>=104px)]:block">{counts}</span>
              </button>
            );
          })}
        </div>
      )}
      {tiles.length > 0 && (
        <div className="-mt-1 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-muted-foreground">
          <span dir="ltr" aria-hidden className="flex items-center gap-2 font-mono">
            {percent.format(0)}
            <span className="h-2 w-32 rounded-full" style={{ background: coverageScale }} />
            {percent.format(1)}
          </span>
          {missing > 0 && <span>{m.coverageMeter.missing} · {number.format(missing)}</span>}
        </div>
      )}
      <ul className="@container/files grid min-w-0 gap-0.5">
        {rows.map(file => (
          <li key={file.path} className="relative min-w-0 px-2 py-2.5">
            <CoverageMeter label={file.path} covered={file.covered} total={file.total} />
            <button type="button" aria-label={file.path} aria-pressed={selected === file.path}
              className="absolute inset-0 cursor-pointer rounded-md hover:bg-foreground/5 aria-pressed:inset-ring aria-pressed:inset-ring-foreground/50"
              onClick={() => open(file.path)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
