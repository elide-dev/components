/**
 * Typed token object for JS/TS consumers (charts, canvas, RN, tests, docgen).
 * Mirrors the primitive scales in tokens.css. Semantic/role tokens are theme-
 * dependent and should be read from CSS variables at runtime rather than
 * hardcoded from here.
 */

export const purple = {
  50: "#f5f3ff",
  100: "#ede9fe",
  200: "#ddd6fe",
  300: "#c4b5fd",
  400: "#a78bfa",
  500: "#8b5cf6",
  600: "#7c3aed",
  700: "#6d28d9",
  800: "#5b21b6",
  900: "#4c1d95",
  950: "#2e1065",
} as const;

export const magenta = {
  50: "#fff0fb",
  100: "#ffe4f8",
  200: "#ffc9f2",
  300: "#ff9ce4",
  400: "#ff5fd0",
  500: "#ff30bc",
  600: "#e7008c",
  700: "#d4007f",
  750: "#c30073",
  800: "#b00469",
  900: "#920959",
  950: "#5b0035",
} as const;

export const neutral = {
  50: "#fcfbfe",
  100: "#f5f5f8",
  200: "#d4d4d9",
  300: "#c0bfc5",
  400: "#9a99a0",
  500: "#73727a",
  550: "#696870",
  600: "#525159",
  700: "#3a3942",
  800: "#1e1d26",
  900: "#0e0d15",
  950: "#0a0a10",
} as const;

export const brand = {
  purple: "#662d91",
  magenta: "#e7008c",
  accentViolet: "#7c3aed",
  gradient: "linear-gradient(115deg in oklab, oklch(52% 0.21 294), oklch(52% 0.2 306) 65%, oklch(54% 0.185 346))",
  gradientFallback: "linear-gradient(115deg, #7441d3, #863cc1 65%, #b43285)",
} as const;

/** Base hues for fills; `*Strong` is text on dark surfaces, `*Deep` text on light. */
export const status = {
  info: "#3082f6",
  infoStrong: "#6eadfe",
  infoDeep: "#1358de",
  success: "#15bd63",
  successStrong: "#42cf7b",
  successDeep: "#02773e",
  warning: "#f3b01d",
  warningStrong: "#f4af38",
  warningDeep: "#9e5201",
  danger: "#f1393a",
  dangerStrong: "#fb7475",
  dangerDeep: "#c50516",
} as const;

export const syntax = {
  default: "#d4d4d4",
  comment: "#6a9955",
  keyword: "#569cd6",
  string: "#ce9178",
  number: "#b5cea8",
  function: "#dcdcaa",
  type: "#4ec9b0",
  param: "#9cdcfe",
  lineNumber: "#858585",
} as const;

/** ANSI 16-color palette for terminal output on the always-dark code surface. */
export const ansi = {
  black: "#3b3b42",
  red: "#f2777a",
  green: "#7ccf8a",
  yellow: "#e5c07b",
  blue: "#6cb0ff",
  magenta: "#ff7ad9",
  cyan: "#56c8d8",
  white: "#d4d4d4",
  brightBlack: "#8a8a92",
  brightRed: "#ff9b9d",
  brightGreen: "#a5e8a0",
  brightYellow: "#f5dc8f",
  brightBlue: "#9ccbff",
  brightMagenta: "#ffaee8",
  brightCyan: "#8ee3ef",
  brightWhite: "#fafafa",
} as const;

/** Editor code surfaces in light theme (soft warm white) and the dark panel. */
export const code = {
  darkBackground: "#0d0d10",
  darkElev: "#141418",
  lightBackground: "#f6f8f7",
  lightElev: "#edf0ef",
} as const;

/** Syntax colors for light editor surfaces (AA on both light code backgrounds). */
export const syntaxLight = {
  default: "#2b2a27",
  comment: "#67665f",
  keyword: "#6d28d9",
  string: "#0f6b44",
  number: "#9a4700",
  function: "#1d4ed8",
  type: "#0b6b84",
  param: "#9d174d",
  lineNumber: "#6b6a63",
  muted: "#6b6a63",
} as const;

export const radius = {
  xs: 2,
  sm: 4,
  md: 6,
  lg: 6,
  xl: 8,
  "2xl": 10,
  "3xl": 12,
  full: 9999,
  dense: 3,
} as const;

export const font = {
  sans: '"Inter Variable", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  display: '"Instrument Sans Variable", "Instrument Sans", "Inter Variable", "Inter", sans-serif',
  mono: '"JetBrains Mono Variable", "JetBrains Mono", "Noto Sans Arabic Variable", "Elide Mono Arabic Local", ui-monospace, "SF Mono", Menlo, Consolas, monospace',
  /** Planned symbol font; leads the stacks below so arrows and marks match everywhere. */
  symbol: '"Elide Symbols"',
  /** The one or two large figures at the top of an evidence view. */
  headline: '"Elide Symbols", "Geist Variable", "Geist", "Inter Variable", "Inter", system-ui, sans-serif',
  /** Numbers in rows and columns, deltas and axis ticks. */
  value: '"Elide Symbols", "Google Sans Flex Variable", "Google Sans Flex", "Inter Variable", "Inter", system-ui, sans-serif',
  /** Operating-system text for hosts that do not use the Elide fonts. */
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  systemMono: 'ui-monospace, "SF Mono", "Cascadia Mono", "Segoe UI Mono", Menlo, Consolas, "Liberation Mono", monospace',
} as const;

/** CSS timings for immediate press feedback and a gentler release. */
/**
 * Control-room palette for consumers that cannot read CSS variables (static
 * renderers, canvas, image generation). Mirrors the --env-*, --data-* and
 * --signal-* tokens in tokens.css; `-soft` tints are derived there.
 */
export const controlRoom = {
  light: {
    background: "oklch(94.5% 0.008 170)",
    panel: "oklch(97.2% 0.006 170)",
    sunk: "oklch(91.5% 0.01 172)",
    line: "oklch(86% 0.012 175)",
    highlight: "oklch(89% 0.035 170)",
    foreground: "oklch(27% 0.015 220)",
    foregroundSecondary: "oklch(37% 0.015 215)",
    foregroundTertiary: "oklch(45% 0.014 210)",
    dataRest: "oklch(64% 0.032 228)",
    dataRestQuiet: "oklch(83% 0.016 205)",
    caution: "oklch(74% 0.15 75)",
    cautionInk: "oklch(44% 0.095 65)",
    cautionForeground: "oklch(25% 0.04 70)",
    error: "oklch(57% 0.19 27)",
    errorInk: "oklch(46% 0.17 27)",
    errorForeground: "#ffffff",
    improved: "oklch(62% 0.18 148)",
    improvedInk: "oklch(46% 0.15 148)",
    improvedForeground: "oklch(20% 0.06 148)",
    action: "oklch(50% 0.2 292)",
    actionForeground: "#ffffff",
  },
  dark: {
    background: "oklch(22% 0.012 200)",
    panel: "oklch(25.5% 0.013 200)",
    sunk: "oklch(29.5% 0.014 200)",
    line: "oklch(33.5% 0.014 200)",
    highlight: "oklch(33% 0.03 178)",
    foreground: "oklch(90% 0.01 180)",
    foregroundSecondary: "oklch(81% 0.012 190)",
    foregroundTertiary: "oklch(71% 0.012 195)",
    dataRest: "oklch(60% 0.03 225)",
    dataRestQuiet: "oklch(38% 0.018 212)",
    caution: "oklch(77% 0.14 78)",
    cautionInk: "oklch(84% 0.11 82)",
    cautionForeground: "oklch(25% 0.04 70)",
    error: "oklch(66% 0.18 27)",
    errorInk: "oklch(78% 0.12 25)",
    errorForeground: "oklch(18% 0.03 27)",
    improved: "oklch(84% 0.2 152)",
    improvedInk: "oklch(86% 0.2 155)",
    improvedForeground: "oklch(20% 0.06 148)",
    action: "oklch(74% 0.14 292)",
    actionForeground: "oklch(20% 0.03 292)",
  },
} as const;

/**
 * Kinds of color vision with their own signal and coverage variables. Set one
 * as data-eld-color-vision on the document or a region; omit it for typical vision.
 */
export const colorVision = ["protanopia", "deuteranopia", "tritanopia", "achromatopsia"] as const;
export type ColorVision = (typeof colorVision)[number];

const redGreenStatus = {
  light: { errorInk: "oklch(38% 0.15 25)", cautionInk: "oklch(50% 0.11 80)", improvedInk: "oklch(44% 0.18 257)" },
  dark: { errorInk: "oklch(71% 0.16 27)", cautionInk: "oklch(88% 0.11 88)", improvedInk: "oklch(80% 0.13 250)" },
} as const;

/**
 * Status text overrides for static themes. Apply over controlRoom[mode].
 * The low, partial and met coverage inks from tokens.css keep all three
 * outcomes distinct under the corresponding color vision simulation.
 */
export const controlRoomStatus = {
  protanopia: redGreenStatus,
  deuteranopia: redGreenStatus,
  tritanopia: {
    light: { errorInk: "oklch(36% 0.16 20)", cautionInk: "oklch(50% 0.1 60)", improvedInk: "oklch(44% 0.13 160)" },
    dark: { errorInk: "oklch(72% 0.17 20)", cautionInk: "oklch(90% 0.08 70)", improvedInk: "oklch(80% 0.16 160)" },
  },
  achromatopsia: {
    light: { errorInk: "oklch(50% 0 0)", cautionInk: "oklch(38% 0 0)", improvedInk: "oklch(20% 0 0)" },
    dark: { errorInk: "oklch(68% 0 0)", cautionInk: "oklch(82% 0 0)", improvedInk: "oklch(97% 0 0)" },
  },
} as const;

/** Evidence type scale in CSS pixels; nothing is set below 12. */
export const text = {
  headline: 26,
  headlineCard: 23,
  title: 13.5,
  data: 13,
  detail: 12,
} as const;

/** Zero styles of the value font, as `font-feature-settings`. */
export const zero = {
  plain: '"zero" 0',
  slashed: '"zero" 1',
} as const;

export const motion = {
  press: "80ms",
  hover: "180ms",
  settle: "240ms",
  easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
} as const;

/** Semantic role → CSS custom-property name. Read the live value with
 *  getComputedStyle when you need the resolved (theme-aware) color. */
export const cssVar = {
  background: "--background",
  foreground: "--foreground",
  card: "--card",
  muted: "--muted",
  mutedForeground: "--muted-foreground",
  subtleForeground: "--subtle-foreground",
  primary: "--primary",
  primaryHover: "--primary-hover",
  primaryForeground: "--primary-foreground",
  primaryEmphasis: "--primary-emphasis",
  primarySoft: "--primary-soft",
  chartPrimary: "--chart-primary",
  chartSecondary: "--chart-secondary",
  chartTertiary: "--chart-tertiary",
  chartQuaternary: "--chart-quaternary",
  chartNeutral: "--chart-neutral",
  chartReference: "--chart-reference",
  chartPositive: "--chart-positive",
  chartNegative: "--chart-negative",
  infoEmphasis: "--info-emphasis",
  infoSoft: "--info-soft",
  successEmphasis: "--success-emphasis",
  successSoft: "--success-soft",
  warningEmphasis: "--warning-emphasis",
  warningSoft: "--warning-soft",
  dangerEmphasis: "--danger-emphasis",
  dangerSoft: "--danger-soft",
  envBackground: "--env-background",
  envPanel: "--env-panel",
  envSunk: "--env-sunk",
  envLine: "--env-line",
  envHighlight: "--env-highlight",
  envForeground: "--env-foreground",
  envForegroundSecondary: "--env-foreground-secondary",
  envForegroundTertiary: "--env-foreground-tertiary",
  dataRest: "--data-rest",
  dataRestQuiet: "--data-rest-quiet",
  signalCaution: "--signal-caution",
  signalCautionInk: "--signal-caution-ink",
  signalCautionSoft: "--signal-caution-soft",
  signalError: "--signal-error",
  signalErrorInk: "--signal-error-ink",
  signalErrorSoft: "--signal-error-soft",
  signalImproved: "--signal-improved",
  signalImprovedInk: "--signal-improved-ink",
  signalImprovedSoft: "--signal-improved-soft",
  coverageLow: "--coverage-low",
  coveragePartial: "--coverage-partial",
  coverageMet: "--coverage-met",
  signalAction: "--signal-action",
  signalActionSoft: "--signal-action-soft",
  border: "--border",
  ring: "--ring",
  scrim: "--scrim",
  codeBackground: "--code-background",
  codeLineHeight: "--code-line-height",
  codePrompt: "--code-prompt",
  codeCursor: "--code-cursor",
  codeTitleForeground: "--code-title-foreground",
  codeControlForeground: "--code-control-foreground",
  codeControlHover: "--code-control-hover",
  codeLineHighlight: "--code-line-highlight",
  codeLineAdd: "--code-line-add",
  codeLineRemove: "--code-line-remove",
  codeBreakpoint: "--code-breakpoint",
  codeCurrentLine: "--code-current-line",
} as const;

export const tokens = { purple, magenta, neutral, brand, status, syntax, syntaxLight, code, ansi, controlRoom, controlRoomStatus, colorVision, radius, font, text, zero, motion, cssVar } as const;
export default tokens;
