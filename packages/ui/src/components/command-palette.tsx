import { commandPaletteClasses as css } from "../lib/styles/command-palette";
import { IslandContext } from "./island-context";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Search, CornerDownLeft, X } from "lucide-react";

/**
 * CommandPalette — the ⌘K spotlight search overlay (direction 1b in the docs
 * mockups). Built on the Base UI Dialog primitive (the repo's overlay base) and
 * themed with CSS custom properties. Presentational + keyboard-navigable: it filters,
 * arrow-keys through a flat list, and selects on Enter/click. Wiring a global
 * ⌘K shortcut is left to the consumer so the primitive stays reusable.
 */
export interface CommandItem {
  id: string;
  title: React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Plain text used for filtering (falls back to `title` when it's a string). */
  keywords?: string;
  href?: string;
  onSelect?: (() => void) | undefined;
}

export interface CommandGroup {
  heading: string;
  items: CommandItem[];
}

export interface CommandPaletteProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  groups: CommandGroup[];
  placeholder?: string;
  emptyMessage?: string;
  /** Filter items by the query against title/keywords/subtitle. Default true. */
  filter?: boolean;
  /** Supply both to drive a remote search. Set filter=false to preserve ranking. */
  query?: string;
  onQueryChange?: (value: string) => void;
  label?: string;
  inputLabel?: string;
  closeLabel?: string;
  /** Announced while the host loads or reports results. */
  status?: React.ReactNode;
  footer?: React.ReactNode;
}

const activeAction = `${css.action} ${css.activeItem}`;
const activeIcon = `${css.label} ${css.textPrimaryEmphasis}`;
const inactiveIcon = `${css.label} ${css.textMutedForeground}`;
const returnIcon = <CornerDownLeft aria-hidden="true" className={`${css.cornerDownLeft} ${css.visible}`} />;
const hiddenIcon = <CornerDownLeft aria-hidden="true" className={`${css.cornerDownLeft} ${css.invisible}`} />;

interface CommandRowProps {
  item: CommandItem;
  index: number;
  active: boolean;
  onActivate: (index: number) => void;
  onSelect: (item: CommandItem) => void;
}

// Navigation changes only the previous and next active rows. Keep their label
// width fixed as well, so moving the cursor does not lay out the list again.
const CommandRow = React.memo(function CommandRow({
  item,
  index,
  active,
  onActivate,
  onSelect,
}: CommandRowProps) {
  const content = (
    <>
      <span className={active ? activeIcon : inactiveIcon}>
        {item.icon}
      </span>
      <span className={css.labelMinW0Flex1}>
        <span className={css.labelBlockTruncate}>
          {item.title}
        </span>
        {item.subtitle ? (
          <span className={css.labelBlockTruncate2}>
            {item.subtitle}
          </span>
        ) : null}
      </span>
      {/* Visibility reserves the icon's space without the SVG layout work that
          Chrome performs when its opacity changes. */}
      {active ? returnIcon : hiddenIcon}
    </>
  );
  const props = {
    onMouseMove: () => { if (!active) onActivate(index); },
    onClick: () => onSelect(item),
    className: active ? activeAction : css.action,
    "data-command-index": index,
  };
  return item.href
    ? <a href={item.href} {...props}>{content}</a>
    : <button type="button" {...props}>{content}</button>;
});

// Only groups containing the old or new selection need to visit their rows.
const CommandSection = React.memo(function CommandSection({ group, offset, active, onActivate, onSelect }: {
  group: CommandGroup;
  offset: number;
  active: number;
  onActivate: CommandRowProps["onActivate"];
  onSelect: CommandRowProps["onSelect"];
}) {
  return <div>
    <div className={css.groupHeadingCls}>{group.heading}</div>
    {group.items.map((item, index) => (
      <CommandRow key={item.id} item={item} index={offset + index} active={index === active}
        onActivate={onActivate} onSelect={onSelect} />
    ))}
  </div>;
});

function useCommandNavigation(query: string, open: boolean | undefined, count: number) {
  const results = React.useRef<HTMLDivElement>(null);
  // The active row belongs to one query and open state: a new query or a reopen
  // starts from the first row, derived during render rather than reset by an effect.
  const [activeState, setActiveState] = React.useState({ index: 0, query, open });
  if (activeState.query !== query || activeState.open !== open ||
    (activeState.index > 0 && activeState.index >= count)) {
    setActiveState({ index: 0, query, open });
  }
  const active = activeState.index;
  const setActive = React.useCallback((index: number) => {
    setActiveState(state => ({ ...state, index }));
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229 || count === 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + count) % count;
      setActive(next);
      results.current?.querySelector<HTMLElement>(`[data-command-index="${next}"]`)?.scrollIntoView?.({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      results.current?.querySelector<HTMLElement>(`[data-command-index="${active}"]`)?.click();
    }
  };

  return { active, setActive, results, onKeyDown };
}

export function CommandPalette({
  open,
  onOpenChange,
  groups,
  placeholder,
  emptyMessage,
  filter = true,
  query: controlledQuery,
  onQueryChange,
  label,
  inputLabel,
  closeLabel,
  status,
  footer,
}: CommandPaletteProps) {
  const m = useMessages();
  const { locale: language, direction } = useLocale();
  const [localQuery, setLocalQuery] = React.useState("");
  const query = controlledQuery ?? localQuery;

  const searching = filter && !!query.trim();
  // Normalize once per search session, without indexing an idle palette.
  const labels = React.useMemo(() => {
    if (!searching) return null;
    return groups.map(group => group.items.map(item => {
      const title = item.keywords ?? (typeof item.title === "string" ? item.title : "");
      return `${title} ${item.subtitle ?? ""}`.normalize("NFC").toLocaleLowerCase(language);
    }));
  }, [groups, searching, language]);

  const filtered = React.useMemo(() => {
    if (!labels) return groups;
    const q = query.normalize("NFC").toLocaleLowerCase(language);
    return groups
      .map((g, i) => ({ ...g, items: g.items.filter((_, j) => labels[i]![j]!.includes(q)) }))
      .filter((g) => g.items.length > 0);
  }, [groups, query, labels, language]);

  const { indexedGroups, count } = React.useMemo(() => {
    let offset = 0;
    const indexedGroups = filtered.map(group => {
      const indexed = { group, offset };
      offset += group.items.length;
      return indexed;
    });
    return { indexedGroups, count: offset };
  }, [filtered]);
  const { active, setActive, results, onKeyDown } = useCommandNavigation(query, open, count);

  const select = React.useCallback((item: CommandItem | undefined) => {
    if (!item) return;
    item.onSelect?.();
    onOpenChange?.(false);
  }, [onOpenChange]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal container={React.useContext(IslandContext)?.portal}>
        <DialogPrimitive.Backdrop data-slot="command-palette-overlay" data-eld-motion="backdrop" className={css.overlay} />
        <DialogPrimitive.Popup
          data-slot="command-palette-content" lang={language} dir={direction}
          data-eld-motion="popup"
          aria-label={label ?? m.commandPalette.label}
          className={`${css.content} ${css.panel} ${css.panelShadow}`}
        >
          <div className={css.layout}>
            <Search className={css.search} />
            {/* Let the dialog capture the invoker before focusing this input. */}
            <input
              value={query}
              onKeyDown={onKeyDown}
              onChange={(e) => {
                const value = e.currentTarget.value;
                if (controlledQuery === undefined) setLocalQuery(value);
                onQueryChange?.(value);
              }}
              placeholder={placeholder ?? m.commandPalette.placeholder}
              aria-label={inputLabel ?? placeholder ?? m.commandPalette.placeholder}
              className={css.input}
            />
            {closeLabel ? (
              <DialogPrimitive.Close aria-label={closeLabel} className={css.kbd}><X size={16} /></DialogPrimitive.Close>
            ) : <kbd className={css.kbd}>
              esc
            </kbd>}
          </div>

          {status !== undefined && <div role="status" className={css.groupHeadingCls}>{status}</div>}
          <div ref={results} className={css.layoutFlexMaxH320px}>
            {count === 0 ? status ? null : (
              <div className={css.layoutPx25Py6}>
                {emptyMessage ?? m.commandPalette.empty}
              </div>
            ) : (
              indexedGroups.map(({ group, offset }) => (
                <CommandSection key={group.heading} group={group} offset={offset}
                  active={active >= offset && active < offset + group.items.length ? active - offset : -1}
                  onActivate={setActive} onSelect={select} />
              ))
            )}
          </div>
          {footer}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
