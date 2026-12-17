import type * as React from "react";
import { useState } from "react";
import { useMessages } from "../i18n/context";
import { Monitor, Moon, SlidersHorizontal, Sun } from "../lib/icons";
import { outcomeGlyphs, tints } from "../lib/outcome";
import { preferencesDialogClasses as css } from "../lib/styles/preferences-dialog";
import { cn } from "../lib/utils";
import { Button } from "./button";
import { NativeDialog } from "./native-dialog";
import { RadioGroup } from "./radio-group";
import { type ThemePreference, useThemePreference } from "./theme-context";

/** The colour-vision settings the tokens implement, as `data-eld-color-vision` values; `default` sets none. */
export const colorVisions = ["default", "protanopia", "deuteranopia", "tritanopia", "achromatopsia"] as const;
export type ColorVision = (typeof colorVisions)[number];

export interface PreferencesDialogProps {
  colorVision: ColorVision;
  onColorVisionChange: (value: ColorVision) => void;
  /** Restores every preference, the theme included, to its default. */
  onReset: () => void;
  /** Further preferences, each a `PreferenceSection`, drawn after the built-in ones. */
  children?: React.ReactNode;
  className?: string;
}

/** A titled group of preferences under a quiet heading. */
export function PreferenceSection({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={css.section}>
      <h3 className={css.heading}>{title}</h3>
      {children}
    </section>
  );
}

/** The status colours as the page draws them, as a small legend, so a setting shows its effect at once. */
function Legend() {
  const { preferences: m, testGrid: t } = useMessages();
  const states = ["passed", "failed", "errored", "skipped"] as const;
  return (
    <figure className={css.legend} aria-label={m.preview}>
      <figcaption className={css.legendTitle}>{m.preview}</figcaption>
      <ul className={css.legendItems}>
        {states.map(state => (
          <li key={state} className={css.legendItem}>
            <span aria-hidden className={cn(css.cell, tints[state])}>{outcomeGlyphs[state]}</span>{t[state]}
          </li>
        ))}
      </ul>
      <ul className={css.legendItems}>
        {(["low", "partial", "met"] as const).map(tier => (
          <li key={tier} className={css.legendItem}>
            <span aria-hidden className={cn(css.tier, css[tier])} />{m[`coverage${tier[0]!.toUpperCase()}${tier.slice(1)}` as "coverageLow"]}
          </li>
        ))}
      </ul>
    </figure>
  );
}

/**
 * A button that opens the page's preferences in a native dialog: the theme, kept in step with any theme switch, and
 * the colour-vision setting with a legend of the status colours. Changes apply at once; the host stores them.
 */
export function PreferencesDialog({ colorVision, onColorVisionChange, onReset, children, className }: PreferencesDialogProps) {
  const { preferences: m } = useMessages();
  const { preference, setPreference } = useThemePreference();
  const [open, setOpen] = useState(false);
  const themes: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
    { value: "system", label: m.themeSystem, icon: <Monitor /> },
    { value: "light", label: m.themeLight, icon: <Sun /> },
    { value: "dark", label: m.themeDark, icon: <Moon /> },
  ];
  return (
    <>
      <Button type="button" variant="ghost" size="icon-sm" className={cn(css.button, className)} aria-label={m.open}
        title={m.open} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden />
      </Button>
      <NativeDialog open={open} onClose={() => setOpen(false)} title={m.title}
        footer={<Button type="button" variant="outline" size="sm" onClick={onReset}>{m.reset}</Button>}>
        <PreferenceSection title={m.appearance}>
          <RadioGroup legend={m.theme} layout="row" variant="segmented" name="eld-preference-theme"
            value={preference} onValueChange={setPreference} options={themes} />
        </PreferenceSection>
        <PreferenceSection title={m.colorVision}>
          <RadioGroup legend={m.mode} layout="row" name="eld-preference-color-vision" value={colorVision}
            onValueChange={onColorVisionChange}
            options={colorVisions.map(value => ({ value, label: m[value], description: m[`${value}Description`] }))} />
          <Legend />
        </PreferenceSection>
        {children}
      </NativeDialog>
    </>
  );
}
