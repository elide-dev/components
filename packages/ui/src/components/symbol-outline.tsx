import { symbolOutlineClasses as css } from "../lib/styles/symbol-outline";
import { useMemo, useState } from "react";
import { Explorer, type ExplorerLabels } from "../lib/explorer";
import { mergeClassName } from "../lib/utils";
import { kindGlyph } from "@elide-dev/code-core/doclet";
import { ApiSymbolDetails, type ApiSymbol } from "./api-symbol-details";
import { ApiKindGlyph } from "./doclet";

export interface SymbolOutlineProps {
  symbols: readonly ApiSymbol[];
  /** `reference` is the singular, for a count of one; `references` the plural. */
  labels: ExplorerLabels & { references: string; reference?: string };
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
}

/** Stable identities are supplied by the host. A missing overload stays missing across version switches. */
export function SymbolOutline({ symbols, labels, selectedId, onSelect, className }: SymbolOutlineProps) {
  const [local, setLocal] = useState<string>();
  const id = selectedId === undefined ? local : selectedId;
  const active = id == null ? undefined : symbols.find(symbol => symbol.id === id);
  const items = useMemo(() => symbols.map(symbol => ({
    id: symbol.id, groups: [symbol.module, symbol.owner], label: symbol.signature,
    kind: symbol.kind,
    // A known kind is a glyph; a kind the table does not know, such as an unresolved reference, is named in caution ink.
    ...(kindGlyph(symbol.kind).known ? { glyph: <ApiKindGlyph kind={symbol.kind} /> }
      : { glyph: <span aria-hidden style={{ color: "var(--signal-caution-ink)" }}>?</span>, note: symbol.kind }),
    stat: symbol.references === undefined ? undefined
      : symbol.references + " " + (symbol.references === 1 && labels.reference ? labels.reference : labels.references),
    statQuiet: symbol.references === 0,
  })), [symbols, labels.references, labels.reference]);
  return (
    <div className={mergeClassName(css.layout, className)}>
      <Explorer symbols labels={labels} selectedId={id} onSelect={key => {
        if (selectedId === undefined) setLocal(key);
        onSelect?.(key);
      }} items={items} />
      {active && <ApiSymbolDetails symbol={active} />}
    </div>
  );
}
