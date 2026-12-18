/**
 * The Elide preset: --apidocs-* tokens mapped to @elide-dev/tokens, Elide's fonts,
 * and @elide-dev/brand artwork. Colors follow the control-room palette
 * (docs/design-guidance.md): a muted green-grey environment, violet for what the
 * reader can act on, amber for what needs a look, and no red, which is kept for
 * errors and data loss. Branding lives here and in theme files only; the
 * components never name Elide.
 */
import { code as codeHex, controlRoom, status as statusHex, syntax as syntaxHex, syntaxLight as syntaxLightHex } from "@elide-dev/tokens";
import { oklch } from "../color";
import type { Theme } from "../theme";
import { logoDark, logoLight, mark } from "./elide-artwork";

// @elide-dev/tokens has its colors as hex; the pages write them as oklch(), converted exactly (src/color.ts), so each
// is the same 8-bit color.
const inOklch = <T extends Record<string | number, string>>(scale: T): { [K in keyof T]: string } =>
  Object.fromEntries(Object.entries(scale).map(([k, v]) => [k, oklch(v)])) as { [K in keyof T]: string };
const status = inOklch(statusHex);
const syntax = inOklch(syntaxHex);
const syntaxLight = inOklch(syntaxLightHex);
const code = inOklch(codeHex);

const { light, dark } = controlRoom;

const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

// Prose and headings: Elide's families first, then the reader's system font while they load or for other scripts.
const SANS = '"Inter Variable", "Inter", "Apidocs Sans Fallback", var(--apidocs-font-system), var(--apidocs-font-symbol), var(--apidocs-font-emoji)';
const DISPLAY = '"Instrument Sans Variable", "Instrument Sans", "Apidocs Display Fallback", ' + SANS;

const MONO =
  '"JetBrains Mono Variable", "JetBrains Mono", "Apidocs Mono Fallback", var(--apidocs-font-system-mono), var(--apidocs-font-symbol), var(--apidocs-font-emoji)';

export const elide: Theme = {
  name: "elide",
  // Elide, the company: its lockup brands a library with no brand of its own, and its mark leads one that has.
  company: { name: "Elide", logo: { light: logoLight, dark: logoDark, alt: "Elide" }, mark, url: "https://elide.dev" },
  links: {
    footer: [
      { label: "elide.dev", url: "https://elide.dev" },
      { label: "elide.help", url: "https://elide.help" },
    ],
  },
  // The light lockup on a pale ground in soft purple light, 1200 by 630 (scripts/gen-social.ts).
  socialImage: { asset: "social/elide.png", width: 1200, height: 630, alt: "The Elide logo on a pale ground in soft purple light" },
  // Page cards in the same light; `{ scheme: "dark" }` draws them on near-black.
  socialCard: { scheme: "light" },
  // Elide's families, as @elide-dev/tokens names them: JetBrains Mono for code and every type and member name,
  // Inter for prose, Instrument Sans for headings. Each is one variable file per style, so every weight comes from
  // the same download. The files hold Latin only, and the unicode-range says so, so other scripts, symbols and
  // emoji go straight to the system fonts chosen for them.
  fonts: [
    { family: "JetBrains Mono Variable", asset: "fonts/jetbrains-mono-latin-wght-normal.woff2", unicodeRange: LATIN },
    { family: "JetBrains Mono Variable", asset: "fonts/jetbrains-mono-latin-wght-italic.woff2", style: "italic", unicodeRange: LATIN },
    { family: "Inter Variable", asset: "fonts/inter-latin-wght-normal.woff2", unicodeRange: LATIN },
    { family: "Inter Variable", asset: "fonts/inter-latin-wght-italic.woff2", style: "italic", unicodeRange: LATIN },
    { family: "Instrument Sans Variable", asset: "fonts/instrument-sans-latin-wght-normal.woff2", unicodeRange: LATIN },
  ],
  // A local monospace font scaled to JetBrains Mono's width, for the moment before the web font is ready, so
  // text takes the same space either way.
  // The title and the declaration specimen keep exact sizes, set in JetBrains Mono: 30px and 15px, 25px and 13.3333px
  // where the navigator is a drawer. A fluid size between them would put the characters off the pixel grid.
  // Inter and Instrument Sans get the same treatment from Arial or its metric twin, Liberation Sans, so headings and
  // the top bar do not move when the web fonts arrive.
  css:
    '@font-face{font-family:"Apidocs Mono Fallback";src:local("Consolas");size-adjust:109.1%}\n' +
    '@font-face{font-family:"Apidocs Sans Fallback";src:local("Arial"),local("Liberation Sans");size-adjust:107.48%;ascent-override:90.14%;descent-override:22.44%;line-gap-override:0%}\n' +
    '@font-face{font-family:"Apidocs Display Fallback";src:local("Arial"),local("Liberation Sans");size-adjust:103.25%;ascent-override:93.95%;descent-override:24.21%;line-gap-override:0%}\n' +
    "/* good-css exception (fluid-clamp): exact type sizes for JetBrains Mono, stepped where the navigator becomes a drawer. */\n" +
    "@media (max-width:860px){:root:root{--apidocs-size-title:25px;--apidocs-size-specimen:13.3333px}}",
  tokens: {
    light: {
      "font-mono": MONO,
      "font-sans": SANS,
      "font-display": DISPLAY,
      // JetBrains Mono's characters are 0.6em wide. These sizes make that a whole number of pixels (7, 8, 9, 10,
      // 12, 15 and 18), so on a 1x display every character of code starts on a pixel and columns line up.
      "size-xs": "11.6667px",
      "size-sm": "13.3333px",
      "size-md": "15px",
      "size-lg": "16.6667px",
      "size-xl": "20px",
      "size-2xl": "25px",
      "size-3xl": "30px",
      "size-title": "30px",
      "size-specimen": "15px",
      // Code inside 15px prose: 13.3333px, the same 8px grid as code blocks.
      "code-scale": "0.8889em",
      bg: light.background,
      surface: light.panel,
      subtle: light.sunk,
      fg: light.foreground,
      muted: light.foregroundSecondary,
      faint: light.foregroundTertiary,
      rule: light.line,
      "rule-strong": `color-mix(in oklab, ${light.foreground} 30%, transparent)`,
      accent: light.action,
      "accent-soft": `color-mix(in oklab, ${light.action} 9%, transparent)`,
      link: light.action,
      focus: light.action,
      // An API note is information, not something to act on: the info blue, not the action violet.
      "note-api": status.infoDeep,
      "note-api-soft": `color-mix(in oklab, ${status.infoDeep} 8%, transparent)`,
      "note-spec": syntaxLight.type,
      "note-spec-soft": `color-mix(in oklab, ${syntaxLight.type} 8%, transparent)`,
      "note-impl": light.foregroundSecondary,
      "note-impl-soft": `color-mix(in oklab, ${light.foreground} 4%, transparent)`,
      // Deprecated and nullable need a look; non-null is the normal case and stays grey.
      deprecated: light.cautionInk,
      "deprecated-soft": `color-mix(in oklab, ${light.caution} 18%, transparent)`,
      nullable: light.cautionInk,
      "non-null": light.foregroundTertiary,
      "code-bg": code.lightBackground,
      "code-fg": syntaxLight.default,
      "syn-comment": syntaxLight.comment,
      "syn-keyword": syntaxLight.keyword,
      "syn-string": syntaxLight.string,
      "syn-number": syntaxLight.number,
      "syn-type": syntaxLight.type,
      "syn-function": syntaxLight.function,
      "syn-annotation": syntaxLight.param,
      "syn-param": syntaxLight.param,
    },
    dark: {
      bg: dark.background,
      surface: dark.panel,
      subtle: dark.sunk,
      fg: dark.foreground,
      muted: dark.foregroundSecondary,
      faint: dark.foregroundTertiary,
      rule: dark.line,
      "rule-strong": `color-mix(in oklab, ${dark.foreground} 30%, transparent)`,
      accent: dark.action,
      "accent-soft": `color-mix(in oklab, ${dark.action} 12%, transparent)`,
      link: dark.action,
      focus: dark.action,
      "note-api": status.infoStrong,
      "note-api-soft": `color-mix(in oklab, ${status.infoStrong} 10%, transparent)`,
      "note-spec": syntax.type,
      "note-spec-soft": `color-mix(in oklab, ${syntax.type} 10%, transparent)`,
      "note-impl": dark.foregroundSecondary,
      "note-impl-soft": `color-mix(in oklab, ${dark.foreground} 4%, transparent)`,
      // Deprecated and nullable need a look; non-null is the normal case and stays grey.
      deprecated: dark.cautionInk,
      "deprecated-soft": `color-mix(in oklab, ${dark.caution} 18%, transparent)`,
      nullable: dark.cautionInk,
      "non-null": dark.foregroundTertiary,
      "code-bg": code.darkBackground,
      "code-fg": syntax.default,
      "syn-comment": syntax.comment,
      "syn-keyword": syntax.keyword,
      "syn-string": syntax.string,
      "syn-number": syntax.number,
      "syn-type": syntax.type,
      "syn-function": syntax.function,
      "syn-annotation": syntax.param,
      "syn-param": syntax.param,
    },
  },
};
