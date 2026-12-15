import { coverageTreemapClasses as css } from "../lib/styles/coverage-treemap";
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
    <div className={cn(css.layout, className)}>
      <nav ref={trail} tabIndex={-1} aria-label={m.breadcrumbs.navLabel} className={css.nav}>
        {[label, ...parts].map((part, i) => {
          const path = i ? parts.slice(0, i).join("/") + "/" : "";
          return (
            <span key={path} className={css.wrapAnywhere}>
              {i > 0 && <span aria-hidden className={css.label}>/</span>}
              {path === prefix ? <bdi aria-current="location" className={css.fontSemibold}>{part}</bdi> :
                <button type="button" className={css.action}
                  onClick={() => open(path)}>{part}</button>}
            </span>
          );
        })}
        <span className={css.labelMsAutoFontMono} aria-live="polite">
          {summary.kind === "value"
            ? `${number.format(summary.covered)} / ${number.format(summary.total)} (${percent.format(summary.fraction)})`
            : m.coverageMeter[summary.kind]}
        </span>
      </nav>
      {tiles.length > 0 && (
        <div className={css.layoutRelativeH64}>
          {tiles.map(({ data, x0, x1, y0, y1 }) => {
            const ratio = data.covered / data.total;
            const folder = data.path.endsWith("/");
            const name = data.path.slice(prefix.length);
            const counts = `${number.format(data.covered)} / ${number.format(data.total)}`;
            const title = `${name} · ${counts} (${percent.format(ratio)})`;
            return (
              <button type="button" key={data.path} title={title} aria-label={`${percent.format(ratio)} ${name} ${counts}`}
                aria-pressed={folder ? undefined : selected === data.path} onClick={() => open(data.path)}
                className={css.actionAbsoluteGrid}
                style={{
                  insetInlineStart: `${50 * x0}%`, top: `${100 * y0}%`,
                  width: `${50 * (x1 - x0)}%`, height: `${100 * (y1 - y0)}%`,
                  backgroundColor: coverageColor(ratio),
                }}>
                <span className={css.labelHiddenTruncate}>
                  {percent.format(ratio)}
                </span>{" "}
                <bdi className={css.bdi}>{name}</bdi>{" "}
                <span className={css.labelMt2Hidden}>{counts}</span>
              </button>
            );
          })}
        </div>
      )}
      {tiles.length > 0 && (
        <div className={css.layoutMt1Flex}>
          <span dir="ltr" aria-hidden className={css.labelFlexItemsCenter}>
            {percent.format(0)}
            <span className={css.labelH2W32} style={{ background: coverageScale }} />
            {percent.format(1)}
          </span>
          {missing > 0 && <span>{m.coverageMeter.missing} · {number.format(missing)}</span>}
        </div>
      )}
      <ul className={css.list}>
        {rows.map(file => (
          <li key={file.path} className={css.item}>
            <CoverageMeter label={file.path} covered={file.covered} total={file.total} />
            <button type="button" aria-label={file.path} aria-pressed={selected === file.path}
              className={css.actionAbsoluteInset0}
              onClick={() => open(file.path)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
