import * as React from "react";
import type { CodeLine } from "../lib/code-model";
import { isShellLang, syncLines } from "./highlight";
import { getSyncHighlighter } from "./highlight-registry";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * Lines for `code` without loading a highlighter: shell and plain text are
 * tokenized here, and another language is highlighted only when the page has
 * already loaded Shiki, such as for a code block. Small controls use this so
 * syntax highlighting never enters their bundle.
 */
export function useRegisteredHighlight(code: string, lang: string | undefined): CodeLine[] {
  const initial = React.useMemo(() => syncLines(code, lang), [code, lang]);
  const [ready, setReady] = React.useState<{ code: string; lang: string; lines: CodeLine[] }>();
  useIsomorphicLayoutEffect(() => {
    if (!lang || isShellLang(lang) || (ready?.code === code && ready.lang === lang)) return;
    const lines = getSyncHighlighter()?.highlight(code, lang);
    if (lines) setReady({ code, lang, lines });
  }, [code, lang, ready]);
  return ready && ready.code === code && ready.lang === lang ? ready.lines : initial;
}
