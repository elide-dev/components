import { commandPaletteClasses as css } from "../lib/styles/command-palette";
import { IslandContext } from "./island-context";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Search, CornerDownLeft } from "lucide-react";
import { cn } from "../lib/utils";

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
  onSelect?: () => void;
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
}

const groupHeadingCls =
  css.groupHeadingCls;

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
  return (
    <button
      type="button"
      onMouseMove={() => { if (!active) onActivate(index); }}
      onClick={() => onSelect(item)}
      className={cn(
        css.action,
        active && css.activeItem,
      )}
    >
      <span
        className={cn(
          css.label,
          active ? css.textPrimaryEmphasis : css.textMutedForeground,
        )}
      >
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
      <CornerDownLeft
        aria-hidden="true"
        className={cn(
          css.cornerDownLeft,
          active ? css.visible : css.invisible,
        )}
      />
    </button>
  );
});

export function CommandPalette({
  open,
  onOpenChange,
  groups,
  placeholder,
  emptyMessage,
  filter = true,
}: CommandPaletteProps) {
  const m = useMessages();
  const { locale: language, direction } = useLocale();
  const [query, setQuery] = React.useState("");

  const filtered = React.useMemo(() => {
    if (!filter || !query.trim()) return groups;
    const q = query.normalize("NFC").toLocaleLowerCase(language);
    const match = (i: CommandItem) => {
      const hay = i.keywords ?? (typeof i.title === "string" ? i.title : "");
      return `${hay} ${i.subtitle ?? ""}`.normalize("NFC").toLocaleLowerCase(language).includes(q);
    };
    return groups
      .map((g) => ({ ...g, items: g.items.filter(match) }))
      .filter((g) => g.items.length > 0);
  }, [groups, query, filter, language]);

  // Flatten for keyboard navigation across groups.
  const flat = React.useMemo(() => filtered.flatMap((g) => g.items), [filtered]);
  const indexedGroups = React.useMemo(() => {
    let offset = 0;
    return filtered.map(group => {
      const indexed = { group, offset };
      offset += group.items.length;
      return indexed;
    });
  }, [filtered]);
  // The active row belongs to one query and open state: a new query or a reopen
  // starts from the first row, derived during render rather than reset by an effect.
  const [activeState, setActiveState] = React.useState({ index: 0, query, open });
  const active = activeState.query === query && activeState.open === open ? activeState.index : 0;
  const setActive = React.useCallback(
    (next: number | ((index: number) => number)) =>
      setActiveState((state) => {
        const current = state.query === query && state.open === open ? state.index : 0;
        return { index: typeof next === "function" ? next(current) : next, query, open };
      }),
    [query, open],
  );

  const select = React.useCallback((item: CommandItem | undefined) => {
    if (!item) return;
    item.onSelect?.();
    onOpenChange?.(false);
  }, [onOpenChange]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229 || flat.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % flat.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + flat.length) % flat.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      select(flat[active]);
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal container={React.useContext(IslandContext)?.portal}>
        <DialogPrimitive.Backdrop data-slot="command-palette-overlay" data-eld-motion="backdrop" className={css.overlay} />
        <DialogPrimitive.Popup
          data-slot="command-palette-content" lang={language} dir={direction}
          data-eld-motion="popup"
          aria-label={m.commandPalette.label}
          onKeyDown={onKeyDown}
          className={cn(
            css.content,
            css.panel,
            css.panelShadow,
          )}
        >
          <div className={css.layout}>
            <Search className={css.search} />
            {/* Let the dialog capture the invoker before focusing this input. */}
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder ?? m.commandPalette.placeholder}
              aria-label={placeholder ?? m.commandPalette.placeholder}
              className={css.input}
            />
            <kbd className={css.kbd}>
              esc
            </kbd>
          </div>

          <div className={css.layoutFlexMaxH320px}>
            {flat.length === 0 ? (
              <div className={css.layoutPx25Py6}>
                {emptyMessage ?? m.commandPalette.empty}
              </div>
            ) : (
              indexedGroups.map(({ group, offset }) => (
                <div key={group.heading}>
                  <div className={groupHeadingCls}>{group.heading}</div>
                  {group.items.map((item, index) => (
                    <CommandRow
                      key={item.id}
                      item={item}
                      index={offset + index}
                      active={offset + index === active}
                      onActivate={setActive}
                      onSelect={select}
                    />
                  ))}
                </div>
              ))
            )}
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
