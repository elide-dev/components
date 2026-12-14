import { useEffect, useId, useMemo, useRef, useState } from "react";
import { search, type Entry } from "@elide-dev/code-core/doclet-search";

export interface DocsCatalogSearchProps {
  label: string;
  empty: string;
  placeholder?: string;
  /** Bind / outside editable fields. Enable for the primary search on a page. */
  shortcut?: boolean;
  entries: readonly {
    module: string; label: string; href: string; kind: string;
    owner?: string; summary?: string; details?: string;
  }[];
}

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
  const index = useMemo(() => entries.map<Entry>(e => [
    e.label, e.kind, e.href, [e.module, e.owner].filter(Boolean).join(" · "), e.summary ?? "", e.details,
  ]), [entries]);
  const items = useMemo(() => search(index, query), [index, query]);
  const active = cursor < items.length ? cursor : 0;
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

  function move(next: number) {
    const row = (next + items.length) % items.length;
    setCursor(row);
    list.current?.children[row]?.scrollIntoView?.({ block: "nearest" });
  }

  return <div className="eld-doc-search" role="search" onBlur={event => {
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
    <div ref={list} id={id} role="listbox" aria-label={label} hidden={!open}>
      {open && items.map(([name, kind, href, owner, summary, details], i) =>
        <a href={href} tabIndex={-1} key={href + i} id={id + "-" + i} role="option" aria-selected={active === i}
          onPointerMove={event => { if (event.pointerType === "mouse") setCursor(i); }}
          onMouseDown={event => { if (event.button === 0) event.preventDefault(); }}
          onClick={() => { input.current?.blur(); setFocused(false); }}>
          <code>{highlight(name, query)}</code><span>{kind}</span>
          <span className="eld-doc-context">{owner}{owner && summary && ": "}{summary}</span>
          {details && i === active && <pre>{details}</pre>}
        </a>
      )}
    </div>
    {open && !items.length && <div role="status">{empty}</div>}
  </div>;
}
