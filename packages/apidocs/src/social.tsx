/**
 * Link-preview cards: a 1200 by 630 image per page someone is likely to share (the overview, each guide, package and
 * type), in the theme's colors. render() writes each card as markup at social/<page>.png, and the runner rasterizes it
 * (src/social-takumi.ts). Members share their type page's card: an anchor does not change the URL a preview fetches.
 *
 * Every card is one system, flat and quiet so the data is what stands out: the page's ground, a masthead, a headline
 * with its state, and at the right either one headline figure or a short table of bars from zero. Along the foot sit
 * the page's numbers, each over its label with an icon, the diff, and the languages as a legend over a bar on the
 * bottom edge (CardStats). The API reference's pages are one layout of it (cardMarkup); pull requests, releases,
 * repositories, packages, reports, benchmarks and posts are others (statCardMarkup). Color is kept for outcomes: an
 * outcome's value also carries a mark, so a card reads without color.
 */
import { renderToString } from "preact-render-to-string";
import type { TwinMeta } from "./markdown";
import type { Token } from "./model";
import type { Site } from "./site";
import type { Theme } from "./theme";
import { parseHex, parseOklch } from "./color";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** A font the cards are set in: its family name, and its file below the renderer's assets directory. */
export interface CardFont { family: string; asset: string }
/** The cards' fonts, each with one job: Geist sets headlines, Google Sans Flex values, Inter labels, and JetBrains
 *  Mono declarations. The renderer carries them (assets/fonts), so every theme can draw a card. */
export const CARD_FONTS = {
  headline: { family: "Geist", asset: "fonts/geist-latin-wght-normal.woff2" },
  value: { family: "Google Sans Flex", asset: "fonts/google-sans-flex-latin-wght-normal.woff2" },
  label: { family: "Inter", asset: "fonts/inter-latin-wght-normal.woff2" },
  code: { family: "JetBrains Mono", asset: "fonts/jetbrains-mono-latin-wght-normal.woff2" },
} as const satisfies Record<string, CardFont>;
/** Every font a card may use, for the rasterizer to load. */
export const CARD_FONT_LIST: CardFont[] = Object.values(CARD_FONTS);
const HEAD = CARD_FONTS.headline.family;
const VALUE = CARD_FONTS.value.family;
const LABEL = CARD_FONTS.label.family;
const CODE = CARD_FONTS.code.family;

/** The page kinds that get a card of their own. */
const KINDS = new Set(["module", "package", "type", "guide"]);

/** Whether the site has cards: they need its address, since a preview fetches og:image as an absolute URL. */
export function cardsOn(theme: Theme): boolean {
  return !!theme.baseUrl && theme.socialCard !== false;
}

/** Whether a page of this kind has a card of its own. */
export function hasCard(theme: Theme, kind: string | undefined): boolean {
  return cardsOn(theme) && !!kind && KINDS.has(kind);
}

/** Where a page's card is written, from the site root. */
export function cardPath(page: string): string {
  return `social/${page}.png`;
}

/** What a card shows besides the page's title and summary. */
export interface CardDetail {
  /** Above the title: where the page sits (its package, its module). */
  trail?: string | undefined;
  /** The emblem: a letter (the navigator's kind glyph) or SVG markup (the overview's mark), and its color. */
  glyph: { letter?: string; svg?: string; tone: Tone };
  /** The declaration, drawn in the syntax colors. */
  code?: Token[];
  /** The page's numbers, along the card's foot. */
  stats?: CardStats | undefined;
}

/**
 * The data a card carries, like a repository card's: what any page of the ecosystem can state about itself in a
 * glance. Each part is optional; a card draws the ones it has, in this order along its foot: the metrics, the diff,
 * and the language breakdown as a legend over a bar along the bottom edge.
 */
export interface CardStats {
  /** Counts and measures, each a value over a short label ("12" over "types"): the first five are drawn, or the
   *  first three beside a diff. A tone colors the value
   *  and puts a mark beside it: good is green with a check, warn amber with a bang, bad red with a cross (for a
   *  failure only); the rest stay in the foreground. */
  metrics?: CardMetric[];
  /** Lines added and removed, and files changed: a pull request's, a commit's, a release's. */
  diff?: { added: number; removed: number; files?: number };
  /** The languages, each with its weight (lines, files, types: any one unit), drawn in proportion. */
  languages?: CardLanguage[];
}
export type Outcome = "good" | "warn" | "bad";
export interface CardMetric {
  value: string | number;
  /** Drawn under the value, smaller ("12" over "types"). */
  label?: string | undefined;
  /** Drawn before the label ("since" before "2.1"'s label). */
  prefix?: string | undefined;
  tone?: Outcome | undefined;
  /** A small picture beside the label, so a reader finds a count by its shape. */
  icon?: CardIcon | undefined;
}
export interface CardLanguage { name: string; weight: number; color?: string }

/** The colors a language bar uses for languages it knows, as GitHub's linguist draws them, so a reader recognizes
 *  them; others take a neutral gray. */
export const LANGUAGE_COLOR: Record<string, string> = {
  java: "#b07219", kotlin: "#a97bff", javascript: "#f1e05a", typescript: "#3178c6", python: "#3572a5", ruby: "#701516",
  rust: "#dea584", go: "#00add8", c: "#555555", "c++": "#f34b7d", swift: "#f05138", scala: "#c22d40", groovy: "#4298b8",
  shell: "#89e051", html: "#e34c26", css: "#663399", markdown: "#083fa1", wasm: "#04133b", pkl: "#6b9543",
};

/** The colors a glyph can take: the navigator's tones, each a token of the theme. */
export type Tone = "class" | "interface" | "record" | "enum" | "annotation" | "object" | "exception" | "keyword" | "accent";
const TONE_TOKEN: Record<Tone, string> = {
  class: "syn-function", interface: "syn-type", record: "syn-string", enum: "syn-number", annotation: "syn-annotation",
  object: "syn-keyword", exception: "deprecated", keyword: "syn-keyword", accent: "accent",
};

/** The pictures a metric or a state can carry, each drawn as a 16px outline. */
export type CardIcon = keyof typeof ICONS;
const ICONS = {
  star: `<path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z"/>`,
  fork: `<circle cx="4" cy="3.5" r="1.6"/><circle cx="12" cy="3.5" r="1.6"/><circle cx="8" cy="12.5" r="1.6"/><path d="M4 5.1v1.4c0 1 .8 1.8 1.8 1.8h4.4c1 0 1.8-.8 1.8-1.8V5.1M8 8.3v2.6"/>`,
  issue: `<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="1.2"/>`,
  pull: `<circle cx="4" cy="3.5" r="1.6"/><circle cx="4" cy="12.5" r="1.6"/><circle cx="12" cy="12.5" r="1.6"/><path d="M4 5.1v5.8M12 10.9V6.5c0-1.1-.9-2-2-2H8M9.6 2.7 7.8 4.5l1.8 1.8"/>`,
  merge: `<circle cx="4" cy="3.5" r="1.6"/><circle cx="4" cy="12.5" r="1.6"/><circle cx="12" cy="8" r="1.6"/><path d="M4 5.1v5.8M4 5.1c0 2 2 2.9 6.4 2.9"/>`,
  draft: `<circle cx="8" cy="8" r="6" stroke-dasharray="2.4 2.3"/>`,
  commit: `<circle cx="8" cy="8" r="2.6"/><path d="M1.5 8h3.9M10.6 8h3.9"/>`,
  people: `<circle cx="6" cy="5" r="2.4"/><path d="M1.5 13.5c0-2.5 2-4.2 4.5-4.2s4.5 1.7 4.5 4.2M11 2.9a2.4 2.4 0 0 1 0 4.3M12.2 9.6c1.4.6 2.3 2 2.3 3.9"/>`,
  download: `<path d="M8 2v8.2M4.6 7 8 10.4 11.4 7M2.5 13.5h11"/>`,
  check: `<path d="m3 8.5 3.2 3.2L13 4.8"/>`,
  cross: `<path d="m4 4 8 8M12 4l-8 8"/>`,
  alert: `<path d="M8 2.8v6.6M8 12.6v.4"/>`,
  comment: `<path d="M2.5 3.5h11V11H8l-3 2.5V11H2.5z"/>`,
  file: `<path d="M4 1.8h5l3 3v9.4H4zM9 1.8v3h3"/>`,
  tag: `<path d="M2 2h5.5L14 8.5 8.5 14 2 7.5z"/><circle cx="5.2" cy="5.2" r="1"/>`,
  clock: `<circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.4 1.6"/>`,
  package: `<path d="m8 1.6 5.6 3.2v6.4L8 14.4l-5.6-3.2V4.8zM2.4 4.8 8 8l5.6-3.2M8 8v6.4"/>`,
  code: `<path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5"/>`,
  scale: `<path d="M8 2v12M4.5 14h7M3 4.5h10M3 4.5l-1.8 4.3a1.9 1.9 0 0 0 3.6 0zM13 4.5l-1.8 4.3a1.9 1.9 0 0 0 3.6 0z"/>`,
} as const;

// The stylesheet's defaults (src/styles/apidocs.css), for a theme that leaves a token unset or sets one to a value a
// card cannot draw, such as color-mix().
const DEFAULTS: Record<"light" | "dark", Record<string, string>> = {
  light: {
    bg: "oklch(99.059% 0.0017 247.839)", fg: "oklch(21.685% 0.01509 261.617)", muted: "oklch(45.541% 0.02655 263.037)",
    rule: "oklch(91.83% 0.00875 264.52)", accent: "oklch(49.4% 0.08141 208.54)",
    "syn-keyword": "oklch(46.111% 0.16624 315.205)", "syn-type": "oklch(44.632% 0.07384 210.379)",
    "syn-function": "oklch(45.846% 0.16697 265.949)", "syn-string": "oklch(47.612% 0.10049 157.022)",
    "syn-number": "oklch(50.112% 0.12797 52.531)", "syn-annotation": "oklch(49.402% 0.10925 66.906)",
    deprecated: "oklch(49.291% 0.15737 31.846)",
  },
  dark: {
    bg: "oklch(18.079% 0.00953 255.642)", fg: "oklch(93.061% 0.00581 264.531)", muted: "oklch(73.897% 0.0208 260.165)",
    rule: "oklch(29.114% 0.01854 258.368)", accent: "oklch(76.813% 0.09823 203.685)",
    "syn-keyword": "oklch(76.528% 0.11869 315.718)", "syn-type": "oklch(80.181% 0.09233 203.396)",
    "syn-function": "oklch(78.123% 0.11032 268.427)", "syn-string": "oklch(80.46% 0.09072 155.262)",
    "syn-number": "oklch(81.27% 0.10204 64.602)", "syn-annotation": "oklch(79.118% 0.11843 79.713)",
    deprecated: "oklch(73.872% 0.12799 30.977)",
  },
};

function color(theme: Theme, scheme: "light" | "dark", name: string): string {
  const value = theme.tokens?.[scheme]?.[name]?.trim();
  return value && /^(#[0-9a-f]{3,8}|(oklch|oklab|rgba?|hsla?)\([^()]*\))$/i.test(value) ? value : DEFAULTS[scheme][name]!;
}

const svgUrl = (svg: string) => `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;

/** The words a card names a page's kind by. */
function kindLabel(kind: string): string {
  if (kind === "module") return "API reference";
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

/**
 * The card's measures. A preview is often shown at a third of its size, so nothing is set under 20px, and the sizes
 * are few: `small` for a unit or a note, `label` for every label, `text` for the summary, `number` for a value of
 * the foot. Every card puts its parts at the same heights: the masthead, the title block from TOP, the foot.
 */
const PAD = 60;
const ASIDE = 400;
const GUTTER = 60;
const TOP = 132;
const SIZE = { small: 20, label: 22, text: 27, number: 44 } as const;
const INNER = CARD_WIDTH - 2 * PAD;
/** The text column: the image less its padding, and the aside with its gutter when the card has one. */
const column = (aside: boolean) => INNER - (aside ? ASIDE + GUTTER : 0);

/** A title in words: on one line as large as fits, up to the large size; when that would be little larger than the
 *  small size, on two lines at the small one. */
function wordsLayout(title: string, width: number, sizes: readonly [number, number]): number {
  const one = Math.min(sizes[0], Math.floor(width / (0.54 * Math.max(title.length, 1))));
  return one >= sizes[1] + 6 ? one : sizes[1];
}

/**
 * How a title is set: the largest size that puts it on one line of the column, up to `max`. A dotted name (a package)
 * that would fall under 52px there breaks after the dot that best halves it, and is sized to show both lines whole;
 * a name with nowhere to break stays on one line, smaller.
 */
function titleLayout(title: string, width: number, max = 84): { size: number; lines: string[] } {
  const fit = (chars: number) => Math.floor(width / (0.56 * Math.max(chars, 1))); // Geist, a little wide of its mean
  const one = fit(title.length);
  const cuts = [...title.matchAll(/[.\s]/g)].map(m => m.index! + 1);
  if (one >= 52 || !cuts.length) return { size: Math.max(36, Math.min(max, one)), lines: [title] };
  const at = cuts.reduce((best, cut) => (Math.max(cut, title.length - cut) < Math.max(best, title.length - best) ? cut : best));
  const lines = [title.slice(0, at).trimEnd(), title.slice(at).trimStart()];
  return { size: Math.max(36, Math.min(Math.min(max, 60), fit(Math.max(...lines.map(l => l.length))))), lines };
}

/** The navigator's exception glyph, a bolt: the card's fonts have no ⚡. */
const bolt = (fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="${fill}" d="M13.5 2 4 13.5h6.5L9 22l11-12.5h-6.8z"/></svg>`;

/**
 * The outcome colors, per scheme, from @elide-dev/tokens' signals: `ink` sets a value, `fill` a bar. Good is green,
 * warn amber, bad red. Bad is for a failure only: a removed line or a closed pull request is no failure, and stays in
 * the foreground's quieter ink.
 */
const OUTCOME = {
  light: {
    good: { ink: "#00732f", fill: "#1fa551" }, warn: { ink: "#7c4a03", fill: "#e09a1c" }, bad: { ink: "#a81b1e", fill: "#d53a35" },
  },
  dark: {
    good: { ink: "#4fe884", fill: "#4fe884" }, warn: { ink: "#f3c46a", fill: "#eaa935" }, bad: { ink: "#ff9d93", fill: "#f0655a" },
  },
} as const;
/** The mark an outcome carries beside its color. */
const OUTCOME_MARK: Record<Outcome, CardIcon> = { good: "check", warn: "alert", bad: "cross" };

/** A color as #rrggbb, for an SVG's stroke: hex and oklch() as a theme sets them, else the fallback. */
function hex(color: string, fallback: string): string {
  try {
    const { rgb } = color.startsWith("#") ? parseHex(color) : parseOklch(color);
    return `#${rgb.map(c => Math.round(255 * Math.min(1, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;
  } catch {
    return fallback;
  }
}

/** A color with an alpha, for a quiet bar: hex and the functional forms a theme may set. */
function alpha(color: string, a: number): string {
  if (color.startsWith("#")) {
    const h = color.length <= 5 ? [...color.slice(1, 4)].map(ch => ch + ch).join("") : color.slice(1, 7);
    return `#${h}${Math.round(a * 255).toString(16).padStart(2, "0")}`;
  }
  return color.replace(/\)$/, ` / ${a})`).replace(/^(rgb|hsl)a\(/, "$1(").replace(/,\s*[\d.]+\s*\/ /, " / ");
}

const fmt = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k` : n.toLocaleString("en-US"));

/** The palette a card is drawn in: the page's ground and ink, and the accent that names its kind. */
export interface CardInk {
  bg: string; fg: string; muted: string; rule: string; accent: string; scheme: "light" | "dark";
  /** The ground of a table or an emblem, a step off the page; the page's own when unset. */
  panel?: string | undefined;
}

/** Elide's control-room palette (@elide-dev/tokens): a restful grey-green ground, and violet for what is the
 *  reader's to act on. */
export const BRAND_INK = {
  light: { scheme: "light", bg: "#e8eeeb", panel: "#f2f6f4", fg: "#1f292d", muted: "#4d595c", rule: "#cbd6d1", accent: "#5b4994" },
  dark: { scheme: "dark", bg: "#161d1f", panel: "#1d2527", fg: "#dde4e2", muted: "#a2aeb0", rule: "#313b3e", accent: "#b5abe7" },
} as const satisfies Record<"light" | "dark", CardInk>;

/** Bits of text set in the card's type roles. */
function Label({ ink, children, style }: { ink: CardInk; children: preact.ComponentChildren; style?: Record<string, string | number> }) {
  return <span style={{ fontFamily: LABEL, fontSize: `${SIZE.label}px`, fontWeight: 500, color: ink.muted, lineHeight: 1, ...style }}>{children}</span>;
}
function Value({ color, size = SIZE.number, children }: { color: string; size?: number; children: preact.ComponentChildren }) {
  return <span style={{ fontFamily: VALUE, fontSize: `${size}px`, fontWeight: 600, color, letterSpacing: "-0.02em", lineHeight: 1 }}>{children}</span>;
}
function Icon({ name, color, size = 22, style }: { name: CardIcon; color: string; size?: number; style?: Record<string, string | number> }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
  return <img alt="" src={svgUrl(svg)} style={{ width: `${size}px`, height: `${size}px`, ...style }} />;
}

/** The share of a diff that was added, as five boxes, the way a reader knows it from a pull request. */
function DiffBoxes({ ink, added, removed }: { ink: CardInk; added: number; removed: number }) {
  const total = added + removed;
  const plus = total ? Math.max(added ? 1 : 0, Math.min(removed ? 4 : 5, Math.round((5 * added) / total))) : 0;
  const boxes = [0, 1, 2, 3, 4].map(place => ({ id: `box-${place}`, fill: !total ? ink.rule : place < plus ? OUTCOME[ink.scheme].good.fill : alpha(ink.muted, 0.55) }));
  return (
    <div style={{ display: "flex", marginRight: "10px" }}>
      {boxes.map(b => <span key={b.id} style={{ width: "14px", height: "14px", borderRadius: "3px", marginRight: "3px", background: b.fill }} />)}
    </div>
  );
}

/** One number of the foot, in its column: the value, with its outcome's mark, over its label and what pictures it. */
function Cell({ ink, children, label, lead, width }: { ink: CardInk; children: preact.ComponentChildren; label?: string | undefined; lead?: preact.ComponentChildren; width: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: `${width}px` }}>
      <div style={{ display: "flex", alignItems: "center", height: "46px" }}>{children}</div>
      {label || lead
        ? <div style={{ display: "flex", alignItems: "center", marginTop: "12px", height: "24px" }}>
            {lead}
            <Label ink={ink} style={{ whiteSpace: "nowrap" }}>{label ?? ""}</Label>
          </div>
        : null}
    </div>
  );
}

/** The numbers under a hairline, in even columns across the card, each over its label: at most five, or three
 *  beside a diff, which takes two columns. */
function Numbers({ stats, ink }: { stats: CardStats; ink: CardInk }) {
  const out = OUTCOME[ink.scheme];
  const quiet = hex(ink.muted, ink.scheme === "dark" ? "#a2aeb0" : "#4d595c");
  const diff = stats.diff;
  const metrics = (stats.metrics ?? []).slice(0, diff ? 3 : 5);
  // Few numbers keep a quarter of the card each, so they do not drift apart.
  const unit = Math.floor(INNER / Math.max(4, metrics.length + (diff ? 2 : 0)));
  const files = diff?.files;
  const changed = files === undefined ? "changed" : files === 1 ? "1 file" : `${fmt(files)} files`;
  return (
    <div style={{ display: "flex", flexDirection: "column", margin: `0 ${PAD}px` }}>
      <div style={{ display: "flex", height: "1.5px", background: ink.rule }} />
      <div style={{ display: "flex", alignItems: "flex-start", padding: "26px 0 28px" }}>
        {metrics.map(m => (
          <Cell key={`${m.prefix ?? ""}${m.value}${m.label ?? ""}`} ink={ink} width={unit} label={[m.prefix, m.label].filter(Boolean).join(" ")}
            lead={m.icon ? <Icon name={m.icon} color={quiet} style={{ marginRight: "9px" }} /> : null}>
            {m.tone ? <Icon name={OUTCOME_MARK[m.tone]} color={out[m.tone].ink} size={30} style={{ marginRight: "6px" }} /> : null}
            <Value color={m.tone ? out[m.tone].ink : ink.fg}>{typeof m.value === "number" ? fmt(m.value) : m.value}</Value>
          </Cell>
        ))}
        {diff
          ? <Cell ink={ink} width={2 * unit} label={changed} lead={<DiffBoxes ink={ink} added={diff.added} removed={diff.removed} />}>
              <Value color={out.good.ink}>{`+${fmt(diff.added)}`}</Value>
              <span style={{ width: "16px" }} />
              <Value color={ink.muted}>{`−${fmt(diff.removed)}`}</Value>
            </Cell>
          : null}
      </div>
    </div>
  );
}

/** A language's color: its own, the one a reader knows it by, or a neutral gray. */
const languageColor = (ink: CardInk, l: CardLanguage) => l.color ?? LANGUAGE_COLOR[l.name.toLowerCase()] ?? (ink.scheme === "dark" ? "#73727a" : "#a9a6b6");

/** The largest languages by name and share, and the rest counted as one: the bar below still shows each. */
function Legend({ langs, ink }: { langs: CardLanguage[]; ink: CardInk }) {
  const total = langs.reduce((sum, l) => sum + l.weight, 0);
  const rest = langs.slice(5).reduce((sum, l) => sum + l.weight, 0);
  const share = (weight: number) => {
    const pct = (100 * weight) / total;
    return `${pct < 10 ? pct.toFixed(1).replace(/\.0$/, "") : Math.round(pct)}%`;
  };
  return (
    <div style={{ display: "flex", alignItems: "center", height: "24px", padding: `0 ${PAD}px`, marginBottom: "24px" }}>
      {langs.slice(0, 5).map(l => (
        <div key={l.name} style={{ display: "flex", alignItems: "center", marginRight: "30px" }}>
          <span style={{ width: "14px", height: "14px", borderRadius: "7px", background: languageColor(ink, l), marginRight: "10px" }} />
          <Label ink={ink} style={{ color: ink.fg, fontWeight: 600, marginRight: "8px" }}>{l.name}</Label>
          <Label ink={ink}>{share(l.weight)}</Label>
        </div>
      ))}
      {rest ? <Label ink={ink}>{`Other ${share(rest)}`}</Label> : null}
    </div>
  );
}

/**
 * The card's foot: the numbers, then every language with its share, then the languages in proportion as a bar along
 * the bottom edge. A card with neither shows its address over the accent's rule.
 */
function Foot({ stats, ink, address }: { stats: CardStats | undefined; ink: CardInk; address: string }) {
  const langs = (stats?.languages ?? []).filter(l => l.weight > 0);
  const numbers = !!(stats?.metrics?.length || stats?.diff);
  return (
    <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 0, right: 0, bottom: 0 }}>
      {numbers ? <Numbers stats={stats!} ink={ink} /> : null}
      {langs.length ? <Legend langs={langs} ink={ink} /> : null}
      {!langs.length && !numbers && address
        ? <div style={{ display: "flex", padding: `0 ${PAD}px 40px` }}><Label ink={ink} style={{ fontFamily: CODE }}>{address}</Label></div>
        : null}
      <div style={{ display: "flex", height: langs.length ? "12px" : "6px", width: "100%", background: langs.length ? ink.rule : ink.accent }}>
        {langs.map(l => <div key={l.name} style={{ display: "flex", flexGrow: l.weight, flexBasis: 0, background: languageColor(ink, l), marginLeft: l === langs[0] ? 0 : "3px" }} />)}
      </div>
    </div>
  );
}

/** How tall the foot stands, for the body above it to keep clear. */
function footHeight(stats: CardStats | undefined, address = ""): number {
  const numbers = !!(stats?.metrics?.length || stats?.diff);
  const langs = !!stats?.languages?.some(l => l.weight > 0);
  return (numbers ? 138 : 0) + (langs ? 48 + 12 : 6) + (!numbers && !langs && address ? 62 : 0);
}

/** The ground every card shares: the page's own flat field. Nothing glows, so the card's colors keep their meaning. */
function Ground({ ink, children }: { ink: CardInk; children: preact.ComponentChildren }) {
  return (
    <div style={{ display: "flex", position: "relative", width: `${CARD_WIDTH}px`, height: `${CARD_HEIGHT}px`, background: ink.bg, color: ink.fg, fontFamily: LABEL, overflow: "hidden" }}>
      {children}
    </div>
  );
}

/** The emblem: the navigator's glyph on a flat tile a step off the ground, with a hairline rim. */
function Emblem({ ink, tone, glyph }: { ink: CardInk; tone: string; glyph: { letter?: string | undefined; svg?: string | undefined } }) {
  const size = 176;
  return (
    <div style={{ display: "flex", width: `${size}px`, height: `${size}px`, borderRadius: "36px", alignItems: "center", justifyContent: "center",
      background: ink.panel ?? ink.bg, border: `1.5px solid ${ink.rule}` }}>
      {glyph.svg
        ? <img alt="" src={svgUrl(glyph.svg)} style={{ width: "100px", height: "100px" }} />
        : <div style={{ fontFamily: CODE, fontSize: glyph.letter!.length > 1 ? "80px" : "104px", fontWeight: 700, color: tone, lineHeight: 1 }}>{glyph.letter}</div>}
    </div>
  );
}

/** The card's top line: the product's mark or name at the left, and where the page lives at the right. */
function Masthead({ ink, logo, product, note }: { ink: CardInk; logo?: string | undefined; logoHeight?: number; product: string; note?: string | undefined }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", position: "absolute", top: "48px", left: `${PAD}px`, width: `${INNER}px`, height: "40px" }}>
      {logo ? <img alt={product} src={svgUrl(logo)} style={{ height: "38px" }} /> : <span style={{ fontFamily: HEAD, fontSize: "30px", fontWeight: 600, letterSpacing: "-0.02em" }}>{product}</span>}
      {note ? <Label ink={ink} style={{ fontFamily: CODE }}>{note}</Label> : null}
    </div>
  );
}

/** The card's palette for a theme: its scheme's ground and ink (light unless the theme asks for dark). */
export function cardInk(theme: Theme): CardInk {
  const scheme = theme.socialCard && theme.socialCard.scheme === "dark" ? "dark" : "light";
  const c = (name: string) => color(theme, scheme, name);
  const set = (name: string) => {
    const value = theme.tokens?.[scheme]?.[name]?.trim();
    return value && /^(#[0-9a-f]{3,8}|(oklch|oklab|rgba?|hsla?)\([^()]*\))$/i.test(value) ? value : undefined;
  };
  return { scheme, bg: c("bg"), panel: set("surface"), fg: c("fg"), muted: c("muted"), rule: c("rule"), accent: c("accent") };
}

/** The card's markup for one page, with inline styles only: what the rasterizer reads. */
export function cardMarkup(site: Site, theme: Theme, meta: TwinMeta, detail: CardDetail): string {
  const ink = cardInk(theme);
  const { scheme } = ink;
  const c = (name: string) => color(theme, scheme, name);
  // Two colors carry the card: the theme's accent and the page's kind (the emblem, the label). A theme that sets its
  // own accent but not this kind's syntax color has a palette the default would clash with (a default blue on a red
  // brand): the kind takes the accent. Exceptions keep their warning color.
  const own = (name: string) => color(theme, scheme, name) !== DEFAULTS[scheme][name];
  const toneToken = TONE_TOKEN[detail.glyph.tone];
  const tone = own("accent") && !own(toneToken) && toneToken !== "deprecated" ? c("accent") : c(toneToken);
  const logo = scheme === "dark" ? (theme.logo?.dark ?? theme.logo?.light) : theme.logo?.light;
  const product = theme.productName ?? site.model.module.name;
  const version = site.model.module.version;
  const address = theme.baseUrl ? theme.baseUrl.replace(/^https?:\/\//, "").replace(/\/$/, "") : "";
  const width = column(true);
  const title = titleLayout(meta.title, width, 72);
  const glyphSvg = detail.glyph.svg ?? (detail.glyph.tone === "exception" ? bolt(hex(tone, "#a81b1e")) : undefined);
  // The declaration as one line of tokens: its own line breaks and indentation folded to single spaces. Each keeps its
  // offset in the line, its key.
  const code: (Token & { at: number })[] = [];
  let at = 0;
  for (const token of detail.code ?? []) {
    let text = token.text.replace(/\s+/g, " ");
    if (/[<(]$/.test(code.at(-1)?.text ?? "") || !code.length) text = text.trimStart();
    if (/^[<(]/.test(text)) text = text.trimEnd();
    if (/^ ?[>),]/.test(text) && code.length) code.at(-1)!.text = code.at(-1)!.text.trimEnd();
    if (text) code.push({ ...token, text, at }), (at += text.length);
  }
  const syntax = (token: Token) =>
    token.kind === "keyword" ? c("syn-keyword") : token.kind === "type" ? c("syn-type") : token.kind === "annotation" ? c("syn-annotation")
      : token.kind === "punct" ? c("muted") : c("fg");
  return renderToString(
    <Ground ink={ink}>
      <Masthead ink={ink} logo={logo} product={product} note={[logo ? product : "", version ? `v${version}` : ""].filter(Boolean).join("  ")} />
      <Body foot={footHeight(detail.stats, address)}>
        <div style={{ display: "flex", flexDirection: "column", width: `${width}px` }}>
          <div style={{ display: "flex", alignItems: "center", height: "36px" }}>
            <Label ink={ink} style={{ color: tone, fontWeight: 600, marginRight: "12px" }}>{kindLabel(meta.kind)}</Label>
            {detail.trail ? <Label ink={ink} style={{ lineClamp: 1 }}>{detail.trail}</Label> : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontFamily: HEAD, fontSize: `${title.size}px`, fontWeight: 600, lineHeight: 1.08, letterSpacing: "-0.035em", marginTop: "10px" }}>
            {title.lines.map(line => <span key={line} style={{ whiteSpace: "nowrap" }}>{line}</span>)}
          </div>
          {code.length
            ? <div style={{ display: "flex", flexWrap: "wrap", fontFamily: CODE, fontSize: `${SIZE.label}px`, lineHeight: 1.45, marginTop: "18px", maxHeight: "64px", overflow: "hidden" }}>
                {code.map(token => <span key={token.at} style={{ color: syntax(token), whiteSpace: "pre", fontWeight: token.kind === "name" ? 700 : 400 }}>{token.text}</span>)}
              </div>
            : null}
          {meta.description
            ? <div style={{ fontFamily: LABEL, fontSize: `${SIZE.text}px`, lineHeight: 1.36, color: ink.muted, marginTop: code.length ? "10px" : "18px", lineClamp: 2 }}>{meta.description}</div>
            : null}
        </div>
        <Emblem ink={ink} tone={tone} glyph={{ letter: detail.glyph.letter, svg: glyphSvg }} />
      </Body>
      <Foot stats={detail.stats} ink={ink} address={address} />
    </Ground>,
  );
}

/** The card's body: the title block and its aside, from the same height on every card down to the foot. A card with
 *  no foot to speak of has no numbers to anchor it, so its body sits in the middle. */
function Body({ foot, children }: { foot: number; children: preact.ComponentChildren }) {
  const bare = foot < 100;
  const top = bare ? 88 : TOP;
  return (
    <div style={{ display: "flex", alignItems: bare ? "center" : "flex-start", justifyContent: "space-between", position: "absolute", top: `${top}px`, left: `${PAD}px`, width: `${INNER}px`, height: `${CARD_HEIGHT - top - foot}px` }}>
      {children}
    </div>
  );
}

/**
 * A card for any page of the ecosystem, from its data: a pull request, a release with its downloads, a repository, a
 * package with its sizes, a benchmark or test report, a blog post. Each layout is this contract filled in
 * differently; what a card has no data for, it leaves out.
 */
export interface StatCard {
  ink: CardInk;
  /** The mark at the top left, as SVG markup, or the product's name in its place. */
  logo?: string | undefined;
  product?: string | undefined;
  /** At the top right: where the page lives ("elide-dev/elide #2214"). */
  note?: string | undefined;
  /** Over the title: what the page is ("Release", "Benchmark"), in the accent, then where it sits. */
  kind?: string | undefined;
  trail?: string | undefined;
  /** Over the title, first: where the thing stands ("Open", "Merged", "Latest"), as a word with a picture. A state
   *  is no outcome, so it stays in the foreground unless it has a tone. */
  state?: CardState | undefined;
  title: string;
  /** Under the title: one or two lines. */
  summary?: string | undefined;
  /** The headline figure, at the right: a pass rate, a score, a speedup, in its outcome's color, with its change
   *  (an arrow for the direction; the tone says whether that is good) and the runs behind it as small bars. */
  figure?: CardFigure | undefined;
  /** In the figure's place, or under it: a short table, each row a bar from zero (download sizes, the runtimes of a
   *  benchmark, a package's bundles). */
  table?: CardTable | undefined;
  stats?: CardStats | undefined;
  address?: string | undefined;
}
export interface CardState { label: string; icon?: CardIcon | undefined; tone?: Outcome | undefined }
export interface CardFigure {
  value: string;
  label?: string | undefined;
  tone?: Outcome | undefined;
  change?: { value: string; direction: "up" | "down"; tone?: Outcome | undefined } | undefined;
  /** The recent runs, oldest first, each a bar of its height (any unit), toned like the figure unless it has its own. */
  series?: { value: number; tone?: Outcome | undefined }[] | undefined;
}
export interface CardTable {
  /** Over the rows ("Downloads", "Requests per second"), and at its right what the values are ("gzip"). */
  title?: string | undefined;
  unit?: string | undefined;
  /** At most four rows are drawn, or two under a figure. */
  rows: CardRow[];
}
export interface CardRow {
  label: string;
  /** As the reader sees it ("48.2 MB", "412k"). */
  value: string;
  /** What the bar is drawn from, in any one unit across the rows; a row without one has no bar. */
  weight?: number | undefined;
  /** After the value, quieter: a factor against another row ("3.1×"), a share. */
  note?: string | undefined;
  /** The row the card is about: its bar is drawn in the accent, or in its outcome's color. */
  emphasis?: boolean | undefined;
  tone?: Outcome | undefined;
}

/** The recent runs as small bars, the current one solid. Their floor sits a little under the lowest run, so the
 *  bars show the change and not the whole. */
function Runs({ runs, fill, tall }: { runs: NonNullable<CardFigure["series"]>; fill: (tone: Outcome | undefined) => string; tall: number }) {
  const series = runs.map((run, place) => ({ ...run, id: `run-${place}`, current: place === runs.length - 1 }));
  const top = Math.max(...series.map(s => s.value), 0) || 1;
  const low = Math.min(...series.map(s => s.value), top);
  const floor = Math.max(0, low - (top - low) * 0.6);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", height: `${tall}px` }}>
      {series.map(s => (
        <div key={s.id} style={{ display: "flex", width: "15px", marginLeft: "6px", borderRadius: "3px",
          height: `${Math.max(4, Math.round((tall * (s.value - floor)) / (top - floor || 1)))}px`,
          background: alpha(fill(s.tone), s.current ? 1 : 0.38) }} />
      ))}
    </div>
  );
}

/** How the figure is set: alone it stands tall at the right; over a table it shares a line with its runs. */
const FIGURE = {
  tall: { direction: "column", align: "flex-end", gap: "16px", change: 28, label: `${SIZE.label}px`, runs: 72, lift: "28px" },
  compact: { direction: "row", align: "flex-start", gap: "10px", change: 24, label: `${SIZE.label}px`, runs: 44, lift: "0" },
} as const;

/** The headline figure with its change and its runs. */
function Figure({ ink, figure, compact }: { ink: CardInk; figure: CardFigure; compact: boolean }) {
  const out = OUTCOME[ink.scheme];
  const set = compact ? FIGURE.compact : FIGURE.tall;
  const size = compact ? 64 : figure.value.length > 5 ? 96 : 116;
  const fill = (tone: Outcome | undefined) => (tone ?? figure.tone ? out[(tone ?? figure.tone)!].fill : ink.accent);
  const change = figure.change;
  return (
    <div style={{ display: "flex", flexDirection: set.direction, alignItems: "flex-end", justifyContent: "space-between", width: "100%" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: set.align }}>
        <Value color={figure.tone ? out[figure.tone].ink : ink.fg} size={size}>{figure.value}</Value>
        <div style={{ display: "flex", alignItems: "baseline", marginTop: set.gap }}>
          {change ? <Value color={change.tone ? out[change.tone].ink : ink.muted} size={set.change}>{`${change.direction === "up" ? "↑" : "↓"} ${change.value}`}</Value> : null}
          {figure.label ? <Label ink={ink} style={{ fontSize: set.label, marginLeft: change ? "12px" : 0 }}>{figure.label}</Label> : null}
        </div>
      </div>
      {figure.series?.length ? <div style={{ display: "flex", marginTop: set.lift }}><Runs runs={figure.series} fill={fill} tall={set.runs} /></div> : null}
    </div>
  );
}

/** The table: each row its label and value on one line, over a bar from zero. */
function Table({ ink, table, max }: { ink: CardInk; table: CardTable; max: number }) {
  const out = OUTCOME[ink.scheme];
  const rows = table.rows.slice(0, max);
  const top = Math.max(...rows.map(r => r.weight ?? 0), 0) || 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
      {table.title || table.unit
        ? <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: "36px" }}>
            <Label ink={ink} style={{ color: ink.fg, fontWeight: 600 }}>{table.title ?? ""}</Label>
            <Label ink={ink} style={{ fontSize: `${SIZE.small}px` }}>{table.unit ?? ""}</Label>
          </div>
        : null}
      {rows.map(row => {
        const fill = row.tone ? out[row.tone].fill : row.emphasis ? ink.accent : alpha(ink.muted, 0.5);
        return (
          <div key={row.label} style={{ display: "flex", flexDirection: "column", marginTop: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontFamily: CODE, fontSize: `${SIZE.small}px`, fontWeight: row.emphasis ? 700 : 500, color: row.emphasis ? ink.fg : ink.muted, lineHeight: 1, whiteSpace: "nowrap" }}>{row.label}</span>
              <div style={{ display: "flex", alignItems: "baseline" }}>
                <Value color={row.tone ? out[row.tone].ink : ink.fg} size={24}>{row.value}</Value>
                {row.note ? <Label ink={ink} style={{ fontSize: `${SIZE.small}px`, marginLeft: "9px" }}>{row.note}</Label> : null}
              </div>
            </div>
            {row.weight !== undefined
              ? <div style={{ display: "flex", height: "8px", marginTop: "9px", borderRadius: "4px", background: ink.rule }}>
                  <div style={{ display: "flex", width: `${Math.max(1.5, (100 * row.weight) / top)}%`, borderRadius: "4px", background: fill }} />
                </div>
              : null}
          </div>
        );
      })}
    </div>
  );
}

/** Where the thing stands: a picture and a word in a hairline pill. */
function State({ ink, state }: { ink: CardInk; state: CardState }) {
  const tone = state.tone ? OUTCOME[ink.scheme][state.tone].ink : hex(ink.fg, ink.scheme === "dark" ? "#dde4e2" : "#1f292d");
  return (
    <div style={{ display: "flex", alignItems: "center", height: "36px", padding: "0 15px 0 11px", marginRight: "14px", borderRadius: "18px", border: `1.5px solid ${state.tone ? tone : ink.rule}`, background: ink.panel ?? ink.bg }}>
      {state.icon ? <Icon name={state.icon} color={tone} size={20} style={{ marginRight: "7px" }} /> : null}
      <Label ink={ink} style={{ color: state.tone ? tone : ink.fg, fontWeight: 600, fontSize: `${SIZE.small}px` }}>{state.label}</Label>
    </div>
  );
}

/** A card for any page from its data (StatCard): its masthead, the title block, its figure or table, and its foot. */
export function statCardMarkup(card: StatCard): string {
  const { ink } = card;
  const aside = !!(card.figure || card.table);
  const width = column(aside);
  // A sentence (a post's or a pull request's title) may take two lines; a name sits on one, as large as fits.
  const words = card.title.includes(" ") && !/^[\w.$-]+$/.test(card.title);
  const title = words ? { size: wordsLayout(card.title, width, aside ? [64, 50] : [80, 60]), lines: [card.title] } : titleLayout(card.title, width, aside ? 64 : 80);
  const lead = card.state || card.kind || card.trail;
  return renderToString(
    <Ground ink={ink}>
      <Masthead ink={ink} logo={card.logo} product={card.product ?? ""} note={card.note} />
      <Body foot={footHeight(card.stats, card.address)}>
        <div style={{ display: "flex", flexDirection: "column", width: `${width}px` }}>
          {lead
            ? <div style={{ display: "flex", alignItems: "center", height: "36px", marginBottom: "10px" }}>
                {card.state ? <State ink={ink} state={card.state} /> : null}
                {card.kind ? <Label ink={ink} style={{ color: ink.accent, fontWeight: 600, marginRight: "12px", whiteSpace: "nowrap" }}>{card.kind}</Label> : null}
                {card.trail ? <Label ink={ink} style={{ lineClamp: 1 }}>{card.trail}</Label> : null}
              </div>
            : null}
          <div style={{ display: "flex", flexDirection: "column", fontFamily: HEAD, fontSize: `${title.size}px`, fontWeight: 600, lineHeight: 1.08, letterSpacing: "-0.035em", lineClamp: 2 }}>
            {title.lines.map(line => <span key={line} style={{ whiteSpace: words ? "normal" : "nowrap" }}>{line}</span>)}
          </div>
          {card.summary
            ? <div style={{ fontFamily: LABEL, fontSize: `${SIZE.text}px`, lineHeight: 1.36, color: ink.muted, marginTop: "18px", lineClamp: 2 }}>{card.summary}</div>
            : null}
        </div>
        {aside
          ? <div style={{ display: "flex", flexDirection: "column", width: `${ASIDE}px` }}>
              {card.figure ? <Figure ink={ink} figure={card.figure} compact={!!card.table} /> : null}
              {card.figure && card.table ? <div style={{ display: "flex", height: "1.5px", background: ink.rule, margin: "18px 0 8px" }} /> : null}
              {card.table ? <Table ink={ink} table={card.table} max={card.figure ? 2 : 4} /> : null}
            </div>
          : null}
      </Body>
      <Foot stats={card.stats} ink={ink} address={card.address ?? ""} />
    </Ground>,
  );
}
