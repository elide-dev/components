import { useId, useState, type ReactNode } from "react";
import { dataTableClasses as css } from "../lib/styles/data-table";
import { cn } from "../lib/utils";

export interface DataTableColumn {
  id: string;
  label: string;
  numeric?: boolean;
}

export interface DataTableRow {
  id: string;
  /** Indexed by column ID so reordering or hiding columns preserves the association. */
  cells: Readonly<Record<string, ReactNode>>;
}

export interface DataTableDisclosure {
  /** Positive number of rows to show initially. Omit disclosure for server pagination. */
  limit: number;
  more: string;
  less: string;
}

export interface DataTableProps {
  caption: string;
  columns: readonly DataTableColumn[];
  rows: readonly DataTableRow[];
  empty: ReactNode;
  disclosure?: DataTableDisclosure;
  className?: string;
}

/** A semantic table for supplied rows. The host owns ordering, filtering and data fetching. */
export function DataTable({ caption, columns, rows, empty, disclosure, className }: DataTableProps) {
  const tableId = useId();
  const [expanded, setExpanded] = useState(false);
  const limit = disclosure?.limit ?? 0;
  const collapsible = Number.isInteger(limit) && limit > 0 && rows.length > limit;
  const visible = collapsible && !expanded ? rows.slice(0, limit) : rows;
  return (
    <div className={cn(css.root, className)}>
      <div className={css.scroll}>
        <table id={tableId} className={css.table}>
          <caption className={css.caption}>{caption}</caption>
          <thead>
            <tr>{columns.map(column => (
              <th key={column.id} scope="col" className={cn(css.heading, column.numeric && css.numeric)}>
                {column.label}
              </th>
            ))}</tr>
          </thead>
          <tbody>
            {visible.map(row => (
              <tr key={row.id}>
                {columns.map(column => (
                  <td key={column.id} className={cn(css.cell, column.numeric && css.numeric)}>
                    {Object.hasOwn(row.cells, column.id) ? row.cells[column.id] : null}
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan={columns.length} className={css.empty}>{empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {collapsible && disclosure && (
        <button type="button" className={css.toggle} aria-expanded={expanded} aria-controls={tableId}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? disclosure.less : disclosure.more}
        </button>
      )}
    </div>
  );
}
