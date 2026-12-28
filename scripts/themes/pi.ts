import type { Profile } from "./palette";

/** Oh My Pi extends these roles. Keep its extra keys out of Pi's strict schema. */
export function piTheme({ mode, id, colors }: Profile) {
  const {
    background, foreground: text, foregroundSecondary: secondary, foregroundTertiary: quiet,
    highlight: selection, action, cautionInk: warning, errorInk: error, improvedInk: success,
    panel, sunk: inset, line,
    codeKeyword, codeFunction, codeType, codeString, codeNumber,
  } = colors;
  return {
    $schema: "https://pi.dev/schemas/theme.schema.json",
    name: id,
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
      syntaxComment: quiet, syntaxKeyword: codeKeyword, syntaxFunction: codeFunction, syntaxVariable: text,
      syntaxString: codeString, syntaxNumber: codeNumber, syntaxType: codeType,
      syntaxOperator: secondary, syntaxPunctuation: secondary,
      thinkingOff: quiet, thinkingMinimal: quiet, thinkingLow: secondary, thinkingMedium: secondary,
      thinkingHigh: text, thinkingXhigh: text, bashMode: secondary,
    },
  };
}
