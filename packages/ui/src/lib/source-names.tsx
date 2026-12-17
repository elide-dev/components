import type * as React from "react";
import { createContext, useContext } from "react";
import { jvmSourceName, type JvmSourceName } from "@elide-dev/code-core/source-path";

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

