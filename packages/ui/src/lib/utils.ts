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
 * Reuse the last stock variant in runs of similar controls. Cache only one
 * pair and never keep a caller's className or skip its conflict resolution.
 */
export function variantClasses<V, S>(variants: (props: { variant: V; size: S }) => string) {
  let last: { variant: V; size: S; classes: string } | undefined;
  return (variant: V, size: S, className?: string) => {
    if (className) return cn(variants({ variant, size }), className);
    if (last && last.variant === variant && last.size === size) return last.classes;
    const classes = cn(variants({ variant, size }));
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
