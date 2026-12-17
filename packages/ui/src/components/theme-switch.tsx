import { useMessages } from "../i18n/context";
import { formatMessage } from "../i18n/format";
import { Monitor, Moon, Sun } from "../lib/icons";
import { themeSwitchClasses as css } from "../lib/styles/theme-switch";
import { cn } from "../lib/utils";
import { type ThemePreference, useThemePreference } from "./theme-context";

const next: Record<ThemePreference, ThemePreference> = { system: "light", light: "dark", dark: "system" };
const glyphs = { system: Monitor, light: Sun, dark: Moon };

export interface ThemeSwitchProps {
  className?: string;
}

/** Cycles the theme through system, light and dark. Its glyph shows the mode in force; its name says that and the next. */
export function ThemeSwitch({ className }: ThemeSwitchProps) {
  const { themeSwitch: m } = useMessages();
  const { preference, setPreference } = useThemePreference();
  const Glyph = glyphs[preference];
  const name = formatMessage(m.label, { current: m[preference], next: m[next[preference]] });
  return (
    <button type="button" className={cn(css.button, className)} aria-label={name} title={name}
      data-theme-preference={preference} onClick={() => setPreference(next[preference])}>
      <Glyph aria-hidden className={css.glyph} />
    </button>
  );
}
