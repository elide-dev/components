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

/**
 * A JVM source shown as its type: `src/main/java/com/acme/billing/Currency.java` reads `com.acme.billing.Currency`.
 * The path stays the identity everywhere; this is only how it reads.
 */
export interface JvmSourceName {
  /** The module or source set, such as `core` or `core:test`, when a report holds more than one; else empty. */
  module: string;
  /** Dotted package, empty in the default package. */
  qualifier: string;
  /** The type's simple name, or the file name where that is not a type. */
  name: string;
  /** Another source on the page reads the same, such as `Ledger.kt` beside `Ledger.java`: its language mark tells them apart. */
  ambiguous?: boolean;
}

export interface JvmSourceOptions {
  /** Source roots the report declares, relative and ending in `/`, beside the conventional `src/<set>/<language>/`. */
  sourceRoots?: readonly string[] | undefined;
}

const JVM_ROOT = /^(?:\.\/)?((?:[^/]+\/)*?)src\/([\w.-]+)\/(?:java|kotlin|scala|groovy)\//;
const JVM_SOURCE = /\.(?:java|kt|scala|groovy)$/;
/** Files that describe a package or module rather than declare a type keep their file name. */
const NOT_A_TYPE = /^(?:package-info|module-info|package)\.\w+$/;

interface JvmMatch {
  /** The directory above the source set, such as `packages/cli/`, and the source set, such as `main`. */
  owner: string;
  set: string;
  /** The path under the source root. */
  rest: string;
}

function jvmMatch(path: string, options: JvmSourceOptions | undefined): JvmMatch | undefined {
  const normal = path.replaceAll("\\", "/");
  for (const root of options?.sourceRoots ?? []) {
    const prefix = root.endsWith("/") ? root : `${root}/`;
    if (normal.startsWith(prefix)) return { owner: prefix, set: "", rest: normal.slice(prefix.length) };
  }
  const match = JVM_ROOT.exec(normal);
  return match ? { owner: match[1] ?? "", set: match[2] ?? "", rest: normal.slice(match[0].length) } : undefined;
}

const dotted = (dir: string) => dir.split("/").filter(Boolean).join(".");

/** One path's JVM name, or undefined for anything but a JVM source under a source root. Nothing else is guessed. */
export function jvmSourceName(path: string, options?: JvmSourceOptions): JvmSourceName | undefined {
  if (!JVM_SOURCE.test(path)) return undefined;
  const match = jvmMatch(path, options);
  if (!match) return undefined;
  const slash = match.rest.lastIndexOf("/");
  const file = match.rest.slice(slash + 1);
  return {
    module: "",
    qualifier: dotted(match.rest.slice(0, slash + 1)),
    name: NOT_A_TYPE.test(file) ? file : file.replace(JVM_SOURCE, ""),
  };
}

/** A folder under a JVM source root as its package, such as `com.acme.billing`; undefined elsewhere or at the root. */
export function jvmPackageName(folder: string, options?: JvmSourceOptions): string | undefined {
  const match = jvmMatch(folder.endsWith("/") ? folder : `${folder}/`, options);
  return match && dotted(match.rest) ? dotted(match.rest) : undefined;
}

/**
 * Every JVM name a report's paths read as: a module or source set shows only when the paths span more than one, and
 * two sources that read the same, such as `Ledger.kt` beside `Ledger.java`, are marked `ambiguous`.
 */
export function jvmSourceNames(paths: Iterable<string>, options?: JvmSourceOptions): Map<string, JvmSourceName> {
  const found: [string, JvmSourceName, JvmMatch][] = [];
  for (const path of new Set(paths)) {
    const name = jvmSourceName(path, options);
    if (name) found.push([path, name, jvmMatch(path, options)!]);
  }
  const owners = new Set(found.map(([, , match]) => match.owner));
  const sets = new Set(found.map(([, , match]) => match.set));
  const label = (match: JvmMatch) => [
    owners.size > 1 ? match.owner.split("/").filter(Boolean).at(-1) ?? "" : "",
    sets.size > 1 ? match.set : "",
  ].filter(Boolean).join(":");
  const seen = new Map<string, number>();
  const key = (name: JvmSourceName, match: JvmMatch) => `${match.owner}\u0000${match.set}\u0000${name.qualifier}\u0000${name.name}`;
  for (const [, name, match] of found) seen.set(key(name, match), (seen.get(key(name, match)) ?? 0) + 1);
  return new Map(found.map(([path, name, match]) => {
    const ambiguous = (seen.get(key(name, match)) ?? 0) > 1;
    return [path, { module: label(match), qualifier: name.qualifier, name: name.name, ...(ambiguous ? { ambiguous } : {}) }];
  }));
}

/** A JVM name as one line of text: `core · com.acme.billing.Currency`. */
export function formatJvmSourceName({ module, qualifier, name }: JvmSourceName): string {
  return `${module ? `${module} · ` : ""}${qualifier ? `${qualifier}.` : ""}${name}`;
}
