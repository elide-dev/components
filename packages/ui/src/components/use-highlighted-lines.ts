import * as React from "react";
import type { CodeLine } from "../lib/code-model";
import { scheduleIdle } from "../lib/schedule";
import { isShellLang, syncLines } from "./highlight";
import { getSyncHighlighter } from "./highlight-registry";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * Lines for `code`: provided lines, else synchronous (shell or plain) lines,
 * upgraded by Shiki after mount. Server and first client render agree, so
 * hydration never mismatches; a cached grammar upgrades before paint.
 * Hidden file panels keep their source but defer grammar work until selected.
 */
export function useHighlightedLines(code: string, lang: string | undefined, provided: CodeLine[] | undefined, active: boolean): CodeLine[] {
  const initial = React.useMemo(() => provided ?? syncLines(code, lang), [provided, code, lang]);
  const [upgraded, setUpgraded] = React.useState<{ code: string; lang: string; lines: CodeLine[] }>();
  useIsomorphicLayoutEffect(() => {
    if (!active || provided || !lang || isShellLang(lang)) return;
    // Reopening a tab reuses its highlighted lines; no global source cache.
    if (upgraded?.code === code && upgraded.lang === lang) return;
    const ready = getSyncHighlighter()?.highlight(code, lang);
    if (ready) {
      setUpgraded({ code, lang, lines: ready });
      return;
    }
    let live = true;
    // First use compiles a grammar (a long task), so wait for an idle moment
    // rather than competing with page load and input.
    const run = () =>
      import("./shiki")
        .then((shiki) => (live && shiki.resolveLanguage(lang) ? shiki.highlightToLines(code, lang) : undefined))
        .then((lines) => {
          if (live && lines) setUpgraded({ code, lang, lines });
        })
        .catch(() => {
          // Highlighting is an enhancement; plain text stays.
        });
    const cancel = scheduleIdle(run);
    return () => {
      live = false;
      cancel();
    };
  }, [code, lang, provided, active, upgraded]);
  return provided ?? (upgraded && upgraded.code === code && upgraded.lang === lang ? upgraded.lines : initial);
}

