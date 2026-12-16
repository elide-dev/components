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
  lightBackground: "#f7f6f2",
  lightElev: "#f1f0ea",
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
} as const;

export const font = {
  sans: '"Inter Variable", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  display: '"Instrument Sans Variable", "Instrument Sans", "Inter Variable", "Inter", sans-serif',
  mono: '"JetBrains Mono Variable", "JetBrains Mono", "Noto Sans Arabic Variable", "Elide Mono Arabic Local", ui-monospace, "SF Mono", Menlo, Consolas, monospace',
  /** Values and measurements in dashboards. */
  dashboard: '"Atkinson Hyperlegible Next Variable", "Atkinson Hyperlegible Next", "Inter Variable", "Inter", sans-serif',
  /** Identifiers beside those values: file, test and frame names. */
  dashboardMono: '"Atkinson Hyperlegible Mono Variable", "Atkinson Hyperlegible Mono", "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace',
} as const;

/** CSS timings for immediate press feedback and a gentler release. */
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

export const tokens = { purple, magenta, neutral, brand, status, syntax, syntaxLight, code, ansi, radius, font, motion, cssVar } as const;
export default tokens;
