export interface CoverageFile {
  /** Unique, repository-relative path with forward slashes. */
  path: string;
  covered: number | null;
  total: number | null;
  /** For a file's detail; the map sizes by lines alone. */
  branches?: { covered: number; total: number } | undefined;
  functions?: { covered: number; total: number } | undefined;
  /** Uncovered lines, inclusive ranges in source order. */
  uncovered?: readonly { start: number; end: number }[] | undefined;
}

/** The exact counts are authoritative. Only measured values have a range. */
export function lineCoverage(covered: number | null, total: number | null) {
  if (covered === null || total === null || !Number.isSafeInteger(covered) || !Number.isSafeInteger(total)
    || covered < 0 || covered > total) return { kind: "missing" } as const;
  if (!total) return { kind: "empty" } as const;
  return {
    kind: "value", role: "meter", unit: "lines", covered, total,
    fraction: covered / total, missed: total - covered,
  } as const;
}

export interface CoverageGroup {
  path: string;
  total: number;
  covered: number;
}

/** Rank all descendants, but aggregate only one level for the overview. */
export function coverageReport(files: readonly CoverageFile[], directory = "") {
  const prefix = directory && files.some(file => file.path.startsWith(directory)) ? directory : "";
  const rows = files.filter(file => file.path.startsWith(prefix)).map(file => ({
    ...file, measurement: lineCoverage(file.covered, file.total),
  }));
  const groups = new Map<string, CoverageGroup>();
  let covered = 0, total = 0, missing = 0;
  for (const { path, measurement } of rows) {
    if (measurement.kind === "missing") missing++;
    if (measurement.kind !== "value") continue;
    covered += measurement.covered;
    total += measurement.total;
    const slash = path.indexOf("/", prefix.length);
    const key = slash < 0 ? path : path.slice(0, slash + 1);
    const group = groups.get(key) ?? { path: key, total: 0, covered: 0 };
    group.covered += measurement.covered;
    group.total += measurement.total;
    groups.set(key, group);
  }
  const misses = (row: typeof rows[number]) => row.measurement.kind === "value" ? row.measurement.missed : -1;
  rows.sort((a, b) => misses(b) - misses(a));
  const summary = !total && (missing || !rows.length) ? lineCoverage(null, null) : lineCoverage(covered, total);
  return {
    prefix, rows, covered, total, missing, summary, partial: !!missing && !!total,
    groups: [...groups.values()].sort((a, b) => b.total - a.total),
  };
}

export interface CoverageViewer {
  directory: string;
  localPath: string | null;
}

/** An activation may drill down, return to an ancestor, or select a file. */
export function activateCoverage(report: ReturnType<typeof coverageReport>, viewer: CoverageViewer,
  path: string, controlled: boolean) {
  if (!path || path.endsWith("/")) {
    if (!report.prefix.startsWith(path) && !report.groups.some(group => group.path === path)) return;
    return { viewer: { ...viewer, directory: path }, focus: "trail" } as const;
  }
  if (!report.rows.some(row => row.path === path)) return;
  return { viewer: controlled ? viewer : { ...viewer, localPath: path }, select: path } as const;
}
