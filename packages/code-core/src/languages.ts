/**
 * Source languages as Elide's engine names them (`ElideStackFrame.language`, extended to the toolchain's own), with
 * how a report marks them and shows their file names. One table, so a mark, a name and a file never disagree.
 */
export const languages = {
  js: { name: "JavaScript", mark: "JS", extensions: ["js", "mjs", "cjs", "jsx"], keepExtension: true },
  ts: { name: "TypeScript", mark: "TS", extensions: ["ts", "mts", "cts", "tsx"], keepExtension: true },
  wasm: { name: "WebAssembly", mark: "WA", extensions: ["wasm", "wat"], keepExtension: true },
  python: { name: "Python", mark: "PY", extensions: ["py", "pyi"], keepExtension: false },
  java: { name: "Java", mark: "JV", extensions: ["java"], keepExtension: false },
  kotlin: { name: "Kotlin", mark: "KT", extensions: ["kt"], keepExtension: false },
  ruby: { name: "Ruby", mark: "RB", extensions: ["rb"], keepExtension: true },
  pkl: { name: "Pkl", mark: "PK", extensions: ["pkl"], keepExtension: true },
  rust: { name: "Rust", mark: "RS", extensions: ["rs"], keepExtension: true },
  c: { name: "C", mark: "C", extensions: ["c", "h"], keepExtension: true },
  cpp: { name: "C++", mark: "C+", extensions: ["cc", "cpp", "cxx", "hpp", "hh"], keepExtension: true },
} as const;

export type Language = keyof typeof languages;

const byExtension = new Map<string, Language>(
  (Object.keys(languages) as Language[]).flatMap(id => languages[id].extensions.map(ext => [ext, id] as const)),
);

const byTool: Readonly<Record<string, Language>> = {
  javac: "java", java: "java", javadoc: "java", errorprone: "java", pmd: "java", checkstyle: "java",
  kotlinc: "kotlin", kotlin: "kotlin", detekt: "kotlin", ktlint: "kotlin", ktfmt: "kotlin",
  tsc: "ts", typescript: "ts", "type-strip": "ts", javascript: "js",
  ruff: "python", mypy: "python", pyright: "python", ty: "python", pylint: "python", python: "python",
  rustc: "rust", clippy: "rust", rust: "rust", rustfmt: "rust", pkl: "pkl", cc: "c", gcc: "c", clang: "c",
};

export const isLanguage = (value: string | undefined): value is Language => !!value && Object.hasOwn(languages, value);

/** The language of a file, from its extension. */
export function languageOfPath(path: string): Language | undefined {
  const dot = path.lastIndexOf(".");
  return dot > Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")) ? byExtension.get(path.slice(dot + 1).toLowerCase()) : undefined;
}

/** The language a tool works on, when it works on only one. */
export function languageOfTool(tool: string): Language | undefined {
  return byTool[tool.toLowerCase()];
}

/** The language a build task compiles, from the words of its label, such as `compile java`. */
export function languageOfTask(label: string): Language | undefined {
  for (const word of label.toLowerCase().split(/[^a-z0-9-]+/)) if (byTool[word]) return byTool[word];
  return undefined;
}

/** A file name as a report shows it: Java, Kotlin and Python drop their extension; every other keeps it. */
export function displayFileName(file: string): string {
  const language = languageOfPath(file);
  if (!language || languages[language].keepExtension) return file;
  return file.slice(0, file.lastIndexOf("."));
}

/** Whether `paths` span more than one language, which is when a view marks each with its language. */
export function mixesLanguages(paths: Iterable<string>): boolean {
  const seen = new Set<string>();
  for (const path of paths) {
    const language = languageOfPath(path);
    if (language) seen.add(language);
    if (seen.size > 1) return true;
  }
  return false;
}
