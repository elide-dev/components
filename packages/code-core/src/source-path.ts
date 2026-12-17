/**
 * A source path in three parts, shaded from dim to bright: the build or source root a reader skips (`src/main/java/`),
 * the package or folder path (`com/acme/billing/`) and the file name (`Currency.java`). Concatenated they are the
 * path unchanged.
 */
export type SourcePathParts = readonly [root: string, folder: string, name: string];

// The first source root in a path: a Maven or Gradle source set, or a conventional top-level source folder. A
// workspace package's root includes the package (`packages/app/src/`).
const ROOT =
  /^(?:\.\/)?(?:[^/]+\/)*?(?:src\/[\w.-]+\/(?:java|kotlin|scala|groovy|clojure|resources|js|ts|python)\/|(?:src|lib|test|tests|spec|source|sources|__tests__)\/)/;

export function splitSourcePath(path: string): SourcePathParts {
  const slash = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  if (slash < 0) return ["", "", path];
  const dir = path.slice(0, slash + 1);
  const root = ROOT.exec(dir.replaceAll("\\", "/"))?.[0] ?? "";
  return [root, dir.slice(root.length), path.slice(slash + 1)];
}
