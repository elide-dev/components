/**
 * One OKLCH source, three renderings. A host takes the best one it supports:
 * Display P3, then 24-bit sRGB, then whatever its 16 slots allow.
 *
 * A color outside the target gamut is brought inside by lowering chroma at
 * the same lightness and hue. Clipping the channels instead shifts the hue.
 */
import assert from "node:assert/strict";

type Triple = [number, number, number];
export type Gamut = "srgb" | "p3";

/** Linear sRGB to linear Display P3, through XYZ (D65). */
const toP3 = ([r, g, b]: Triple): Triple => {
  const x = 0.4123908 * r + 0.3575843 * g + 0.1804808 * b;
  const y = 0.212639 * r + 0.7151687 * g + 0.0721923 * b;
  const z = 0.0193308 * r + 0.1191948 * g + 0.9505322 * b;
  return [
    2.4934969 * x - 0.9313836 * y - 0.4027108 * z,
    -0.829489 * x + 1.7626641 * y + 0.0236247 * z,
    0.0358458 * x - 0.0761724 * y + 0.9568845 * z,
  ];
};

function linear([l, c, h]: Triple, gamut: Gamut): Triple {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const srgb: Triple = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  return gamut === "p3" ? toP3(srgb) : srgb;
}

// Half of one 8-bit step, so a value that rounds to a valid byte counts as inside.
const inside = (rgb: Triple) => rgb.every(v => v >= -0.001 && v <= 1.001);
// sRGB and Display P3 share this transfer curve.
const encode = (v: number) => {
  const x = Math.min(1, Math.max(0, v));
  return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
};

export function parseOklch(token: string): Triple {
  if (/^#fff(fff)?$/i.test(token)) return [1, 0, 0];
  const match = /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)$/.exec(token);
  assert(match, `Write theme colors as oklch(L% C H): ${token}`);
  return [+match[1]! / 100, +match[2]!, +match[3]!];
}

/** The nearest color in the gamut at the same lightness and hue, as encoded 0–1 channels. */
export function mapped(token: string, gamut: Gamut): { rgb: Triple; chroma: number; reduced: boolean } {
  const [l, c, h] = parseOklch(token);
  let chroma = c;
  if (!inside(linear([l, c, h], gamut))) {
    let low = 0, high = c;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (inside(linear([l, mid, h], gamut))) low = mid; else high = mid;
    }
    chroma = low;
  }
  const rgb = linear([l, chroma, h], gamut).map(encode) as Triple;
  return { rgb, chroma, reduced: chroma < c };
}

const hex = (rgb: Triple) => "#" + rgb.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");

/** Recommended 24-bit value for any host. */
export const srgbHex = (token: string) => hex(mapped(token, "srgb").rgb);
/** The same notation read as Display P3, for a host that can be told to interpret it that way. */
export const p3Hex = (token: string) => hex(mapped(token, "p3").rgb);
/** CSS for a wide-gamut screen. A browser maps it down by itself where it must. */
export const p3Css = (token: string) =>
  `color(display-p3 ${mapped(token, "p3").rgb.map(v => +v.toFixed(4)).join(" ")})`;
