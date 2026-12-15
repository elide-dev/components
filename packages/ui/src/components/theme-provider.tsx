import { IslandContext } from "./island-context";
import * as React from "react";
import { ThemeContext, ThemePreferenceContext, type Theme, type ThemePreference, type ThemeContextValue } from "./theme-context";

export interface ThemeProviderProps {
  children: React.ReactNode;
  /** Fallback for server rendering, islands and browsers without matchMedia. */
  defaultTheme?: Theme;
  storageKey?: string;
}

function normalize(value: string | null): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

function readPreference(key: string): ThemePreference {
  try {
    return normalize(window.localStorage.getItem(key));
  } catch {
    return "system";
  }
}

const query = "(prefers-color-scheme: dark)";
function subscribe(listener: () => void) {
  const media = window.matchMedia?.(query);
  media?.addEventListener("change", listener);
  return () => media?.removeEventListener("change", listener);
}
function systemTheme() {
  if (typeof window === "undefined") return undefined;
  const media = window.matchMedia?.(query);
  return media ? (media.matches ? "dark" : "light") : undefined;
}
const serverTheme = () => undefined;

/** Persist explicit choices. System follows the OS without writing its resolved color back. */
export function ThemeProvider({ children, defaultTheme = "dark", storageKey = "eld-theme" }: ThemeProviderProps) {
  const island = React.useContext(IslandContext);
  const [preference, update] = React.useState<ThemePreference>(() => island ? defaultTheme : readPreference(storageKey));
  const system = React.useSyncExternalStore(subscribe, systemTheme, serverTheme);
  const theme = preference === "system" ? system ?? defaultTheme : preference;
  const setPreference = React.useCallback((next: ThemePreference) => {
    update(next);
    if (!island) {
      try { window.localStorage.setItem(storageKey, next); } catch { /* In-memory preference only. */ }
    }
  }, [island, storageKey]);

  React.useEffect(() => {
    if (island) return;
    function changed(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) update(normalize(event.newValue));
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [island, storageKey]);

  React.useEffect(() => {
    const root = island?.surface ?? document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset["theme"] = theme;
    if (island) root.style.colorScheme = theme;
  }, [theme, island]);

  const value = React.useMemo<ThemeContextValue>(() => ({
    theme, setTheme: setPreference, toggle: () => setPreference(theme === "dark" ? "light" : "dark"),
  }), [theme, setPreference]);
  const choice = React.useMemo(() => ({ preference, setPreference }), [preference, setPreference]);
  return (
    <ThemePreferenceContext.Provider value={choice}>
      <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
    </ThemePreferenceContext.Provider>
  );
}
