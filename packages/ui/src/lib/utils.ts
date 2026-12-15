import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge conditional + conflicting Tailwind classes. Standard shadcn helper. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Use only for static, conflict-free defaults. Defer initializing Tailwind's
 * merge tables until a consumer actually supplies an override.
 */
export function mergeClassName(defaults: string, className: ClassValue) {
  return className ? cn(defaults, className) : defaults;
}

/**
 * Reuse two stock styles so lists and toggles can alternate between them.
 * Always resolve caller overrides separately and never retain them.
 */
export function variantClasses<V, S>(
  variants: (props: { variant: V; size: S }) => string,
  resolve?: (classes: string, size: S) => string,
) {
  let last: { variant: V; size: S; classes: string } | undefined;
  let previous: typeof last;
  return (variant: V, size: S, className?: string) => {
    if (className) return cn(variants({ variant, size }), className);
    if (last && last.variant === variant && last.size === size) return last.classes;
    if (previous && previous.variant === variant && previous.size === size) return previous.classes;
    const stock = variants({ variant, size });
    const classes = resolve ? resolve(stock, size) : stock;
    previous = last;
    last = { variant, size, classes };
    return classes;
  };
}

/**
 * Stable React keys for items with no id: `base(item)` disambiguated by an
 * occurrence counter, so keys follow content when the list reorders or filters
 * (unlike array indexes) and stay unique when two items share a base.
 */
export function keyed<T>(
  items: readonly T[],
  base: (item: T) => string,
): { item: T; key: string }[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const b = base(item);
    const n = seen.get(b) ?? 0;
    seen.set(b, n + 1);
    return { item, key: n === 0 ? b : `${b}~${n}` };
  });
}
