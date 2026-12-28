/**
 * WCAG 2.x contrast gate for the semantic text/surface pairings in tokens.css,
 * in both themes. Translucent surfaces (`color-mix(..., transparent)`) are
 * composited over each opaque surface they are used on.
 * `CONTRAST_REPORT=1 bun test` prints the worst ratio per text token.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { purple, magenta, neutral, status, syntax, syntaxLight, code, ansi, controlRoom, controlRoomStatus, colorVision } from "../src/tokens";

type RGBA = [number, number, number, number];

const source = readFileSync(new URL("../src/tokens.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The stylesheet with the environment's hue and dark lift resolved: their fallbacks, or the given values. */
function environment(hue?: number, lift = 0): string {
  return source
    .replace(/var\(--env-hue, ([\d.]+)\)/g, (_, fallback: string) => String(hue ?? fallback))
    .replace(/calc\(([\d.]+)% \+ var\(--env-lift, 0%\)( \/ 2)?\)/g, (_, base: string, half?: string) => `${Number(base) + (half ? lift / 2 : lift)}%`);
}
const css = environment();

function block(selector: RegExp, from = 0, text = css): Map<string, string> {
  const m = new RegExp(selector.source, "g");
  m.lastIndex = from;
  const hit = m.exec(text);
  if (!hit) throw new Error(`no block for ${selector}`);
  const body = text.slice(hit.index + hit[0].length, text.indexOf("}", hit.index));
  return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k!, v!.trim()]));
}

const DARK = /\.dark,\s*\[data-theme="dark"\]\s*\{/;
const ENVIRONMENT = /\[data-eld-environment="control-room"\] :where\(\.dark, \[data-theme\]\)\s*\{/;
const ACCESSIBLE = /\[data-chart-palette="accessible"\]\s*\{/;
const VISION = (kind: string) => new RegExp(`\\[data-eld-color-vision="${kind}"\\][^{}]*\\{`);
const light = block(/:root\s*\{/);
const dark = new Map([...light, ...block(DARK)]);
// Displays that cover Display P3 replace accents, status hues and chart series
// with higher-chroma OKLCH values. Every pairing is measured again with them.
const wide = css.indexOf("@media (color-gamut: p3)");
if (wide < 0) throw new Error("no wide-gamut block");
const lightP3 = new Map([...light, ...block(/:root\s*\{/, wide)]);
/** The cool, lifted environment the report pages use: hue 240, dark surfaces 4.5 points lighter. */
const cool = environment(240, 4.5);
const coolLight = new Map([...block(/:root\s*\{/, 0, cool), ...block(ENVIRONMENT, 0, cool)]);
const coolDark = new Map([...block(/:root\s*\{/, 0, cool), ...block(DARK, 0, cool), ...block(ENVIRONMENT, 0, cool)]);
const themes = {
  light,
  dark,
  "light-p3": lightP3,
  "dark-p3": new Map([...dark, ...block(/:root\s*\{/, wide), ...block(DARK, wide)]),
  // The control-room environment remaps surfaces, text and status inks, so
  // every pairing below is measured again inside it.
  "light-control-room": new Map([...light, ...block(ENVIRONMENT)]),
  "dark-control-room": new Map([...dark, ...block(ENVIRONMENT)]),
  "light-cool": coolLight,
  "dark-cool": coolDark,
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
  const pair = /^light-dark\((.+\)|[^,]+),\s*(.+)\)$/.exec(v);
  if (pair) return resolve(theme, pair[theme.startsWith("dark") ? 2 : 1]!);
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

if (process.env["CONTRAST_REPORT"]) {
  for (const theme of Object.keys(themes) as Theme[]) {
    console.log(theme, "chart", ["primary", "secondary", "tertiary", "quaternary", "neutral", "positive", "negative"].map((role) => `${role} ${["--card", "--background"].map((s) => contrast(theme, "--chart-" + role, s).toFixed(2)).join("/")}`).join(", "));
  }
}

// The cool, lifted environment is for report pages, which draw no chart series; its own gate below covers the
// marks they do draw.
for (const theme of (Object.keys(themes) as Theme[]).filter((theme) => !theme.endsWith("-cool"))) {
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

// Machado, Oliveira and Fernandes (2009) at full severity; achromatopsia as luminance alone.
const GRAY = [0.2126, 0.7152, 0.0722];
const VISIONS: Record<string, number[][][]> = {
  protanopia: [[[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]],
  deuteranopia: [[[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]]],
  tritanopia: [[[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]],
  achromatopsia: [[GRAY, GRAY, GRAY]],
};

// Control-room palette (docs/design-guidance.md). Text and inks must clear AA
// on every environment surface, and on a signal's own row tint.
describe("control-room palette", () => {
  const SURFACES = ["--env-background", "--env-panel", "--env-sunk"];
  const TEXT = ["--env-foreground", "--env-foreground-secondary", "--env-foreground-tertiary", "--signal-action"];
  const SIGNALS = ["caution", "error", "improved"];
  const vision = (theme: Theme, kind: string) => new Map([...themes[theme], ...block(VISION(kind))]);
  const accessible = (theme: Theme) => new Map([...themes[theme], ...block(ACCESSIBLE), ...block(VISION("deuteranopia"))]);
  const within = <T,>(theme: Theme, values: Map<string, string>, run: () => T) => {
    const saved = themes[theme];
    themes[theme] = values;
    try { return run(); } finally { themes[theme] = saved; }
  };

  for (const theme of ["light", "dark"] as const) {
    test.each(TEXT.flatMap((t) => SURFACES.map((s): [string, string] => [t, s])))(theme + ": %s on %s", (text, surface) => {
      expect(contrast(theme, text, surface, surface)).toBeGreaterThanOrEqual(AA);
    });

    test.each(SIGNALS)(theme + ": %s ink on surfaces and its own tint", (signal) => {
      for (const palette of [themes[theme], accessible(theme)]) {
        within(theme, palette, () => {
          for (const surface of SURFACES) expect(contrast(theme, `--signal-${signal}-ink`, surface, surface)).toBeGreaterThanOrEqual(AA);
          for (const base of ["--env-background", "--env-panel"]) expect(contrast(theme, `--signal-${signal}-ink`, `--signal-${signal}-soft`, base)).toBeGreaterThanOrEqual(AA);
        });
      }
    });

    test(theme + ": labels read on the action and signal fills", () => {
      expect(contrast(theme, "--signal-action-foreground", "--signal-action", "--signal-action")).toBeGreaterThanOrEqual(AA);
      for (const palette of [themes[theme], accessible(theme)]) {
        within(theme, palette, () => {
          for (const signal of SIGNALS) expect(contrast(theme, `--signal-${signal}-foreground`, `--signal-${signal}`, `--signal-${signal}`)).toBeGreaterThanOrEqual(AA);
        });
      }
    });

    // Marks need 3:1 against the panel they sit on (WCAG 1.4.11).
    test(theme + ": fills contrast with the panel", () => {
      for (const fill of ["--data-rest", "--signal-error", "--signal-improved"]) {
        expect(contrast(theme, fill, "--env-panel", "--env-panel")).toBeGreaterThanOrEqual(3);
      }
      within(theme, accessible(theme), () => {
        expect(contrast(theme, "--signal-improved", "--env-panel", "--env-panel")).toBeGreaterThanOrEqual(3);
      });
    });
  }

  // Coverage tiers are text. Each reads on every surface in both palettes, and
  // the accessible palette keeps all three apart under red-green deficiency.
  const TIER_INKS = { "--coverage-low": "errorInk", "--coverage-partial": "cautionInk", "--coverage-met": "improvedInk" } as const;
  const TIERS = Object.keys(TIER_INKS);
  const TIER_PAIRS = [[0, 1], [0, 2], [1, 2]] as const;
  for (const theme of ["light", "dark"] as const) {
    test(theme + ": coverage tiers read on every surface", () => {
      for (const palette of [themes[theme], accessible(theme)]) {
        within(theme, palette, () => {
          for (const tier of TIERS) for (const surface of SURFACES) expect(contrast(theme, tier, surface, surface)).toBeGreaterThanOrEqual(AA);
        });
      }
    });
    test(theme + ": accessible coverage tiers stay apart", () => {
      within(theme, accessible(theme), () => {
        for (const [a, b] of TIER_PAIRS) expect(tierDistance(theme, TIERS[a]!, TIERS[b]!)).toBeGreaterThanOrEqual(8);
      });
    });
    // Each kind of color vision has its own variables, judged under its own simulation.
    test.each(Object.entries(VISIONS))(theme + ": %s coverage tiers read and stay apart", (kind, matrices) => {
      within(theme, vision(theme, kind), () => {
        for (const tier of TIERS) for (const surface of SURFACES) expect([tier, surface, contrast(theme, tier, surface, surface) >= AA]).toEqual([tier, surface, true]);
        for (const [a, b] of TIER_PAIRS) expect([a, b, Math.round(seen(theme, TIERS[a]!, TIERS[b]!, matrices)) >= 8]).toEqual([a, b, true]);
        if (process.env["CONTRAST_REPORT"]) console.log(theme, kind, TIER_PAIRS.map(([a, b]) => seen(theme, TIERS[a]!, TIERS[b]!, matrices).toFixed(1)).join(" "));
      });
    });

    // Native themes ship 8-bit sRGB. Check the exported inks against CSS first,
    // then repeat the accessibility checks after converting both ink and surface.
    for (const kind of colorVision) {
      test(`${theme}: ${kind} status inks match CSS and remain legible in sRGB`, () => {
        const values = vision(theme, kind);
        for (const [tier, role] of Object.entries(TIER_INKS)) {
          const ink = controlRoomStatus[kind][theme][role];
          expect(resolve(theme, values.get(tier)!)).toEqual(hex(ink));
          values.set(tier, Bun.color(ink, "hex")!);
        }
        for (const surface of SURFACES) values.set(surface, Bun.color(values.get(surface)!, "hex")!);
        within(theme, values, () => {
          for (const tier of TIERS) for (const surface of SURFACES) expect(contrast(theme, tier, surface, surface)).toBeGreaterThanOrEqual(AA);
          for (const [a, b] of TIER_PAIRS) expect(Math.round(seen(theme, TIERS[a]!, TIERS[b]!, VISIONS[kind]!))).toBeGreaterThanOrEqual(8);
        });
      });
    }
  }

  // Known gap: amber cannot be both this light and this contrasting, so the
  // light-theme fill sits near 2.2:1. The guide makes a second cue mandatory
  // for that reason. Hold the measured floor so the gap cannot widen unseen.
  test("amber fill: dark clears 3:1, light holds its documented floor", () => {
    expect(contrast("dark", "--signal-caution", "--env-panel", "--env-panel")).toBeGreaterThanOrEqual(3);
    const lightRatio = contrast("light", "--signal-caution", "--env-panel", "--env-panel");
    expect(lightRatio).toBeGreaterThanOrEqual(2.1);
    expect(lightRatio).toBeLessThan(3);
  });

  // Signals must stay apart under red-green deficiency: 8 in the default
  // palette, and well beyond it for amber against the color-blind "improved".
  function tierDistance(theme: Theme, a: string, b: string) { return distance(theme, a, b); }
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
  function seen(theme: Theme, a: string, b: string, matrices: number[][][]) {
    return Math.min(...matrices.map((matrix) => {
      const [x, y] = [a, b].map((token) => {
        const rgb = resolve(theme, `var(${token})`).slice(0, 3).map(linear);
        return oklab(matrix.map((row) => Math.min(1, Math.max(0, row[0]! * rgb[0]! + row[1]! * rgb[1]! + row[2]! * rgb[2]!))));
      });
      return 100 * Math.hypot(x![0]! - y![0]!, x![1]! - y![1]!, x![2]! - y![2]!);
    }));
  }
  const distance = (theme: Theme, a: string, b: string) => seen(theme, a, b, Object.values(simulations));
  // Data at rest is not a signal and is reported, not gated: in the light
  // theme it sits near "improved" under deuteranopia, where the arrow decides.
  const signals = SIGNALS.map((signal) => `--signal-${signal}`);
  const fills = [...signals, "--data-rest"];
  const among = (tokens: string[]) => tokens.flatMap((a, i) => tokens.slice(i + 1).map((b): [string, string] => [a, b]));
  const pairs = among(signals);
  for (const theme of ["light", "dark"] as const) {
    // The default light green is vivid by choice and cannot also hold 8 from
    // amber and red for red-green viewers: it keeps a floor of 3 here, its
    // arrow or mark carries the meaning, and data-eld-color-vision swaps it for blue.
    test.each(pairs)(theme + ": %s and %s stay apart", (a, b) => {
      const vivid = theme === "light" && [a, b].includes("--signal-improved");
      expect(distance(theme, a, b)).toBeGreaterThanOrEqual(vivid ? 3 : 8);
    });
    test(theme + ": color-blind improved separates from amber", () => {
      within(theme, accessible(theme), () => {
        expect(distance(theme, "--signal-improved", "--signal-caution")).toBeGreaterThanOrEqual(19);
        for (const other of ["--signal-error", "--data-rest"]) expect(distance(theme, "--signal-improved", other)).toBeGreaterThanOrEqual(8);
      });
    });
    if (process.env["CONTRAST_REPORT"]) {
      console.log(theme, "signals", among(fills).map(([a, b]) => `${a}/${b} ${distance(theme, a, b).toFixed(1)}`).join(", "),
        [...TEXT, ...fills, ...SIGNALS.map((signal) => `--signal-${signal}-ink`)].map((t) => `${t} ${contrast(theme, t, "--env-panel", "--env-panel").toFixed(2)}`).join(", "));
    }
  }
});

describe("control-room palette at the report pages' cool hue and dark lift", () => {
  const SURFACES = ["--env-background", "--env-panel", "--env-sunk"];
  const TEXT = ["--env-foreground", "--env-foreground-secondary", "--env-foreground-tertiary", "--signal-action"];
  for (const theme of ["light-cool", "dark-cool"] as const) {
    test.each(TEXT.flatMap((t) => SURFACES.map((s): [string, string] => [t, s])))(theme + ": %s on %s", (text, surface) => {
      expect(contrast(theme, text, surface, surface)).toBeGreaterThanOrEqual(AA);
    });
    test.each(["caution", "error", "improved"])(theme + ": %s ink on surfaces", (signal) => {
      for (const surface of SURFACES) expect(contrast(theme, `--signal-${signal}-ink`, surface, surface)).toBeGreaterThanOrEqual(AA);
    });
    test.each(["--data-rest", "--signal-caution", "--signal-error", "--signal-improved", "--coverage-low", "--coverage-partial", "--coverage-met"])(
      theme + ": %s marks on the panel", (mark) => {
        if (theme === "light-cool" && mark === "--signal-caution") return; // The known amber gap, as in the default palette.
        expect(contrast(theme, mark, "--env-panel", "--env-panel")).toBeGreaterThanOrEqual(3);
      });
    if (process.env["CONTRAST_REPORT"]) {
      console.log(theme, [...TEXT, "--data-rest", "--signal-caution", "--signal-error", "--signal-improved", "--signal-caution-ink", "--signal-error-ink", "--signal-improved-ink"]
        .map((t) => `${t} ${contrast(theme, t, "--env-panel", "--env-panel").toFixed(2)}`).join(", "));
    }
  }
});

test("tokens.ts mirrors the control-room palette", () => {
  const name = (key: string) => {
    const kebab = key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase());
    return /^(caution|error|improved|action)/.test(kebab) ? `--signal-${kebab}` : /^data-/.test(kebab) ? `--${kebab}` : `--env-${kebab}`;
  };
  for (const [theme, values] of [["light", light], ["dark", dark]] as const) {
    for (const [key, value] of Object.entries(controlRoom[theme])) expect([name(key), value]).toEqual([name(key), values.get(name(key))!]);
  }
});
