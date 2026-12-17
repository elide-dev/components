import type * as React from "react";
import { useState } from "react";
import { outcomes } from "@elide-dev/code-core/test-report";
import { useMessages } from "../i18n/context";
import { Monitor, Moon, SlidersHorizontal, Sun } from "../lib/icons";
import { outcomeGlyphs, tints } from "../lib/outcome";
import { preferencesDialogClasses as css } from "../lib/styles/preferences-dialog";
import { cn } from "../lib/utils";
import { Button } from "./button";
import { NativeDialog } from "./native-dialog";
import { RadioGroup } from "./radio-group";
import { RunVerdict } from "./run-verdict";
import { testReportClasses as report } from "../lib/styles/test-report";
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

const bars = { passed: report.fillPassed, failed: report.fillFailed, errored: report.fillErrored, skipped: report.fillSkipped };

/** A titled group of preferences under a quiet heading. */
export function PreferenceSection({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={css.section}>
      <h3 className={css.heading}>{title}</h3>
      {children}
    </section>
  );
}

/** A slice of a report as the page draws it, so a setting shows its effect at once. */
function Preview() {
  const { preferences: m, testGrid: t } = useMessages();
  const states = outcomes.filter(outcome => outcome !== "unreported");
  const bar = [["errored", 2, bars.errored], ["failed", 3, bars.failed], ["skipped", 2, bars.skipped], ["passed", 30, bars.passed]] as const;
  const cells = ["errored", "failed", "failed", "skipped", "passed", "passed", "passed", "passed", "passed", "passed"] as const;
  return (
    <figure className={css.preview} aria-label={m.preview}>
      <figcaption className={css.previewTitle}>{m.preview}</figcaption>
      <div aria-hidden className={css.bar}>
        {bar.map(([state, grow, fill]) => <span key={state} className={fill} style={{ flexGrow: grow }} />)}
      </div>
      <div aria-hidden className={css.cells}>
        {cells.map((state, at) => <span key={at} className={cn(css.cell, tints[state])}>{outcomeGlyphs[state]}</span>)}
      </div>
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
      <div className={css.verdicts}>
        <RunVerdict verdict="failed" label={m.runFailed} />
        <RunVerdict verdict="succeeded" label={m.runSucceeded} />
        <RunVerdict verdict="canceled" label={m.runCanceled} />
      </div>
    </figure>
  );
}

/**
 * A button that opens the page's preferences in a native dialog: the theme, kept in step with any theme switch, and
 * the colour-vision setting, beside a slice of a report drawn with them. Changes apply at once; the host stores them.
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
      <NativeDialog open={open} onClose={() => setOpen(false)} title={m.title} className={css.dialog}
        footer={<>
          <Button type="button" variant="outline" size="sm" onClick={onReset}>{m.reset}</Button>
          <Button type="button" variant="primary" size="sm" onClick={() => setOpen(false)}>{m.done}</Button>
        </>}>
        <div className={css.layout}>
          <div className={css.columns}>
            <div className={css.controls}>
              <PreferenceSection title={m.appearance}>
                <RadioGroup legend={m.theme} hideLegend variant="segmented" name="eld-preference-theme"
                  value={preference} onValueChange={setPreference} options={themes} />
              </PreferenceSection>
              <PreferenceSection title={m.colorVision}>
                <RadioGroup legend={m.mode} hideLegend name="eld-preference-color-vision" value={colorVision}
                  onValueChange={onColorVisionChange}
                  options={colorVisions.map(value => ({ value, label: m[value], description: m[`${value}Description`] }))} />
              </PreferenceSection>
              {children}
            </div>
            <Preview />
          </div>
        </div>
      </NativeDialog>
    </>
  );
}
