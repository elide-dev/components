import { docletSearchClasses as css } from "../lib/styles/doclet-search";
import type { DocsCatalogSearchProps } from "@elide-dev/code-core/doclet";
export type { DocsCatalogSearchProps } from "@elide-dev/code-core/doclet";
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { search, type Entry } from "@elide-dev/code-core/doclet-search";
import { kindGlyph, type ApiLanguage } from "@elide-dev/code-core/doclet";
import { LanguageMark } from "./doclet";
import { QualifiedName } from "../lib/qualified-name";

const LANGUAGES = new Set<string>(["jvm", "java", "kotlin", "javascript", "typescript", "python"]);
/** Kinds that name prose, not code: their titles are set in the reading face. */
const PROSE = new Set(["section", "guide"]);

function highlight(text: string, query: string) {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  return at < 0 ? text : <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>;
}

/** The same declaration index and ordering used by the static renderer and Astro island. */
export function DocsCatalogSearch({ label, empty, placeholder, entries, shortcut }: DocsCatalogSearchProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const [cursor, setCursor] = useState(0);
  const query = value.trim();
  // A module that names a language is shown as its mark, not repeated as words on every row.
  const index = useMemo(() => entries.map<Entry>(e => [
    e.label, e.kind, e.href, [LANGUAGES.has(e.module) ? undefined : e.module, e.owner].filter(Boolean).join(" · "), e.summary ?? "", e.details,
  ]), [entries]);
  const languages = useMemo(() => new Map(entries.map(e => [e.href, LANGUAGES.has(e.module) ? e.module as ApiLanguage : undefined])), [entries]);
  const items = useMemo(() => search(index, query), [index, query]);
  const active = cursor < items.length ? cursor : 0;
  // Name the language only when the results span more than one; otherwise it repeats on every row.
  const mixed = useMemo(() => new Set(items.map(item => languages.get(item[2]))).size > 1, [items, languages]);
  const open = focused && !!query;

  useEffect(() => {
    if (!shortcut) return;
    function key(event: KeyboardEvent) {
      if (event.key !== "/" || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.matches("input, textarea, select") || target.isContentEditable)) return;
      try { if (localStorage.getItem("apidocs-keys") === "off") return; } catch { /* Storage unavailable. */ }
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [shortcut]);

  const dismiss = useCallback(() => {
    input.current?.blur();
    setFocused(false);
  }, []);

  function move(next: number) {
    const row = (next + items.length) % items.length;
    setCursor(row);
    list.current?.children[row]?.scrollIntoView?.({ block: "nearest" });
  }

  return <search className={css.docSearch} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  }}>
    <input ref={input} type="search" role="combobox" placeholder={placeholder ?? label}
      aria-label={label} autoComplete="off" spellCheck={false} aria-autocomplete="list"
      aria-expanded={open} aria-controls={id} aria-activedescendant={open && items.length ? id + "-" + active : undefined}
      value={value} onFocus={() => setFocused(true)}
      onChange={event => {
        setValue(event.currentTarget.value);
        setCursor(0);
        if (list.current) list.current.scrollTop = 0;
      }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape") {
          event.preventDefault();
          setValue("");
          setCursor(0);
          event.currentTarget.blur();
        } else if (open && items.length) {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            move(active + (event.key === "ArrowDown" ? 1 : -1));
          } else if (event.key === "Enter") {
            event.preventDefault();
            (list.current?.children[active] as HTMLAnchorElement | undefined)?.click();
          }
        }
      }} />
    {shortcut && <kbd aria-hidden>/</kbd>}
    <div ref={list} id={id} role="listbox" aria-label={label} hidden={!open} className={css.list}>
      {open && items.map((entry, i) =>
        <SearchRow key={entry[2] + i} entry={entry} language={mixed ? languages.get(entry[2]) : undefined} id={id + "-" + i} index={i} selected={active === i}
          query={query} onMove={setCursor} dismiss={dismiss} />
      )}
    </div>
    {open && !items.length && <div role="status">{empty}</div>}
  </search>;
}

// Keep highlighting and context formatting off the cursor movement path.
const SearchRow = memo(function SearchRow({ entry, language, id, index, selected, query, onMove, dismiss }: {
  entry: Entry;
  language: ApiLanguage | undefined;
  id: string;
  index: number;
  selected: boolean;
  query: string;
  onMove: (index: number) => void;
  dismiss: () => void;
}) {
  const [name, kind, href, owner, summary, details] = entry;
  const { key, glyph, tone } = kindGlyph(kind);
  const prose = PROSE.has(kind.toLowerCase());
  return <a href={href} tabIndex={-1} id={id} role="option" aria-selected={selected}
    onPointerMove={event => { if (event.pointerType === "mouse" && !selected) onMove(index); }}
    onMouseDown={event => { if (event.button === 0) event.preventDefault(); }}
    onClick={dismiss}>
    {/* The kind is named in words beside the title; the glyph only helps the eye. */}
    <span aria-hidden className={css.glyph} style={{ color: "var(--eld-kind-" + tone + ")" }}>
      {key === "exception" ? <svg width="1.1em" height="1.1em" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={0.5} strokeLinejoin="round"><path d="M14.5 1.5 3.5 13.5h7.5L9 22.5l11.5-12.5H13z" /></svg> : glyph}
    </span>
    <code data-prose={prose || undefined}>{highlight(name, query)}</code>
    <span className={css.kind}>{kind}</span>
    <span className={css.docContext}>
      {language && <LanguageMark language={language} />}
      {/* A guide or section lives in a page, named in words; a declaration lives in a package or type. */}
      {owner && (prose ? <span className={css.summary}>{owner}</span> : <code className={css.owner}><QualifiedName name={owner} /></code>)}
      {summary && <span className={css.summary}>{summary}</span>}
    </span>
    {details && selected && <pre>{details}</pre>}
  </a>;
});
