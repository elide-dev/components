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
  const base = { ...controlRoom[mode], ...environment[mode], ...quietInk[mode], ...frame };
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
