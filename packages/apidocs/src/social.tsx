/**
 * Link-preview cards: a 1200 by 630 image per page someone is likely to share (the overview, each guide, package and
 * type), in the theme's colors. render() writes each card as markup at social/<page>.png, and the runner rasterizes it
 * (src/social-takumi.ts). Members share their type page's card: an anchor does not change the URL a preview fetches.
 *
 * A card is the page as the reference draws it: the kind glyph of the navigator, scaled up into the card's emblem and
 * lit in the kind's own color, then the name, the declaration in the theme's syntax colors, and the summary.
 */
import { renderToString } from "preact-render-to-string";
import type { TwinMeta } from "./markdown";
import type { Token } from "./model";
import type { Site } from "./site";
import type { Theme } from "./theme";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
/** The font cards are set in: the renderer carries it (assets/fonts), so every theme can draw one. */
export const CARD_FONT = { family: "JetBrains Mono", asset: "fonts/jetbrains-mono-latin-wght-normal.woff2" };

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
  /** Counts and measures, each a value with a short label ("12" "types"). A tone colors the value: good is vivid
   *  green, warn amber, bad red (for a failure only); the rest stay in the foreground. */
  metrics?: CardMetric[];
  /** Lines added and removed, and files changed: a pull request's, a commit's, a release's. */
  diff?: { added: number; removed: number; files?: number };
  /** The languages, each with its weight (lines, files, types: any one unit), drawn in proportion. */
  languages?: CardLanguage[];
}
export interface CardMetric {
  value: string | number;
  /** Drawn after the value, smaller ("12 types"). */
  label?: string | undefined;
  /** Drawn before the value, smaller ("since 2.1"). */
  prefix?: string | undefined;
  tone?: "good" | "warn" | "bad" | undefined;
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

const PAD = 64;
const EMBLEM = 208;
// The text column: the card's width less the padding and the emblem with its gutter.
const COLUMN = CARD_WIDTH - 2 * PAD - EMBLEM - 56;
/**
 * How a title is set: the largest size that puts it on one line of the column, up to 84px. A dotted name (a package)
 * that would fall under 52px there breaks after the dot that best halves it, and is sized to show both lines whole;
 * a name with nowhere to break stays on one line, smaller.
 */
function titleLayout(title: string): { size: number; lines: string[] } {
  const fit = (chars: number) => Math.floor(COLUMN / (0.6 * Math.max(chars, 1))); // JetBrains Mono: 0.6em a character
  const one = fit(title.length);
  const cuts = [...title.matchAll(/[.\s]/g)].map(m => m.index! + 1);
  if (one >= 52 || !cuts.length) return { size: Math.max(32, Math.min(84, one)), lines: [title] };
  const at = cuts.reduce((best, cut) => (Math.max(cut, title.length - cut) < Math.max(best, title.length - best) ? cut : best));
  const lines = [title.slice(0, at).trimEnd(), title.slice(at).trimStart()];
  return { size: Math.max(32, Math.min(64, fit(Math.max(...lines.map(l => l.length))))), lines };
}

/** The navigator's exception glyph, a bolt: the card's font has no ⚡. */
const bolt = (fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="${fill}" d="M13.5 2 4 13.5h6.5L9 22l11-12.5h-6.8z"/></svg>`;

/** The outcome colors, per scheme: good is vivid green, warn amber, bad red; a removed line is the brand's muted rose,
 *  as removing code is no failure. From @elide-dev/tokens' status scale. */
const OUTCOME = {
  dark: { good: "#42cf7b", warn: "#f4af38", bad: "#fb7475", removed: "#e38aa6" },
  light: { good: "#02773e", warn: "#9e5201", bad: "#c50516", removed: "#b03e68" },
} as const;

/** A color with an alpha, for the glow and the rims: hex and the functional forms a theme may set. */
function alpha(color: string, a: number): string {
  if (color.startsWith("#")) {
    const hex = color.length <= 5 ? [...color.slice(1, 4)].map(ch => ch + ch).join("") : color.slice(1, 7);
    return `#${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;
  }
  return color.replace(/\)$/, ` / ${a})`).replace(/^(rgb|hsl)a\(/, "$1(").replace(/,\s*[\d.]+\s*\/ /, " / ");
}

const fmt = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k` : n.toLocaleString("en-US"));

/** The palette a card is drawn in. */
export interface CardInk { bg: string; fg: string; muted: string; rule: string; accent: string; scheme: "light" | "dark" }

/** The card's foot: metrics and diff on the left, the language legend on the right, the bar along the bottom edge. */
function Foot({ stats, ink, address }: { stats: CardStats | undefined; ink: CardInk; address: string }) {
  const out = OUTCOME[ink.scheme];
  const langs = (stats?.languages ?? []).filter(l => l.weight > 0);
  const total = langs.reduce((sum, l) => sum + l.weight, 0);
  const langColor = (l: CardLanguage) => l.color ?? LANGUAGE_COLOR[l.name.toLowerCase()] ?? (ink.scheme === "dark" ? "#73727a" : "#9a99a0");
  const metrics = stats?.metrics ?? [];
  const diff = stats?.diff;
  const value = (text: string, color: string) => <span style={{ fontSize: "34px", fontWeight: 700, color, letterSpacing: "-0.02em", lineHeight: 1 }}>{text}</span>;
  const label = (text: string | undefined, before = false) =>
    text ? <span style={{ fontSize: "19px", color: ink.muted, [before ? "marginRight" : "marginLeft"]: "10px", lineHeight: 1 }}>{text}</span> : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 0, right: 0, bottom: 0 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: `0 ${PAD}px 34px` }}>
        <div style={{ display: "flex", alignItems: "baseline" }}>
          {metrics.map((m, i) => (
            <div key={i} style={{ display: "flex", alignItems: "baseline", marginRight: "40px" }}>
              {label(m.prefix, true)}{value(typeof m.value === "number" ? fmt(m.value) : m.value, m.tone ? out[m.tone] : ink.fg)}{label(m.label)}
            </div>
          ))}
          {diff
            ? <div style={{ display: "flex", alignItems: "baseline", marginRight: "40px" }}>
                {value(`+${fmt(diff.added)}`, out.good)}
                <span style={{ width: "18px" }} />
                {value(`−${fmt(diff.removed)}`, out.removed)}
                {diff.files !== undefined ? label(diff.files === 1 ? "1 file" : `${fmt(diff.files)} files`) : null}
              </div>
            : null}
          {!metrics.length && !diff ? <span style={{ fontSize: "21px", color: ink.muted }}>{address}</span> : null}
        </div>
        {total
          ? <div style={{ display: "flex", alignItems: "center" }}>
              {langs.slice(0, 4).map(l => (
                <div key={l.name} style={{ display: "flex", alignItems: "center", marginLeft: "26px", fontSize: "19px", color: ink.muted }}>
                  <span style={{ width: "12px", height: "12px", borderRadius: "6px", background: langColor(l), marginRight: "10px" }} />
                  <span style={{ color: ink.fg, fontWeight: 700, marginRight: "8px" }}>{l.name}</span>
                  <span>{`${Math.round((100 * l.weight) / total)}%`}</span>
                </div>
              ))}
            </div>
          : null}
      </div>
      {/* The bar: the languages in proportion, or the accent's hairline when the page has none. */}
      <div style={{ display: "flex", height: total ? "8px" : "4px", width: "100%", background: total ? ink.rule : `linear-gradient(90deg, ${alpha(ink.accent, 0)}, ${ink.accent} 50%, ${alpha(ink.accent, 0)})` }}>
        {langs.map((l, i) => <div key={l.name} style={{ display: "flex", flexGrow: l.weight, flexBasis: 0, background: langColor(l), marginLeft: i ? "3px" : 0 }} />)}
      </div>
    </div>
  );
}

/** The ground every card shares: the page color, lit from the top right by the accent, and darkening toward the foot. */
function Ground({ ink, children }: { ink: CardInk; children: preact.ComponentChildren }) {
  const glow = ink.scheme === "dark" ? 0.26 : 0.14;
  return (
    <div style={{ display: "flex", position: "relative", width: `${CARD_WIDTH}px`, height: `${CARD_HEIGHT}px`, background: ink.bg, color: ink.fg, fontFamily: CARD_FONT.family, overflow: "hidden" }}>
      <div style={{ position: "absolute", top: "-360px", right: "-300px", width: "1100px", height: "900px", backgroundImage: `radial-gradient(closest-side, ${alpha(ink.accent, glow)}, ${alpha(ink.accent, glow / 3)} 55%, ${alpha(ink.accent, 0)})` }} />
      {children}
    </div>
  );
}

/** The emblem: the navigator's glyph on a raised tile, lit from above, with a soft rim. */
function Emblem({ ink, tone, glyph }: { ink: CardInk; tone: string; glyph: { letter?: string | undefined; svg?: string | undefined } }) {
  const dark = ink.scheme === "dark";
  // A mark is a tile of its own: it stands on the light alone.
  if (glyph.svg) return <img alt="" src={svgUrl(glyph.svg)} style={{ position: "absolute", top: "150px", right: `${PAD}px`, width: `${EMBLEM}px`, height: `${EMBLEM}px` }} />;
  return (
    <div style={{ display: "flex", position: "absolute", top: "150px", right: `${PAD}px`, width: `${EMBLEM}px`, height: `${EMBLEM}px`, borderRadius: "48px", alignItems: "center", justifyContent: "center",
      backgroundImage: `linear-gradient(160deg, ${alpha(tone, dark ? 0.2 : 0.12)}, ${alpha(tone, dark ? 0.05 : 0.03)} 70%)`,
      border: `1.5px solid ${alpha(tone, dark ? 0.32 : 0.24)}`,
      boxShadow: dark ? `0 24px 60px ${alpha("#000000", 0.45)}, 0 0 80px ${alpha(tone, 0.16)}` : `0 20px 50px ${alpha(tone, 0.16)}` }}>
      {glyph.svg
        ? <img alt="" src={svgUrl(glyph.svg)} style={{ width: "112px", height: "112px" }} />
        : <div style={{ fontSize: glyph.letter!.length > 1 ? "96px" : "128px", fontWeight: 700, color: tone, lineHeight: 1 }}>{glyph.letter}</div>}
    </div>
  );
}

/** The card's palette for a theme. */
export function cardInk(theme: Theme): CardInk {
  const scheme = theme.socialCard && theme.socialCard.scheme === "dark" ? "dark" : "light";
  const c = (name: string) => color(theme, scheme, name);
  return { scheme, bg: c("bg"), fg: c("fg"), muted: c("muted"), rule: c("rule"), accent: c("accent") };
}

/** The card's markup for one page, with inline styles only: what the rasterizer reads. */
export function cardMarkup(site: Site, theme: Theme, meta: TwinMeta, detail: CardDetail): string {
  const ink = cardInk(theme);
  const { scheme } = ink;
  const c = (name: string) => color(theme, scheme, name);
  // Two colors carry the card: the theme's accent (its light) and the page's kind (the emblem, the label). A theme
  // that sets its own accent but not this kind's syntax color has a palette the default would clash with (a default
  // blue on a red brand): the kind takes the accent. Exceptions keep their warning color.
  const own = (name: string) => color(theme, scheme, name) !== DEFAULTS[scheme][name];
  const toneToken = TONE_TOKEN[detail.glyph.tone];
  const tone = own("accent") && !own(toneToken) && toneToken !== "deprecated" ? c("accent") : c(toneToken);
  const logo = scheme === "dark" ? (theme.logo?.dark ?? theme.logo?.light) : theme.logo?.light;
  const product = theme.productName ?? site.model.module.name;
  const version = site.model.module.version;
  const address = theme.baseUrl ? theme.baseUrl.replace(/^https?:\/\//, "").replace(/\/$/, "") : "";
  const title = titleLayout(meta.title);
  const glyphSvg = detail.glyph.svg ?? (detail.glyph.tone === "exception" ? bolt(tone) : undefined);
  // The declaration as one line of tokens: its own line breaks and indentation folded to single spaces.
  const code: Token[] = [];
  for (const token of detail.code ?? []) {
    let text = token.text.replace(/\s+/g, " ");
    if (/[<(]$/.test(code.at(-1)?.text ?? "") || !code.length) text = text.trimStart();
    if (/^[<(]/.test(text)) text = text.trimEnd();
    if (/^ ?[>),]/.test(text) && code.length) code.at(-1)!.text = code.at(-1)!.text.trimEnd();
    if (text) code.push({ ...token, text });
  }
  const ink2 = (token: Token) =>
    token.kind === "keyword" ? c("syn-keyword") : token.kind === "type" ? c("syn-type") : token.kind === "annotation" ? c("syn-annotation")
      : token.kind === "punct" ? c("muted") : c("fg");
  const hasStats = !!(detail.stats?.metrics?.length || detail.stats?.diff || detail.stats?.languages?.length);
  return renderToString(
    <Ground ink={ink}>
      <Emblem ink={ink} tone={tone} glyph={{ letter: detail.glyph.letter, svg: glyphSvg }} />
      <div style={{ display: "flex", flexDirection: "column", position: "relative", width: "100%", padding: `52px ${PAD}px 0` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "40px" }}>
          {logo ? <img alt={product} src={svgUrl(logo)} style={{ height: "36px" }} /> : <div style={{ fontSize: "28px", fontWeight: 700 }}>{product}</div>}
          <span style={{ fontSize: "20px", color: ink.muted }}>{[logo ? product : "", version ? `v${version}` : ""].filter(Boolean).join("  ")}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: `${COLUMN}px`, height: `${hasStats ? 360 : 380}px` }}>
          <div style={{ display: "flex", fontSize: "22px", color: ink.muted }}>
            <span style={{ color: tone, fontWeight: 700, marginRight: "14px" }}>{kindLabel(meta.kind)}</span>
            {detail.trail ? <span style={{ lineClamp: 1 }}>{detail.trail}</span> : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: `${title.size}px`, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.03em", marginTop: "12px" }}>
            {title.lines.map(line => <span key={line} style={{ whiteSpace: "nowrap" }}>{line}</span>)}
          </div>
          {code.length
            ? <div style={{ display: "flex", flexWrap: "wrap", fontSize: "22px", lineHeight: 1.45, marginTop: "16px", maxHeight: "64px", overflow: "hidden" }}>
                {code.map((token, i) => <span key={i} style={{ color: ink2(token), whiteSpace: "pre", fontWeight: token.kind === "name" ? 700 : 400 }}>{token.text}</span>)}
              </div>
            : null}
          {meta.description
            ? <div style={{ fontSize: "23px", lineHeight: 1.45, color: ink.muted, marginTop: code.length ? "12px" : "20px", lineClamp: 2 }}>{meta.description}</div>
            : null}
        </div>
      </div>
      <Foot stats={detail.stats} ink={ink} address={address} />
    </Ground>,
  );
}

/** A card with no page behind it: a preset's own image, its lockup with a headline and a line under it. */
export interface BrandCard {
  ink: CardInk;
  /** The lockup or mark, as SVG markup, and its drawn height. */
  logo: string;
  logoHeight: number;
  title: string;
  subtitle?: string;
  stats?: CardStats;
  address?: string;
}

export function brandCardMarkup(card: BrandCard): string {
  const { ink } = card;
  return renderToString(
    <Ground ink={ink}>
      <div style={{ display: "flex", flexDirection: "column", position: "relative", width: "100%", padding: `${PAD + 8}px ${PAD + 8}px 0` }}>
        <img alt="" src={svgUrl(card.logo)} style={{ height: `${card.logoHeight}px`, alignSelf: "flex-start" }} />
        <div style={{ display: "flex", flexDirection: "column", marginTop: "92px" }}>
          <span style={{ fontSize: "80px", fontWeight: 700, letterSpacing: "-0.035em", lineHeight: 1.05 }}>{card.title}</span>
          {card.subtitle ? <span style={{ fontSize: "28px", color: ink.muted, marginTop: "22px", lineHeight: 1.4, width: "1000px" }}>{card.subtitle}</span> : null}
        </div>
      </div>
      <Foot stats={card.stats} ink={ink} address={card.address ?? ""} />
    </Ground>,
  );
}
