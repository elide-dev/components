import { tabsClasses as css } from "../lib/styles/tabs";
import { cva } from "class-variance-authority"

/**
 * TabsList class variants. Kept out of tabs.tsx so that file exports only
 * components and Fast Refresh can preserve state on edit.
 */
export const tabsListVariants = cva(
  css.base,
  {
    variants: {
      variant: {
        default: css.variantDefault,
        line: css.variantLine,
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)
