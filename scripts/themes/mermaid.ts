import { font } from "../../packages/tokens/src/tokens";
import type { Profile } from "./palette";

/** A Mermaid initialization object. Let the host choose its own loading and layout options. */
export function mermaidTheme({ mode, colors: p }: Profile) {
  const text = p.foreground;
  const border = p.foregroundTertiary;
  const line = p.foregroundSecondary;
  return {
    theme: "base",
    fontFamily: font.sans,
    themeVariables: {
      darkMode: mode === "dark",
      fontFamily: font.sans,
      background: p.background, mainBkg: p.panel, textColor: text, titleColor: text, lineColor: line,
      primaryColor: p.panel, primaryTextColor: text, primaryBorderColor: border,
      secondaryColor: p.sunk, secondaryTextColor: text, secondaryBorderColor: border,
      tertiaryColor: p.highlight, tertiaryTextColor: text, tertiaryBorderColor: border,
      nodeBorder: border, nodeTextColor: text, edgeLabelBackground: p.background,
      clusterBkg: p.sunk, clusterBorder: border,
      noteBkgColor: p.highlight, noteTextColor: text, noteBorderColor: border,
      actorBkg: p.panel, actorBorder: border, actorTextColor: text, actorLineColor: border,
      signalColor: line, signalTextColor: text, sequenceNumberColor: p.background,
      labelBoxBkgColor: p.sunk, labelBoxBorderColor: border, labelTextColor: text, loopTextColor: text,
      activationBkgColor: p.highlight, activationBorderColor: border,
      classText: text, labelColor: text, stateLabelColor: text, stateBkg: p.panel,
      altBackground: p.sunk, compositeBackground: p.sunk, compositeTitleBackground: p.panel,
      innerEndBackground: text, specialStateColor: text, transitionColor: line, transitionLabelColor: text,
      errorBkgColor: p.errorInk, errorTextColor: p.background,
    },
  };
}

/** Append to a flowchart to opt in to status borders. Mermaid 13 dropped themeCSS. */
export function mermaidClasses({ colors }: Profile) {
  return [
    ["error", colors.errorInk], ["warning", colors.cautionInk], ["success", colors.improvedInk],
  ].map(([status, ink]) => `classDef elide-${status} stroke:${ink},stroke-width:2px\n`).join("");
}
