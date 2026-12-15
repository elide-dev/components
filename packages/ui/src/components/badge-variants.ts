import { badgeClasses as css } from "../lib/styles/badge";
import { cva } from "class-variance-authority";

/**
 * Badge class variants. Kept out of badge.tsx so that file exports only
 * components and Fast Refresh can preserve state on edit.
 */
export const badgeVariants = cva(
  css.base,
  {
    variants: {
      variant: {
        neutral: css.variantNeutral,
        primary: css.variantPrimary,
        supported: css.variantSupported,
        partial: css.variantPartial,
        missing: css.variantMissing,
      },
      size: {
        sm: css.sizeSm,
        md: css.sizeMd,
      },
    },
    defaultVariants: { variant: "neutral", size: "md" },
  },
);
