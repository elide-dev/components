// Shipped Tier 1 families in COMPONENTS.md. Each key is also a public
// @elide-dev/components/components/* entry and a separate browser measurement.
export const primitives = [
  "button", "badge", "separator", "switch", "native-select", "select",
  "accordion", "tabs", "scroll-area", "tooltip", "popover", "anchored-popover",
  "dropdown-menu", "navigation-menu", "dialog", "sheet",
] as const;
export type Primitive = typeof primitives[number];
export const steps = 16;
