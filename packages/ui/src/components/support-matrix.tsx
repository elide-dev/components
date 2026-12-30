import { supportMatrixClasses as css } from "../lib/styles/support-matrix";
import * as React from "react";
import { Check, CircleDot, X, type IconComponent } from "../lib/icons";
import { cn, keyed } from "../lib/utils";
import { useMessages } from "../i18n/context";
import type { Messages } from "../i18n/messages";

/**
 * SupportMatrix — composite. The bordered reference table used on API pages to
 * show per-method support ("Method support", node:fs and friends). Status is
 * conveyed with an icon *and* an accessible label — never color alone.
 */
export type SupportStatus = "yes" | "no" | "partial";

export interface SupportRow {
  method: React.ReactNode;
  status: SupportStatus;
  notes?: React.ReactNode;
}

export interface SupportMatrixColumn {
  key: string;
  label: string;
  /** Omitted/start follows reading direction; left remains a physical override. */
  align?: "start" | "left" | "center";
}

export interface SupportMatrixProps extends React.ComponentProps<"div"> {
  columns?: SupportMatrixColumn[];
  rows: SupportRow[];
  /** Accessible table name. Visually hidden — the visible heading lives outside the table. */
  caption?: string;
}

const STATUS_META: Record<SupportStatus, { messageKey: keyof Messages["supportMatrix"]; icon: IconComponent; color: string }> = {
  yes: { messageKey: "supported", icon: Check, color: "var(--success-emphasis)" },
  no: { messageKey: "notSupported", icon: X, color: "var(--subtle-foreground)" },
  partial: { messageKey: "partial", icon: CircleDot, color: "var(--warning-emphasis)" },
};

export function SupportMatrix({
  columns,
  rows,
  caption,
  className,
  ...props
}: SupportMatrixProps) {
  const m = useMessages();
  const resolvedColumns: SupportMatrixColumn[] = columns ?? [
    { key: "method", label: m.supportMatrix.method },
    { key: "status", label: m.supportMatrix.status, align: "center" },
    { key: "notes", label: m.supportMatrix.notes },
  ];
  return (
    <div className={cn(css.layout, className)} {...props}>
      <table className={css.table}>
        <caption className={css.srOnly}>{caption ?? m.supportMatrix.caption}</caption>
        <thead className={css.thead}>
          <tr className={css.row}>
            {resolvedColumns.map((column, index) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  css.th,
                  index === 2 && css.notesHeading,
                  column.align === "center" ? css.textCenter : column.align === "left" ? css.textLeft : css.textStart,
                )}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {/* Rows carry no ids — key by the method name when it's a string
              (the common case), disambiguated for repeats via `keyed`. */}
          {keyed(rows, (row) => (typeof row.method === "string" ? row.method : row.status)).map(
            ({ item: row, key }) => {
            const status = STATUS_META[row.status];
            const StatusIcon = status.icon;
            const statusLabel = m.supportMatrix[status.messageKey];
            return (
              <tr key={key} className={cn(css.row, css.tr)}>
                <td className={css.td}><bdi dir="ltr">{row.method}</bdi></td>
                <td className={css.tdPx4Py25}>
                  <StatusIcon
                    role="img"
                    aria-label={statusLabel}
                    className={css.statusIcon}
                    style={{ color: status.color }}
                  />
                </td>
                <td className={css.tdPx4Py252}>{row.notes}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
