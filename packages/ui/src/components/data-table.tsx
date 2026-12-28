import { SummaryNumber } from "./summary-number";
import { useId, useMemo, useState, type ReactNode } from "react";
import { useLocale } from "../i18n/locale-context";
import { ArrowDown, ArrowUp } from "../lib/icons";
import { dataTableClasses as css } from "../lib/styles/data-table";
import { cn } from "../lib/utils";

export interface DataTableColumn {
  id: string;
  label: string;
  /** Align figures and summarize raw numbers. Sorting still uses the original value. */
  numeric?: boolean;
  /** Pressing the heading sorts by this column. Rows sort by their `order` value for it. */
  sortable?: boolean;
  /** The direction of the first press. Default "ascending". */
  first?: SortDirection;
}

export type SortDirection = "ascending" | "descending";
export type SortValue = string | number;
export interface DataTableSort {
  column: string;
  direction: SortDirection;
}

export interface DataTableRow {
  id: string;
  /** Indexed by column ID so reordering or hiding columns preserves the association. */
  cells: Readonly<Record<string, ReactNode>>;
  /** What each sortable column sorts by. A string or number cell needs none. A row without a value stays last. */
  order?: Readonly<Record<string, SortValue>>;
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
  /** The first order, for a table that sorts its own rows. */
  defaultSort?: DataTableSort;
  /** The host orders the rows, for example on a server. The table shows `sort` and only reports presses. */
  hostSorted?: boolean;
  /** The order the rows already have when the host sorts them. */
  sort?: DataTableSort;
  /** Called with undefined when the rows return to the given order. */
  onSortChange?: (sort: DataTableSort | undefined) => void;
  className?: string;
}

type Key = SortValue | undefined;
const missing = (value: Key): value is undefined => value === undefined || value === "" || Number.isNaN(value);

function orderOf(row: DataTableRow, column: string): Key {
  if (row.order && Object.hasOwn(row.order, column)) return row.order[column];
  const cell = Object.hasOwn(row.cells, column) ? row.cells[column] : undefined;
  return typeof cell === "string" || typeof cell === "number" ? cell : undefined;
}

/** Stable, with missing values last in both directions. */
function sorted(rows: readonly DataTableRow[], sort: DataTableSort, locale: string) {
  const text = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const sign = sort.direction === "ascending" ? 1 : -1;
  return rows.map(row => ({ row, key: orderOf(row, sort.column) })).sort((a, b) => {
    if (missing(a.key) || missing(b.key)) return Number(missing(a.key)) - Number(missing(b.key));
    return sign * (typeof a.key === "number" && typeof b.key === "number" ? a.key - b.key : text.compare(String(a.key), String(b.key)));
  }).map(({ row }) => row);
}

/** The next order when a heading is pressed: its first direction, the other one, then the rows as given. */
function pressed(column: DataTableColumn, now: DataTableSort | undefined): DataTableSort | undefined {
  const first = column.first ?? "ascending";
  if (now?.column !== column.id) return { column: column.id, direction: first };
  return now.direction === first ? { column: column.id, direction: first === "ascending" ? "descending" : "ascending" } : undefined;
}

interface HeadingProps {
  column: DataTableColumn;
  sort: DataTableSort | undefined;
  onPress: (column: DataTableColumn) => void;
}

function Heading({ column, sort, onPress }: HeadingProps) {
  const direction = sort?.column === column.id ? sort.direction : undefined;
  const Icon = (direction ?? column.first) === "descending" ? ArrowDown : ArrowUp;
  return (
    <th scope="col" aria-sort={column.sortable ? direction ?? "none" : undefined}
      className={cn(css.heading, column.numeric ? css.numeric : css.start)}>
      {column.sortable ? (
        <button type="button" onClick={() => onPress(column)}
          className={cn(css.sort, column.numeric && css.sortNumeric, direction && css.sortActive)}>
          {column.label}
          <Icon aria-hidden size={12} className={direction ? css.sortIcon : css.sortIdle} />
        </button>
      ) : column.label}
    </th>
  );
}

/** A semantic table for supplied rows. The host owns filtering and data fetching, and ordering unless a column is sortable. */
export function DataTable({ caption, columns, rows, empty, disclosure, defaultSort, hostSorted = false, sort: given, onSortChange, className }: DataTableProps) {
  const tableId = useId();
  const [expanded, setExpanded] = useState(false);
  const { locale } = useLocale();
  const [own, setOwn] = useState(defaultSort);
  const sort = hostSorted ? given : own;
  const ordered = useMemo(() => sort && !hostSorted ? sorted(rows, sort, locale) : rows, [rows, sort, hostSorted, locale]);
  const press = (column: DataTableColumn) => {
    const next = pressed(column, sort);
    if (!hostSorted) setOwn(next);
    onSortChange?.(next);
  };
  const limit = disclosure?.limit ?? 0;
  const collapsible = Number.isInteger(limit) && limit > 0 && rows.length > limit;
  const visible = collapsible && !expanded ? ordered.slice(0, limit) : ordered;
  return (
    <div className={cn(css.root, className)}>
      <div className={css.scroll}>
        <table id={tableId} className={css.table}>
          <caption className={css.caption}>{caption}</caption>
          <thead>
            <tr>{columns.map(column => (
              <Heading key={column.id} column={column} sort={sort} onPress={press} />
            ))}</tr>
          </thead>
          <tbody>
            {visible.map(row => (
              <tr key={row.id}>
                {columns.map(column => {
                  const cell = Object.hasOwn(row.cells, column.id) ? row.cells[column.id] : null;
                  return (
                    <td key={column.id} className={cn(css.cell, column.numeric && css.numeric)}>
                      {column.numeric && typeof cell === "number" ? <SummaryNumber value={cell} /> : cell}
                    </td>
                  );
                })}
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
