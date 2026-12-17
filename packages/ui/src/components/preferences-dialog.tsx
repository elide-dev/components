import type * as React from "react";
import { useState } from "react";
import { useMessages } from "../i18n/context";
import { SlidersHorizontal } from "../lib/icons";
import { outcomeGlyphs, tints } from "../lib/outcome";
import { preferencesDialogClasses as css } from "../lib/styles/preferences-dialog";
import { cn } from "../lib/utils";
import { NativeDialog } from "./native-dialog";
import { type ThemePreference, useThemePreference } from "./theme-context";

/** The colour-vision settings the tokens implement, as `data-eld-color-vision` values; `default` sets none. */
export const colorVisions = ["default", "protanopia", "deuteranopia", "tritanopia", "achromatopsia"] as const;
export type ColorVision = (typeof colorVisions)[number];
const themes: readonly ThemePreference[] = ["system", "light", "dark"];

export interface PreferencesDialogProps {
  colorVision: ColorVision;
  onColorVisionChange: (value: ColorVision) => void;
  /** Restores every preference, the theme included, to its default. */
  onReset: () => void;
  /** Further preferences, each a `PreferenceGroup`, drawn after the built-in ones. */
  children?: React.ReactNode;
  className?: string;
}

/** One preference: a legend over its choices. */
export function PreferenceGroup({ legend, children }: { legend: React.ReactNode; children: React.ReactNode }) {
  return (
    <fieldset className={css.group}>
      <legend className={css.legend}>{legend}</legend>
      {children}
    </fieldset>
  );
}

function Choice({ name, value, checked, label, description, onChange }: {
  name: string; value: string; checked: boolean; label: React.ReactNode; description?: React.ReactNode; onChange: () => void;
}) {
  return (
    <label className={css.choice}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className={css.radio} />
      <span className={css.choiceText}>
        <span className={css.choiceLabel}>{label}</span>
        {description && <span className={css.choiceDescription}>{description}</span>}
      </span>
    </label>
  );
}

/** The status colours as the page draws them, so a setting shows its effect before the dialog closes. */
function Preview() {
  const { preferences: m, testGrid: t } = useMessages();
  return (
    <div className={css.preview} aria-label={m.preview} role="img">
      {(["passed", "failed", "errored"] as const).map(state => (
        <span key={state} className={css.sample}>
          <span aria-hidden className={cn(css.cell, tints[state])}>{outcomeGlyphs[state]}</span>{t[state]}
        </span>
      ))}
      <span className={css.sample}>
        <span aria-hidden className={css.tiers}>
          <i className={css.tierLow} /><i className={css.tierPartial} /><i className={css.tierMet} />
        </span>
        {m.coverage}
      </span>
    </div>
  );
}

/**
 * A button that opens the page's preferences in a native dialog: the theme, kept in step with any theme switch, and
 * the colour-vision setting with a preview. Changes apply at once; the host stores them.
 */
export function PreferencesDialog({ colorVision, onColorVisionChange, onReset, children, className }: PreferencesDialogProps) {
  const { preferences: m, themeSwitch: theme } = useMessages();
  const { preference, setPreference } = useThemePreference();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={cn(css.button, className)} aria-label={m.open} title={m.open} aria-haspopup="dialog"
        aria-expanded={open} onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden className={css.glyph} />
      </button>
      <NativeDialog open={open} onClose={() => setOpen(false)} title={m.title}>
        <div className={css.body}>
          <PreferenceGroup legend={m.theme}>
            <div className={css.row}>
              {themes.map(value => (
                <Choice key={value} name="eld-preference-theme" value={value} checked={preference === value}
                  label={theme[value]} onChange={() => setPreference(value)} />
              ))}
            </div>
          </PreferenceGroup>
          <PreferenceGroup legend={m.colorVision}>
            {colorVisions.map(value => (
              <Choice key={value} name="eld-preference-color-vision" value={value} checked={colorVision === value}
                label={m[value]} description={m[`${value}Description`]} onChange={() => onColorVisionChange(value)} />
            ))}
            <Preview />
          </PreferenceGroup>
          {children}
          <button type="button" className={css.reset} onClick={onReset}>{m.reset}</button>
        </div>
      </NativeDialog>
    </>
  );
}
