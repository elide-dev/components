import type { ReactNode } from "react";
import { changeIndicatorClasses as css } from "../lib/styles/change-indicator";
import { cn } from "../lib/utils";

export type ChangeDirection = "up" | "down" | "flat";
export type ChangeTone = "improved" | "regressed" | "neutral";

export interface ChangeIndicatorProps {
  /** Which way the value went. */
  direction: ChangeDirection;
  /** Whether that is good. It is separate from the direction, because a time that fell improved. */
  tone: ChangeTone;
  /** The size of the change, formatted by the host: "0.9 pts", "12%", "3 tests". */
  amount: string;
  /** The change in words for a screen reader, such as "Up 0.9 points". */
  label: string;
  /** What the value is compared with, such as "since Dec 24". */
  since?: ReactNode;
  className?: string;
}

const signs = { up: "↑", down: "↓", flat: "≈" };
const inks = { improved: css.improvedInk, regressed: css.regressedInk, neutral: css.neutralInk };

/** How a value moved since an earlier one. The sign is the direction and the color is the judgment. */
export function ChangeIndicator({ direction, tone, amount, label, since, className }: ChangeIndicatorProps) {
  return (
    <span data-direction={direction} data-tone={tone} className={cn(css.root, className)}>
      <span className={cn(css.move, css[tone])}>
        <span className={css.srOnly}>{label}</span>
        <span aria-hidden="true" className={inks[tone]}>{signs[direction]}</span>
        <span aria-hidden="true">{amount}</span>
      </span>
      {since !== undefined && <span>{since}</span>}
    </span>
  );
}
