import type * as React from "react";
import { createContext, useContext } from "react";
import { jvmSourceName, type JvmSourceName } from "@elide-dev/code-core/source-path";
import { displayFileName, languageOfPath } from "@elide-dev/code-core/languages";

/** How a page names its JVM sources: from `jvmSourceNames` over the report's paths, so modules and collisions show. */
export type SourceNames = (path: string) => JvmSourceName | undefined;

const SourceNamesContext = createContext<SourceNames>(path => jvmSourceName(path));

/** Gives every `SourcePath` below it the page's JVM names. Without it, conventional source roots alone are read. */
export function SourceNamesProvider({ names, children }: { names: SourceNames; children: React.ReactNode }) {
  return <SourceNamesContext.Provider value={names}>{children}</SourceNamesContext.Provider>;
}

/** The page's JVM name for a path, or undefined for any other path. */
export function useSourceName(path: string): JvmSourceName | undefined {
  return useContext(SourceNamesContext)(path);
}


/** How a file is named where space is short: a JVM source by its type, any other by its file name under the display rule. */
export interface DisplayName {
  name: string;
  /** The source language, from the path. */
  language: string | undefined;
}

/** A file's short display name and language: `WebhookTest` for a Kotlin test class, `test_ingest` for Python. */
export function useDisplayName(path: string): DisplayName {
  const jvm = useSourceName(path);
  const file = path.slice(Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")) + 1) || path;
  return { name: jvm ? jvm.name : displayFileName(file), language: languageOfPath(path) };
}
