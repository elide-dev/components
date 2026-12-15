import { badgeClasses as css } from "../lib/styles/badge";
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { variantClasses } from "../lib/utils";
import { badgeVariants } from "./badge-variants";

const classesFor = variantClasses(badgeVariants);

/**
 * Badge — leaf primitive. Includes the API-reference status tones
 * (supported / partial / missing) used across the docs reference pages.
 */
export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  /** Show a leading status dot (auto-colored to the variant). */
  dot?: boolean;
}

export function Badge({ className, variant, size, dot, children, ...props }: BadgeProps) {
  return (
    <span className={classesFor(variant, size, className)} {...props}>
      {dot ? <span className={css.dot} /> : null}
      {children}
    </span>
  );
}
