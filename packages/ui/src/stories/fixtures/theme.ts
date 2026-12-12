import { useSyncExternalStore } from "react";

const scheme = window.matchMedia("(prefers-color-scheme: dark)");

export function resolveTheme(choice: unknown) {
  if (choice === "light" || choice === "dark") return choice;
  return scheme.matches ? "dark" : "light";
}

export function subscribeToScheme(listener: () => void) {
  scheme.addEventListener("change", listener);
  return () => scheme.removeEventListener("change", listener);
}

export function useResolvedTheme(choice: unknown) {
  return useSyncExternalStore(subscribeToScheme, () => resolveTheme(choice));
}
