/**
 * WCAG 2.x contrast gate for the semantic text/surface pairings in tokens.css,
 * in both themes. Translucent surfaces (`color-mix(..., transparent)`) are
 * composited over each opaque surface they are used on.
 * `CONTRAST_REPORT=1 bun test` prints the worst ratio per text token.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { purple, magenta, neutral, status, syntax, syntaxLight, code, ansi } from "../src/tokens";

type RGBA = [number, number, number, number];

const css = readFileSync(new URL("../src/tokens.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function block(selector: RegExp, from = 0): Map<string, string> {
  const m = new RegExp(selector.source, "g");
  m.lastIndex = from;
  const hit = m.exec(css);
  if (!hit) throw new Error(`no block for ${selector}`);
  const body = css.slice(hit.index + hit[0].length, css.indexOf("}", hit.index));
  return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k!, v!.trim()]));
}

const DARK = /\.dark,\s*\[data-theme="dark"\]\s*\{/;
const light = block(/:root\s*\{/);
const dark = new Map([...light, ...block(DARK)]);
// Displays that cover Display P3 replace accents, status hues and chart series
// with higher-chroma OKLCH values. Every pairing is measured again with them.
const wide = css.indexOf("@media (color-gamut: p3)");
if (wide < 0) throw new Error("no wide-gamut block");
const lightP3 = new Map([...light, ...block(/:root\s*\{/, wide)]);
const themes = {
  light,
  dark,
  "light-p3": lightP3,
  "dark-p3": new Map([...dark, ...block(/:root\s*\{/, wide), ...block(DARK, wide)]),
};
type Theme = keyof typeof themes;

/** OKLCH to gamma-encoded sRGB. Channels fall outside 0..1 beyond the sRGB
 *  gamut; relative luminance stays exact, which is all contrast needs. */
function oklch(value: string): RGBA | undefined {
  const m = /^oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)$/.exec(value);
  if (!m) return undefined;
  const L = Number(m[1]) / 100, C = Number(m[2]), h = (Number(m[3]) * Math.PI) / 180;
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const t = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const encode = (c: number) => (Math.abs(c) <= 0.0031308 ? 12.92 * c : Math.sign(c) * (1.055 * Math.abs(c) ** (1 / 2.4) - 0.055));
  return [
    encode(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * t),
    encode(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * t),
    encode(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * t),
    1,
  ];
}

function hex(value: string): RGBA {
  const wideGamut = oklch(value);
  if (wideGamut) return wideGamut;
  const h = value.slice(1);
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`unsupported color ${value}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).concat(1) as RGBA;
}

function resolve(theme: Theme, value: string): RGBA {
  const v = value.trim();
  const ref = /^var\((--[\w-]+)\)$/.exec(v);
  if (ref) {
    const next = themes[theme].get(ref[1]!);
    if (next === undefined) throw new Error(`undefined token ${ref[1]} (${theme})`);
    return resolve(theme, next);
  }
  // color-mix with transparent keeps the color and scales alpha in any space.
  const mix = /^color-mix\(in \w+,\s*(.+?)\s+([\d.]+)%,\s*transparent\)$/.exec(v);
  if (mix) {
    const [r, g, b, a] = resolve(theme, mix[1]!);
    return [r, g, b, (a * Number(mix[2])) / 100];
  }
  return hex(v);
}

const over = ([r, g, b, a]: RGBA, [br, bg, bb]: RGBA): RGBA => [
  r * a + br * (1 - a),
  g * a + bg * (1 - a),
  b * a + bb * (1 - a),
  1,
];

const luminance = ([r, g, b]: RGBA) => {
  const lin = (c: number) => (Math.abs(c) <= 0.04045 ? c / 12.92 : Math.sign(c) * ((Math.abs(c) + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

const ratio = (a: RGBA, b: RGBA) => {
  const x = luminance(a), y = luminance(b);
  const hi = Math.max(x, y), lo = Math.min(x, y);
  return (hi + 0.05) / (lo + 0.05);
};

/** Contrast of `text` over `surface`, each optionally translucent, laid over `base`. */
function contrast(theme: Theme, text: string, surface: string, base = "--background"): number {
  const ground = over(resolve(theme, `var(${surface})`), resolve(theme, `var(${base})`));
  return ratio(over(resolve(theme, `var(${text})`), ground), ground);
}

const AA = 4.5;
const OPAQUE = ["--background", "--card", "--popover", "--muted"];
/** Translucent surfaces sit on the page-level surfaces, not on --muted. */
const BASES = ["--background", "--card", "--popover"];
const NEUTRAL_TEXT = ["--foreground", "--muted-foreground", "--subtle-foreground", "--primary-emphasis"];
const STATUS = ["info", "success", "warning", "danger"];
const SYNTAX = [...css.matchAll(/(--eld-syntax-(?!light-)[\w-]+)\s*:/g)].map(([, k]) => k!);
const SYNTAX_LIGHT = [...css.matchAll(/(--eld-syntax-light-[\w-]+)\s*:/g)].map(([, k]) => k!);
/** Gutter marks on light editor surfaces (diff, exit status, warnings, insights). */
const MARKS_LIGHT = ["--eld-success-deep", "--eld-danger-deep", "--eld-warning-deep", "--eld-magenta-750", "--eld-purple-700"];
/** ANSI black is a background hue; every other palette entry is used as text. */
const ANSI = [...css.matchAll(/(--eld-ansi-[\w-]+)\s*:/g)].map(([, k]) => k!).filter((k) => k !== "--eld-ansi-black");

type Case = [text: string, surface: string, base: string];
const on = (text: string, tints: string[]): Case[] => [
  ...OPAQUE.map((s): Case => [text, s, s]),
  ...tints.flatMap((s) => BASES.map((b): Case => [text, s, b])),
];
const cases: Case[] = [
  ...NEUTRAL_TEXT.flatMap((t) => on(t, ["--hover", "--primary-soft"])),
  ...STATUS.flatMap((h) => on(`--${h}-emphasis`, ["--hover", `--${h}-soft`])),
  ["--card-foreground", "--card", "--card"],
  ["--popover-foreground", "--popover", "--popover"],
  ["--accent-foreground", "--accent", "--accent"],
  ["--primary-foreground", "--primary", "--primary"],
  ["--primary-foreground", "--primary-hover", "--primary-hover"],
  // Fallback gradient stops must support white button labels.
  ...["start", "middle", "end"].map((stop): Case => ["--primary-foreground", `--eld-gradient-${stop}`, `--eld-gradient-${stop}`]),
  ["--destructive-foreground", "--destructive", "--destructive"],
  ...[...SYNTAX_LIGHT, ...MARKS_LIGHT].flatMap((t) => ["--eld-code-light-background", "--eld-code-light-elev"].map((s): Case => [t, s, s])),
  ...[...SYNTAX, ...ANSI, "--code-prompt", "--code-title-foreground", "--code-control-foreground"].flatMap((t) => ["--code-background", "--code-background-elev"].map((s): Case => [t, s, s])),
];

if (process.env["CONTRAST_REPORT"]) {
  for (const theme of Object.keys(themes) as Theme[]) {
    const worst = new Map<string, [number, string]>();
    for (const [t, s, b] of cases) {
      const r = contrast(theme, t, s, b);
      if (!worst.has(t) || r < worst.get(t)![0]) worst.set(t, [r, s === b ? s : `${s}/${b}`]);
    }
    console.log(theme, [...worst].map(([t, [r, s]]) => `${t} ${r.toFixed(2)} ${s}`).join("\n"));
  }
}

for (const theme of Object.keys(themes) as Theme[]) {
  describe(`${theme} theme meets WCAG AA (${AA}:1)`, () => {
    test.each(cases)("%s on %s over %s", (text, surface, base) => {
      expect(contrast(theme, text, surface, base)).toBeGreaterThanOrEqual(AA);
    });
  });

  test(`${theme} sRGB gradient fallback keeps WCAG AA throughout the blend`, () => {
    const stops = ["start", "middle", "end"].map((stop) => resolve(theme, `var(--eld-gradient-${stop})`));
    for (let segment = 0; segment < stops.length - 1; segment++) {
      for (let step = 0; step <= 20; step++) {
        const amount = step / 20;
        const mixed = stops[segment]!.map((c, channel) =>
          c * (1 - amount) + stops[segment + 1]![channel]! * amount,
        ) as RGBA;
        expect(ratio(resolve(theme, "var(--primary-foreground)"), mixed)).toBeGreaterThanOrEqual(AA);
      }
    }
  });
}

describe("tokens.ts mirrors tokens.css primitives", () => {
  const camel = (s: string) => s.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
  const scales: [string, Record<string, string>][] = [
    ["purple", purple],
    ["magenta", magenta],
    ["neutral", neutral],
    ["syntax", syntax],
    ["syntax-light", syntaxLight],
    ["code", code],
    ["ansi", ansi],
    ["status", status],
  ];
  test.each(scales)("%s", (name, scale) => {
    const fromCss = Object.fromEntries(
      [...light]
        .filter(([k]) => (name === "status" ? /^--eld-(info|success|warning|danger)/ : name === "syntax" ? /^--eld-syntax-(?!light-)/ : new RegExp(`^--eld-${name}-`)).test(k))
        .map(([k, v]) => [camel(k.replace(name === "status" ? "--eld-" : `--eld-${name}-`, "")), v]),
    );
    expect(Object.fromEntries(Object.entries(scale).map(([k, v]) => [String(k), v]))).toEqual(fromCss);
  });
});

// Recorded and synthesized casts carry the prompt as truecolor SGR
// (38;2;196;181;253) because ANSI cannot reference CSS variables. Keep that
// literal in sync with --code-prompt (purple-300): see packages/ui
// components/terminal.tsx, lib/asciicast.ts and stories/fixtures/casts.ts.
test("--code-prompt matches the SGR prompt color baked into casts", () => {
  expect(light.get("--code-prompt")).toBe("var(--eld-purple-300)");
  expect(purple[300]).toBe("#c4b5fd");
  expect([0xc4, 0xb5, 0xfd]).toEqual([196, 181, 253]);
});

for (const theme of Object.keys(themes) as Theme[]) {
  test(theme + " chart strokes contrast with dashboard surfaces", () => {
    for (const role of ["primary", "secondary", "tertiary", "quaternary", "neutral", "positive", "negative"]) {
      for (const surface of ["--card", "--background"]) {
        expect(contrast(theme, "--chart-" + role, surface)).toBeGreaterThanOrEqual(3);
      }
    }
  });
}

// Series identity must survive red-green color vision deficiency. Simulate
// protanopia and deuteranopia (Machado, Oliveira and Fernandes 2009, severity
// 1.0) and measure every pair of series in OKLab. A distance of 8 is the
// target for marks that can sit side by side.
describe("chart series stay apart under color vision deficiency", () => {
  const simulations: Record<string, number[][]> = {
    protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  };
  const linear = (c: number) => (Math.abs(c) <= 0.04045 ? c / 12.92 : Math.sign(c) * ((Math.abs(c) + 0.055) / 1.055) ** 2.4);
  const oklab = ([r, g, b]: number[]) => {
    const l = Math.cbrt(0.4122214708 * r! + 0.5363325363 * g! + 0.0514459929 * b!);
    const m = Math.cbrt(0.2119034982 * r! + 0.6806995451 * g! + 0.1073969566 * b!);
    const s = Math.cbrt(0.0883024619 * r! + 0.2817188376 * g! + 0.6299787005 * b!);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const seen = (theme: Theme, token: string, kind: string) => {
    const rgb = resolve(theme, `var(${token})`).slice(0, 3).map(linear);
    return oklab(simulations[kind]!.map((row) => Math.min(1, Math.max(0, row[0]! * rgb[0]! + row[1]! * rgb[1]! + row[2]! * rgb[2]!))));
  };
  const distance = (theme: Theme, a: string, b: string) => Math.min(...Object.keys(simulations).map((kind) => {
    const x = seen(theme, a, kind), y = seen(theme, b, kind);
    return 100 * Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!);
  }));
  const series = ["primary", "secondary", "tertiary", "quaternary"].map((role) => "--chart-" + role);
  const pairs = series.flatMap((a, i) => series.slice(i + 1).map((b): [string, string] => [a, b]));
  for (const theme of Object.keys(themes) as Theme[]) {
    test.each(pairs)(theme + ": %s and %s", (a, b) => {
      expect(distance(theme, a, b)).toBeGreaterThanOrEqual(8);
    });
    test(theme + ": positive and negative", () => {
      expect(distance(theme, "--chart-positive", "--chart-negative")).toBeGreaterThanOrEqual(8);
    });
  }
});
