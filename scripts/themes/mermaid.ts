import { font } from "../../packages/tokens/src/tokens";
import { palette, type Mode } from "./palette";

/** A Mermaid initialization object. Let the host choose its own loading and layout options. */
export function mermaidTheme(mode: Mode) {
  const p = palette(mode);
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
      errorBkgColor: p.error, errorTextColor: p.errorForeground,
    },
  };
}
