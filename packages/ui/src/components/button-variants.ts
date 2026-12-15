import { buttonClasses as css } from "../lib/styles/button";
import { cva } from "class-variance-authority";

/**
 * Button class variants. Kept out of button.tsx so that file exports only
 * components and Fast Refresh can preserve state on edit.
 *
 * `gradient` is the purple-to-rose CTA (the "Install" button). `changelog` is the
 * softly tinted accent affordance used in the docs nav.
 *
 * Edges are hard: a 1px rim with clear contrast against both the face and the
 * page, and no blurred shadow around it (`outline` has none at all).
 *
 * The hover surface (including its border and shadow) fades on ::before.
 * Its isolated negative stack keeps it behind the label without extra markup,
 * including when the classes are composed onto an anchor. The hit area stays
 * still on hover. Only a deliberate press scales the control.
 */
export const buttonVariants = cva(
  css.base,
  {
    variants: {
      variant: {
        primary: css.variantPrimary,
        gradient: css.variantGradient,
        outline: css.variantOutline,
        ghost: css.variantGhost,
        changelog: css.variantChangelog,
      },
      size: {
        sm: css.sizeSm,
        md: css.sizeMd,
        lg: css.sizeLg,
        icon: css.sizeIcon,
        "icon-sm": css.sizeIconSm,
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
