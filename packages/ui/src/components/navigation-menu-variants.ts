import { navigationMenuClasses as css } from "../lib/styles/navigation-menu";
import { cva } from "class-variance-authority"

/**
 * Trigger style shared by NavigationMenuTrigger and standalone links styled to
 * match. Kept out of navigation-menu.tsx so that file exports only components
 * and Fast Refresh can preserve state on edit.
 */
export const navigationMenuTriggerStyle = cva(
  css.base
)
