import type { ApiChangeViewerProps } from "../../components/api-change-viewer";
import type { ApiSymbol } from "../../components/api-symbol-details";
import type { BuildArtifactBrowserProps } from "../../components/build-artifact-browser";
import type { FileSourceViewerProps } from "../../components/file-source-viewer";

const tree = {
  search: "Search", tree: "Tree", results: "Results", reveal: "Reveal in tree", empty: "No matches",
  missing: "Unavailable in this version",
};

export const explorer = { ...tree, reference: "ref", references: "refs" };

// The String overload and annotation provenance come from the runtime-kit Doclet model.
// https://elide-dev.github.io/doclet/elide/api.json · additional versions and callers are illustrative.
export const find: ApiSymbol = {
  id: "example.runtime.PlanCatalog#find(java.lang.String)", module: "runtime-kit", revision: "1.0",
  owner: "example.runtime.PlanCatalog", kind: "Method", signature: "find(String)",
  declaration: "@HotPath\npublic @Nullable BuildPlan find(String name)",
  href: "./examples/runtime-kit.html#1.0-find(java.lang.String)",
  markdownHref: "./examples/runtime-kit.md#1.0-find(java.lang.String)",
  annotations: [{ name: "@HotPath", origin: "example.runtime.HotPath" }, { name: "@Nullable", origin: "org.jspecify.annotations.Nullable" }],
  contracts: ["name · non-null · @NullMarked on package example.runtime", "Returns a BuildPlan or null on a miss."],
  references: 1, callers: [{ label: "Caller · Planner.resolve()", href: "./examples/runtime-kit.html#1.0-resolve()" }],
};

export const numeric: ApiSymbol = {
  id: "lookup-number", module: find.module, revision: "1.0", owner: find.owner, kind: "Method",
  signature: "find(int)", declaration: "public BuildPlan find(int id)", references: 0,
  href: "./examples/runtime-kit.html#1.0-find(int)",
};

export const symbols: ApiSymbol[] = [
  find, numeric,
  { id: "missing", module: find.module, revision: "1.0", owner: find.owner, kind: "Unresolved", signature: "Provider" },
  { id: "cache", module: "cache", revision: "1.0", owner: "example.cache.PlanCatalog", kind: "Method", signature: "find(String)" },
];

export const apiChanges: ApiChangeViewerProps = {
  versions: [
    { id: "v1", label: "1.0", symbols: [find, numeric, symbols[2]!] },
    { id: "v1.1", label: "1.1", symbols: [
      { ...numeric, revision: "1.1", href: "./examples/runtime-kit.html#1.1-find(int)" },
    ] },
    { id: "v2", label: "2.0", symbols: [
      { ...numeric, revision: "2.0", signature: "find(long)", declaration: "public BuildPlan find(long id)",
        href: "./examples/runtime-kit.html#2.0-find(long)" },
      { ...find, revision: "2.0", deprecated: true, href: "./examples/runtime-kit.html#2.0-find(java.lang.String)",
        markdownHref: "./examples/runtime-kit.md#2.0-find(java.lang.String)", callers: [], references: 0 },
      { id: "names", module: find.module, revision: "2.0", owner: find.owner, kind: "Method", signature: "names()",
        href: "./examples/runtime-kit.html#2.0-names()" },
    ] },
  ],
  labels: { added: "Added", removed: "Removed", deprecated: "Deprecated", changed: "Changed", empty: "No matching changes", missing: "Absent from this version" },
};

// Modeled on https://elide-dev.github.io/doclet/field-notes/build-info/jvm-artifacts.html#artifact-2
export const artifacts: BuildArtifactBrowserProps = {
  labels: { ...tree, incomplete: "Partial report", missing: "Producer unavailable", back: "Back to classes" },
  builds: ["build-413", "build-414"].map(id => ({
    id, record: { label: "Build record · " + id, href: "./examples/runtime-kit.html#" + id }, incomplete: id === "build-414",
    classes: [
      { module: "example.runtime", name: "PlanCatalog.class", id: "catalog", artifactId: "jar-" + id,
        href: "./examples/runtime-kit.html#" + id + "-catalog" },
      { module: "example.runtime", name: "RuntimeKitMain.class", id: "main", artifactId: "missing-jmod" },
    ],
    artifacts: [{ id: "jar-" + id, file: { label: "runtime-kit.jar", href: "./examples/runtime-kit.html#" + id + "-artifact-2" },
      task: { label: ":runtime:jar", href: "./examples/runtime-kit.html#" + id + "-jar" } }],
  })),
};

export const files: FileSourceViewerProps = {
  repository: "runtime-kit", revision: "abc123",
  labels: { ...tree, search: "Search loaded paths", all: "All files", changed: "Changed", gaps: "Coverage gaps",
    load: "Load files", loading: "Loading…", binary: "Binary file", missing: "Source unavailable", open: "Inspect source", back: "Back to files" },
  files: [
    { path: "src/catalog.ts", previousPath: "src/plans.ts", coverageGap: true, href: "./examples/runtime-kit.html#abc123-L2-L3",
      source: { path: "src/catalog.ts", revision: "abc123", lang: "ts", activeId: "miss",
        code: "export function find(name: string) {\n  const plan = plans.get(name)\n  return plan ?? null\n}",
        marks: [{ id: "miss", start: 2, end: 3, label: "Missing plan", severity: "warning" }] } },
    { path: "src/old.ts", changed: true },
    { path: "assets/runtime.jar", binary: true },
  ],
  directories: ["generated"],
  async loadDirectory(directory, _revision, cursor) {
    const start = Number(cursor ?? 0);
    const files = Array.from({ length: 32 }, (_, i) => {
      const path = directory + "/Plan" + (start + i) + ".java";
      return { path };
    });
    return { files, next: start < 96 ? String(start + 32) : undefined };
  },
  async loadSource(path, revision) {
    if (path === "src/old.ts") return null;
    return { path, revision, code: "class " + path.split("/").at(-1)!.split(".")[0] + " {}",
      marks: [{ id: "class", label: "Generated class", start: 1, end: 1 }], activeId: "class" };
  },
};
