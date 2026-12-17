import { IslandContext } from "./island-context";
import * as React from "react";
import { ThemeContext, ThemePreferenceContext, type Theme, type ThemePreference, type ThemeContextValue } from "./theme-context";

export interface ThemeProviderProps {
  children: React.ReactNode;
  /** Fallback for server rendering, islands and browsers without matchMedia. */
  defaultTheme?: Theme;
  storageKey?: string;
  /** A host that stores the choice itself passes it here; the provider then reads and writes no storage. */
  preference?: ThemePreference;
  onPreferenceChange?: (preference: ThemePreference) => void;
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
export function ThemeProvider({ children, defaultTheme = "dark", storageKey = "eld-theme", preference: held, onPreferenceChange }: ThemeProviderProps) {
  const island = React.useContext(IslandContext);
  const controlled = held !== undefined;
  const [own, update] = React.useState<ThemePreference>(() => island || controlled ? defaultTheme : readPreference(storageKey));
  const preference = held ?? own;
  const system = React.useSyncExternalStore(subscribe, systemTheme, serverTheme);
  const theme = preference === "system" ? system ?? defaultTheme : preference;
  const setPreference = React.useCallback((next: ThemePreference) => {
    if (controlled) {
      onPreferenceChange?.(next);
      return;
    }
    update(next);
    if (!island) {
      try { window.localStorage.setItem(storageKey, next); } catch { /* In-memory preference only. */ }
    }
  }, [island, storageKey, controlled, onPreferenceChange]);

  React.useEffect(() => {
    if (island || controlled) return;
    function changed(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) update(normalize(event.newValue));
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [island, storageKey, controlled]);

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
