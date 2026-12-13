import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { variantClasses } from "../lib/utils";
import { badgeVariants } from "./badge-variants";

// Both stock font sizes supply their own line height. A null size opts out.
const classesFor = variantClasses(badgeVariants, (classes, _variant, size = "md") =>
  size === "sm" || size === "md" ? classes.replace(" leading-none ", " ") : classes,
);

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
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}
