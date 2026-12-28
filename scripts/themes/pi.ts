import { palette, type Mode } from "./palette";

/** Oh My Pi extends these roles. Keep its extra keys out of Pi's strict schema. */
export function piTheme(mode: Mode) {
  const {
    background, foreground: text, foregroundSecondary: secondary, foregroundTertiary: quiet,
    highlight: selection, action, cautionInk: warning, errorInk: error, improvedInk: success,
    panel, sunk: inset, line,
  } = palette(mode);
  return {
    $schema: "https://pi.dev/schemas/theme.schema.json",
    name: `elide-${mode}`,
    appearance: mode,
    export: { pageBg: background, cardBg: panel, infoBg: inset },
    colors: {
      accent: action, border: quiet, borderAccent: action, borderMuted: line,
      success, error, warning, muted: secondary, dim: quiet, text, thinkingText: secondary,
      selectedBg: selection, userMessageBg: inset, userMessageText: text,
      customMessageBg: panel, customMessageText: text, customMessageLabel: secondary,
      toolPendingBg: panel, toolSuccessBg: panel, toolErrorBg: inset, toolTitle: text, toolOutput: secondary,
      mdHeading: text, mdLink: action, mdLinkUrl: secondary, mdCode: text, mdCodeBlock: text,
      mdCodeBlockBorder: quiet, mdQuote: secondary, mdQuoteBorder: quiet, mdHr: quiet, mdListBullet: secondary,
      toolDiffAdded: success, toolDiffRemoved: error, toolDiffContext: secondary,
      syntaxComment: quiet, syntaxKeyword: text, syntaxFunction: text, syntaxVariable: text,
      syntaxString: secondary, syntaxNumber: secondary, syntaxType: text, syntaxOperator: text, syntaxPunctuation: secondary,
      thinkingOff: quiet, thinkingMinimal: quiet, thinkingLow: secondary, thinkingMedium: secondary,
      thinkingHigh: text, thinkingXhigh: text, bashMode: secondary,
    },
  };
}
