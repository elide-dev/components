import { symbolOutlineClasses as css } from "../lib/styles/symbol-outline";
import { useState } from "react";
import { Explorer, type ExplorerLabels } from "../lib/explorer";
import { cn } from "../lib/utils";
import { ApiSymbolDetails, type ApiSymbol } from "./api-symbol-details";

export interface SymbolOutlineProps {
  symbols: readonly ApiSymbol[];
  labels: ExplorerLabels & { references: string };
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
}

/** Stable identities are supplied by the host. A missing overload stays missing across version switches. */
export function SymbolOutline({ symbols, labels, selectedId, onSelect, className }: SymbolOutlineProps) {
  const [local, setLocal] = useState<string>();
  const id = selectedId === undefined ? local : selectedId;
  const active = symbols.find(symbol => symbol.id === id);
  return (
    <div className={cn(css.layout, className)}>
      <Explorer labels={labels} selectedId={id} onSelect={key => {
        if (selectedId === undefined) setLocal(key);
        onSelect?.(key);
      }} items={symbols.map(symbol => ({
        id: symbol.id, groups: [symbol.module, symbol.owner], label: symbol.signature,
        kind: symbol.kind, stat: symbol.references === undefined ? undefined : symbol.references + " " + labels.references,
      }))} />
      {active && <ApiSymbolDetails symbol={active} />}
    </div>
  );
}
