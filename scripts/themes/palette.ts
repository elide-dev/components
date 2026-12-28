import assert from "node:assert/strict";
import { colorVision, controlRoom, controlRoomStatus } from "../../packages/tokens/src/tokens";
import { p3Hex, parseOklch, srgbHex } from "./color";

export const modes = ["light", "dark"] as const;
export const variants = ["standard", ...colorVision] as const;
type Mode = typeof modes[number];
type Variant = typeof variants[number];

/**
 * Hue harmony. Six spokes, 60 degrees apart in OKLCH, anchored on the hue of
 * the environment. Red is the complement of the environment, so the alarm is
 * the hue farthest from everything at rest.
 *
 *   200 environment   20 red   80 amber   140 green   260 blue
 *
 * Teal is the anchor itself. Seafoam (170) is a surface color only: as an ink it
 * falls 22 degrees from green and reads as a success.
 *
 * The signal tokens sit within 15 degrees of their spokes and keep their tested
 * values. Brand violet (292) is the one hue off the wheel.
 */
export const wheel = { anchor: 200, step: 60, brand: 292, tolerance: 15 } as const;
const spoke = (n: number) => (wheel.anchor + n * wheel.step) % 360;

/**
 * Quiet inks for hosts that need a hue where no signal applies: a directory,
 * a flag, a quoted string. They share one lightness and one chroma, near half
 * the chroma of a signal, so a signal still stands apart from them.
 *
 * The caret is a grey with a slight cast of the brand violet. A block caret is
 * a filled cell that is always on screen and may blink, so it stays near the
 * tertiary text lightness and far below the chroma of a link or a button.
 */
export const quiet = { light: { l: 46, c: 0.075 }, dark: { l: 79, c: 0.07 } } as const;
const ink = (mode: Mode, hue: number) => `oklch(${quiet[mode].l}% ${quiet[mode].c} ${hue})`;
const quietInk = {
  light: { blueInk: ink("light", spoke(1)), tealInk: ink("light", spoke(0)), caret: `oklch(50% 0.04 ${wheel.brand})` },
  dark: { blueInk: ink("dark", spoke(1)), tealInk: ink("dark", spoke(0)), caret: `oklch(70% 0.05 ${wheel.brand})` },
} as const;

/**
 * Source code is the one place where color directs attention inside the text.
 * A reader finds a function, a type or a literal by its hue, so the inks of a
 * source file are stronger than the quiet inks and are not shared with the frame.
 * They hold one lightness, so no kind of token reads heavier than another, and
 * one chroma limit; gamut mapping lowers the chroma of a hue sRGB cannot reach.
 *
 * Cool hues mark structure and warm hues mark data:
 *
 *   292 keyword   260 function   200 type   140 string   80 number   320 escape
 */
export const code = { light: { l: 41, c: 0.12 }, dark: { l: 80, c: 0.095 } } as const;
const codeInk = (mode: Mode) => {
  const at = (hue: number) => `oklch(${code[mode].l}% ${code[mode].c} ${hue})`;
  return {
    codeKeyword: at(wheel.brand), codeFunction: at(spoke(1)), codeType: at(spoke(0)),
    codeString: at(spoke(5)), codeNumber: at(spoke(4)), codeEscape: at(spoke(2)),
  };
};

/**
 * The action violet of a report marks one small control. An editor shows it on
 * buttons, badges, borders and links at once, so the themes lower its chroma.
 * A filled button is the largest patch of it, so the fill is quieter again and
 * carries the ordinary text color.
 */
const actionInk = {
  light: {
    action: `oklch(46% 0.12 ${wheel.brand})`,
    actionFill: `oklch(50% 0.085 ${wheel.brand})`,
    actionFillHover: `oklch(45% 0.085 ${wheel.brand})`,
    actionFillText: "oklch(98% 0.006 170)",
  },
  dark: {
    action: `oklch(77% 0.085 ${wheel.brand})`,
    actionFill: `oklch(40% 0.06 ${wheel.brand})`,
    actionFillHover: `oklch(45% 0.06 ${wheel.brand})`,
    actionFillText: "oklch(93% 0.01 200)",
  },
} as const;

/**
 * The page of a source file. In the light theme it is cleaner and brighter than
 * the seafoam of a terminal, so the inks above keep their hue against it and the
 * file is the clearest surface in the window.
 */
const page = {
  light: { codeBackground: "oklch(95.2% 0.016 170)", codeLine: "oklch(92.6% 0.022 170)" },
  dark: { codeBackground: controlRoom.dark.background, codeLine: controlRoom.dark.panel },
} as const;

/**
 * A terminal or an editor fills the whole window with its background, so the
 * light theme carries the seafoam of the environment more visibly than a report
 * panel does. Lightness is unchanged, and with it every contrast figure.
 */
const environment = {
  light: {
    background: "oklch(94.5% 0.022 170)",
    panel: "oklch(97.2% 0.016 170)",
    sunk: "oklch(91.5% 0.026 172)",
    line: "oklch(86% 0.028 175)",
    highlight: "oklch(88% 0.05 170)",
  },
  dark: {},
} as const;

/** Only status inks change. All hosts share the same values. */
function tokens(mode: Mode, variant: Variant) {
  // The frame of an application keeps the neutral grey-green of the components.
  // Seafoam is for the surface you read, so it stays one area and not the whole window.
  const frame = { framePanel: controlRoom[mode].panel, frameSunk: controlRoom[mode].sunk, frameLine: controlRoom[mode].line };
  const base = {
    ...controlRoom[mode], ...environment[mode], ...quietInk[mode], ...frame,
    ...actionInk[mode], ...codeInk(mode), ...page[mode],
  };
  if (variant !== "standard") return { ...base, ...controlRoomStatus[variant][mode] };
  // A report shows good news rarely, so its green is loud. A terminal shows it
  // constantly: a passing test, an added line. Hold it to the chroma of an error
  // so the normal state never outranks the one that needs action. The color
  // vision sets are tuned and tested as they are and stay untouched.
  const [l, c, h] = parseOklch(base.improvedInk);
  const limit = parseOklch(base.errorInk)[1];
  return { ...base, improvedInk: `oklch(${+(l * 100).toFixed(2)}% ${Math.min(c, limit)} ${h})` };
}
type Role = keyof ReturnType<typeof tokens>;

function render(mode: Mode, variant: Variant, hex: (token: string) => string) {
  const entries = Object.entries(tokens(mode, variant)).map(([role, token]) => {
    const value = hex(token);
    assert(/^#[\da-f]{6}$/.test(value), `Invalid ${mode} color for ${role}`);
    return [role, value];
  });
  return Object.fromEntries(entries) as Record<Role, string>;
}

/** Recommended 24-bit sRGB values, mapped into gamut with their hue kept. */
export const palette = (mode: Mode, variant: Variant = "standard") => render(mode, variant, srgbHex);
/** The same roles as Display P3 coordinates in hex notation, for a host that interprets them so. */
export const paletteP3 = (mode: Mode, variant: Variant = "standard") => render(mode, variant, p3Hex);
/** The OKLCH sources, for a host that takes CSS colors. */
export const paletteSource = (mode: Mode, variant: Variant = "standard") =>
  tokens(mode, variant) as Record<Role, string>;

export const profiles = variants.flatMap(variant => modes.map(mode => {
  const id = variant === "standard" ? `elide-${mode}` : `elide-${mode}-${variant}`;
  const label = id.split("-").map(word => word[0]!.toUpperCase() + word.slice(1)).join(" ");
  return { mode, variant, id, label, colors: palette(mode, variant), wide: paletteP3(mode, variant) };
}));
export type Profile = typeof profiles[number];
