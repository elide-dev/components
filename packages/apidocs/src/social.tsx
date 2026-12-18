/**
 * Link-preview cards: a 1200 by 630 image per page someone is likely to share (the overview, each guide, package and
 * type), in the theme's colors. render() writes each card as markup at social/<page>.png, and the runner rasterizes it
 * (src/social-takumi.ts). Members share their type page's card: an anchor does not change the URL a preview fetches.
 *
 * Every card is one system: a pale ground lit by the accent (a soft purple glow in the Elide preset), a raised panel
 * with a soft rim, a headline, and the page's numbers along the foot over a language bar (CardStats). The API
 * reference's pages are one layout of it (cardMarkup); releases, reports, benchmarks and posts are others
 * (statCardMarkup), each an instance of the same stats contract. A dark variant draws the same card on near-black.
 */
import { renderToString } from "preact-render-to-string";
import type { TwinMeta } from "./markdown";
import type { Token } from "./model";
import type { Site } from "./site";
import type { Theme } from "./theme";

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
  /** Counts and measures, each a value with a short label ("12" "types"). A tone colors the value: good is vivid
   *  green, warn amber, bad red (for a failure only); the rest stay in the foreground. */
  metrics?: CardMetric[];
  /** Lines added and removed, and files changed: a pull request's, a commit's, a release's. */
  diff?: { added: number; removed: number; files?: number };
  /** The languages, each with its weight (lines, files, types: any one unit), drawn in proportion. */
  languages?: CardLanguage[];
}
export type Outcome = "good" | "warn" | "bad";
export interface CardMetric {
  value: string | number;
  /** Drawn after the value, smaller ("12 types"). */
  label?: string | undefined;
  /** Drawn before the value, smaller ("since 2.1"). */
  prefix?: string | undefined;
  tone?: Outcome | undefined;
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

/** The panel's inset from the image's edge, and the content's padding inside it. */
const INSET = 22;
const PAD = 52;
const PANEL_W = CARD_WIDTH - 2 * INSET;
const PANEL_H = CARD_HEIGHT - 2 * INSET;
const ASIDE = 220;
/** The text column: the panel less its padding, and the aside with its gutter when the card has one. */
const column = (aside: boolean) => PANEL_W - 2 * PAD - (aside ? ASIDE + 48 : 0);

/**
 * How a title is set: the largest size that puts it on one line of the column, up to `max`. A dotted name (a package)
 * that would fall under 52px there breaks after the dot that best halves it, and is sized to show both lines whole;
 * a name with nowhere to break stays on one line, smaller.
 */
function titleLayout(title: string, width: number, max = 84): { size: number; lines: string[] } {
  const fit = (chars: number) => Math.floor(width / (0.56 * Math.max(chars, 1))); // Geist, a little wide of its mean
  const one = fit(title.length);
  const cuts = [...title.matchAll(/[.\s]/g)].map(m => m.index! + 1);
  if (one >= 52 || !cuts.length) return { size: Math.max(32, Math.min(max, one)), lines: [title] };
  const at = cuts.reduce((best, cut) => (Math.max(cut, title.length - cut) < Math.max(best, title.length - best) ? cut : best));
  const lines = [title.slice(0, at).trimEnd(), title.slice(at).trimStart()];
  return { size: Math.max(32, Math.min(Math.min(max, 64), fit(Math.max(...lines.map(l => l.length))))), lines };
}

/** The navigator's exception glyph, a bolt: the card's fonts have no ⚡. */
const bolt = (fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="${fill}" d="M13.5 2 4 13.5h6.5L9 22l11-12.5h-6.8z"/></svg>`;

/** The outcome colors, per scheme: good is vivid green, warn amber, bad red; a removed line is the brand's muted rose,
 *  as removing code is no failure. From @elide-dev/tokens' status scale. */
const OUTCOME = {
  dark: { good: "#42cf7b", warn: "#f4af38", bad: "#fb7475", removed: "#e38aa6" },
  light: { good: "#02873f", warn: "#a85a00", bad: "#c50516", removed: "#b03e68" },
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

/** The palette a card is drawn in: the page's ink, the accent that lights it, and a second, warmer glow. */
export interface CardInk {
  bg: string; fg: string; muted: string; rule: string; accent: string; scheme: "light" | "dark";
  /** The second glow, low in the far corner; the accent's when unset. */
  glow?: string | undefined;
}

/** The Elide brand's light: royal purple, and magenta for the far glow (@elide-dev/tokens' --eld-purple-*). */
export const BRAND_INK = {
  light: { scheme: "light", bg: "#ffffff", fg: "#1c1830", muted: "#625d78", rule: "#e6e1f5", accent: "#7c3aed", glow: "#e7008c" },
  dark: { scheme: "dark", bg: "#0c0a12", fg: "#f1eefb", muted: "#a39cba", rule: "#2a2538", accent: "#a78bfa", glow: "#ff30bc" },
} as const satisfies Record<"light" | "dark", CardInk>;

/** Bits of text set in the card's three type roles. */
function Label({ ink, children, style }: { ink: CardInk; children: preact.ComponentChildren; style?: Record<string, string | number> }) {
  return <span style={{ fontFamily: LABEL, fontSize: "19px", fontWeight: 500, color: ink.muted, lineHeight: 1, ...style }}>{children}</span>;
}
function Value({ color, size = 36, children }: { color: string; size?: number; children: preact.ComponentChildren }) {
  return <span style={{ fontFamily: VALUE, fontSize: `${size}px`, fontWeight: 600, color, letterSpacing: "-0.02em", lineHeight: 1 }}>{children}</span>;
}

/** The card's foot: metrics and diff on the left, the language legend on the right, the bar along the panel's edge. */
function Foot({ stats, ink, address }: { stats: CardStats | undefined; ink: CardInk; address: string }) {
  const out = OUTCOME[ink.scheme];
  const langs = (stats?.languages ?? []).filter(l => l.weight > 0);
  const total = langs.reduce((sum, l) => sum + l.weight, 0);
  const langColor = (l: CardLanguage) => l.color ?? LANGUAGE_COLOR[l.name.toLowerCase()] ?? (ink.scheme === "dark" ? "#73727a" : "#a9a6b6");
  const metrics = stats?.metrics ?? [];
  const diff = stats?.diff;
  // The legend takes the room the numbers leave: the bar below still shows every language.
  const legend = Math.max(1, Math.min(4, 6 - metrics.length - (diff ? 2 : 0)));
  return (
    <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 0, right: 0, bottom: 0 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: `0 ${PAD}px 30px` }}>
        <div style={{ display: "flex", alignItems: "baseline" }}>
          {metrics.map(m => (
            <div key={`${m.prefix ?? ""}${m.value}${m.label ?? ""}`} style={{ display: "flex", alignItems: "baseline", marginRight: "36px" }}>
              {m.prefix ? <Label ink={ink} style={{ marginRight: "9px" }}>{m.prefix}</Label> : null}
              <Value color={m.tone ? out[m.tone] : ink.fg}>{typeof m.value === "number" ? fmt(m.value) : m.value}</Value>
              {m.label ? <Label ink={ink} style={{ marginLeft: "9px" }}>{m.label}</Label> : null}
            </div>
          ))}
          {diff
            ? <div style={{ display: "flex", alignItems: "baseline", marginRight: "36px" }}>
                <Value color={out.good}>{`+${fmt(diff.added)}`}</Value>
                <span style={{ width: "16px" }} />
                <Value color={out.removed}>{`−${fmt(diff.removed)}`}</Value>
                {diff.files !== undefined ? <Label ink={ink} style={{ marginLeft: "10px", whiteSpace: "nowrap" }}>{diff.files === 1 ? "1 file" : `${fmt(diff.files)} files`}</Label> : null}
              </div>
            : null}
          {!metrics.length && !diff ? <Label ink={ink} style={{ fontSize: "21px" }}>{address}</Label> : null}
        </div>
        {total
          ? <div style={{ display: "flex", alignItems: "center" }}>
              {langs.slice(0, legend).map(l => (
                <div key={l.name} style={{ display: "flex", alignItems: "center", marginLeft: "24px" }}>
                  <span style={{ width: "11px", height: "11px", borderRadius: "6px", background: langColor(l), marginRight: "9px" }} />
                  <Label ink={ink} style={{ color: ink.fg, fontWeight: 600, marginRight: "7px" }}>{l.name}</Label>
                  <Label ink={ink}>{`${Math.round((100 * l.weight) / total)}%`}</Label>
                </div>
              ))}
            </div>
          : null}
      </div>
      {/* The bar: the languages in proportion, or the accent's hairline when the page has none. */}
      <div style={{ display: "flex", height: total ? "8px" : "3px", width: "100%", background: total ? ink.rule : `linear-gradient(90deg, ${alpha(ink.accent, 0)}, ${alpha(ink.accent, 0.7)} 50%, ${alpha(ink.accent, 0)})` }}>
        {langs.map(l => <div key={l.name} style={{ display: "flex", flexGrow: l.weight, flexBasis: 0, background: langColor(l), marginLeft: l === langs[0] ? 0 : "3px" }} />)}
      </div>
    </div>
  );
}

/**
 * The ground every card shares: a pale field washed with the accent and lit by two soft glows (the accent's from the
 * top right, the warmer one low at the left), and on it a raised panel with a soft rim, which holds the card. Dark
 * draws the same on near-black.
 */
function Ground({ ink, children }: { ink: CardInk; children: preact.ComponentChildren }) {
  const dark = ink.scheme === "dark";
  const far = ink.glow ?? ink.accent;
  return (
    <div style={{ display: "flex", position: "relative", width: `${CARD_WIDTH}px`, height: `${CARD_HEIGHT}px`, background: ink.bg, color: ink.fg, fontFamily: LABEL, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: alpha(ink.accent, dark ? 0.06 : 0.07) }} />
      <div style={{ position: "absolute", top: "-420px", right: "-320px", width: "1180px", height: "980px", backgroundImage: `radial-gradient(closest-side, ${alpha(ink.accent, dark ? 0.42 : 0.3)}, ${alpha(ink.accent, dark ? 0.12 : 0.1)} 55%, ${alpha(ink.accent, 0)})` }} />
      <div style={{ position: "absolute", bottom: "-460px", left: "-360px", width: "1000px", height: "820px", backgroundImage: `radial-gradient(closest-side, ${alpha(far, dark ? 0.2 : 0.11)}, ${alpha(far, 0)})` }} />
      <div style={{ display: "flex", position: "absolute", top: `${INSET}px`, left: `${INSET}px`, width: `${PANEL_W}px`, height: `${PANEL_H}px`, borderRadius: "30px", overflow: "hidden",
        background: dark ? `linear-gradient(170deg, ${alpha("#ffffff", 0.07)}, ${alpha("#ffffff", 0.025)} 60%)` : `linear-gradient(170deg, ${alpha("#ffffff", 0.9)}, ${alpha("#ffffff", 0.72)} 65%)`,
        border: `1.5px solid ${alpha(ink.accent, dark ? 0.34 : 0.2)}`,
        boxShadow: dark
          ? `0 30px 80px ${alpha("#000000", 0.55)}, 0 0 90px ${alpha(ink.accent, 0.14)}`
          : `0 28px 70px ${alpha(ink.accent, 0.16)}, 0 3px 10px ${alpha(ink.accent, 0.08)}` }}>
        {/* The panel's own light: the accent again, faint, from the corner the field's glow comes from. */}
        <div style={{ position: "absolute", top: "-300px", right: "-260px", width: "900px", height: "700px", backgroundImage: `radial-gradient(closest-side, ${alpha(ink.accent, dark ? 0.16 : 0.09)}, ${alpha(ink.accent, 0)})` }} />
        {children}
      </div>
    </div>
  );
}

/** The emblem: the navigator's glyph on a raised tile, lit from above, with a soft rim. */
function Emblem({ ink, tone, glyph }: { ink: CardInk; tone: string; glyph: { letter?: string | undefined; svg?: string | undefined } }) {
  const dark = ink.scheme === "dark";
  const size = 188;
  return (
    <div style={{ display: "flex", width: `${size}px`, height: `${size}px`, borderRadius: "44px", alignItems: "center", justifyContent: "center",
      backgroundImage: dark ? `linear-gradient(160deg, ${alpha(tone, 0.22)}, ${alpha(tone, 0.06)} 70%)` : `linear-gradient(160deg, #ffffff, ${alpha(tone, 0.08)})`,
      border: `1.5px solid ${alpha(tone, dark ? 0.36 : 0.24)}`,
      boxShadow: dark ? `0 24px 60px ${alpha("#000000", 0.45)}, 0 0 70px ${alpha(tone, 0.2)}` : `0 22px 48px ${alpha(tone, 0.2)}, 0 2px 6px ${alpha(tone, 0.1)}` }}>
      {glyph.svg
        ? <img alt="" src={svgUrl(glyph.svg)} style={{ width: "104px", height: "104px" }} />
        : <div style={{ fontFamily: CODE, fontSize: glyph.letter!.length > 1 ? "84px" : "112px", fontWeight: 700, color: tone, lineHeight: 1 }}>{glyph.letter}</div>}
    </div>
  );
}

/** The panel's top line: the product's mark or name at the left, and where the page lives at the right. */
function Masthead({ ink, logo, product, note }: { ink: CardInk; logo?: string | undefined; logoHeight?: number; product: string; note?: string | undefined }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "40px" }}>
      {logo ? <img alt={product} src={svgUrl(logo)} style={{ height: "34px" }} /> : <span style={{ fontFamily: HEAD, fontSize: "27px", fontWeight: 600, letterSpacing: "-0.02em" }}>{product}</span>}
      {note ? <Label ink={ink} style={{ fontSize: "20px" }}>{note}</Label> : null}
    </div>
  );
}

/** The card's palette for a theme: its scheme's ink (light unless the theme asks for dark). */
export function cardInk(theme: Theme): CardInk {
  const scheme = theme.socialCard && theme.socialCard.scheme === "dark" ? "dark" : "light";
  const c = (name: string) => color(theme, scheme, name);
  return { scheme, bg: scheme === "dark" ? BRAND_INK.dark.bg : "#ffffff", fg: c("fg"), muted: c("muted"), rule: c("rule"), accent: c("accent"), glow: c("syn-keyword") };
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
  const width = column(true);
  const title = titleLayout(meta.title, width);
  const glyphSvg = detail.glyph.svg ?? (detail.glyph.tone === "exception" ? bolt(tone) : undefined);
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
  const hasStats = !!(detail.stats?.metrics?.length || detail.stats?.diff || detail.stats?.languages?.length);
  return renderToString(
    <Ground ink={ink}>
      <div style={{ display: "flex", flexDirection: "column", position: "relative", width: "100%", padding: `40px ${PAD}px 0` }}>
        <Masthead ink={ink} logo={logo} product={product} note={[logo ? product : "", version ? `v${version}` : ""].filter(Boolean).join("  ")} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: `${hasStats ? 350 : 380}px` }}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: `${width}px` }}>
            <div style={{ display: "flex", alignItems: "center" }}>
              <Label ink={ink} style={{ color: tone, fontWeight: 600, fontSize: "21px", marginRight: "12px" }}>{kindLabel(meta.kind)}</Label>
              {detail.trail ? <Label ink={ink} style={{ fontSize: "21px", lineClamp: 1 }}>{detail.trail}</Label> : null}
            </div>
            <div style={{ display: "flex", flexDirection: "column", fontFamily: HEAD, fontSize: `${title.size}px`, fontWeight: 600, lineHeight: 1.06, letterSpacing: "-0.035em", marginTop: "14px" }}>
              {title.lines.map(line => <span key={line} style={{ whiteSpace: "nowrap" }}>{line}</span>)}
            </div>
            {code.length
              ? <div style={{ display: "flex", flexWrap: "wrap", fontFamily: CODE, fontSize: "21px", lineHeight: 1.45, marginTop: "16px", maxHeight: "62px", overflow: "hidden" }}>
                  {code.map(token => <span key={token.at} style={{ color: syntax(token), whiteSpace: "pre", fontWeight: token.kind === "name" ? 700 : 400 }}>{token.text}</span>)}
                </div>
              : null}
            {meta.description
              ? <div style={{ fontFamily: LABEL, fontSize: "23px", lineHeight: 1.42, color: ink.muted, marginTop: code.length ? "10px" : "18px", lineClamp: 2 }}>{meta.description}</div>
              : null}
          </div>
          <Emblem ink={ink} tone={tone} glyph={{ letter: detail.glyph.letter, svg: glyphSvg }} />
        </div>
      </div>
      <Foot stats={detail.stats} ink={ink} address={address} />
    </Ground>,
  );
}

/**
 * A card for any page of the ecosystem, from its data: a release, a benchmark or test report, a coverage run, a blog
 * post, a dashboard page, a preset's own image. Each layout is this contract filled in differently; what a card has
 * no data for, it leaves out.
 */
export interface StatCard {
  ink: CardInk;
  /** The mark at the top left, as SVG markup, or the product's name in its place. */
  logo?: string | undefined;
  product?: string | undefined;
  /** At the top right: where the page lives, a date. */
  note?: string | undefined;
  /** Over the title: what the page is ("Release", "Benchmark"), in the accent, then where it sits. */
  kind?: string | undefined;
  trail?: string | undefined;
  title: string;
  /** Under the title: one or two lines. */
  summary?: string | undefined;
  /** The headline figure, at the right: a pass rate, a score, a speedup, in its outcome's color, with its change
   *  (an arrow for the direction; the tone says whether that is good) and the runs behind it as small bars. */
  figure?: CardFigure | undefined;
  stats?: CardStats | undefined;
  address?: string | undefined;
}
export interface CardFigure {
  value: string;
  label?: string | undefined;
  tone?: Outcome | undefined;
  change?: { value: string; direction: "up" | "down"; tone?: Outcome | undefined } | undefined;
  /** The recent runs, oldest first, each a bar of its height (any unit), toned like the figure unless it has its own. */
  series?: { value: number; tone?: Outcome | undefined }[] | undefined;
}

/** The headline figure with its change and its runs. */
function Figure({ ink, figure }: { ink: CardInk; figure: CardFigure }) {
  const out = OUTCOME[ink.scheme];
  const hue = figure.tone ? out[figure.tone] : ink.accent;
  // Each run keeps its place as its key; the last, the current one, is drawn solid.
  const series = (figure.series ?? []).map((run, place, all) => ({ ...run, id: `run-${place}`, current: place === all.length - 1 }));
  const top = Math.max(...series.map(s => s.value), 0) || 1;
  const low = Math.min(...series.map(s => s.value), top);
  // The bars show the change, not the whole: their floor sits a little under the lowest run.
  const floor = Math.max(0, low - (top - low) * 0.6);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", width: `${ASIDE + 40}px` }}>
      <Value color={hue} size={figure.value.length > 5 ? 84 : 104}>{figure.value}</Value>
      <div style={{ display: "flex", alignItems: "baseline", marginTop: "14px" }}>
        {figure.change
          ? <Value color={figure.change.tone ? out[figure.change.tone] : ink.muted} size={26}>{`${figure.change.direction === "up" ? "↑" : "↓"} ${figure.change.value}`}</Value>
          : null}
        {figure.label ? <Label ink={ink} style={{ fontSize: "21px", marginLeft: figure.change ? "12px" : 0 }}>{figure.label}</Label> : null}
      </div>
      {series.length
        ? <div style={{ display: "flex", alignItems: "flex-end", height: "64px", marginTop: "26px" }}>
            {series.map(s => (
              <div key={s.id} style={{ display: "flex", width: "13px", marginLeft: "5px", borderRadius: "3px",
                height: `${Math.max(4, Math.round((64 * (s.value - floor)) / (top - floor || 1)))}px`,
                background: alpha(s.tone ? out[s.tone] : hue, s.current ? 1 : 0.38) }} />
            ))}
          </div>
        : null}
    </div>
  );
}

/** A card for any page from its data (StatCard): its masthead, the title block, its figure, and its foot. */
export function statCardMarkup(card: StatCard): string {
  const { ink } = card;
  const aside = !!card.figure;
  const width = column(aside);
  const words = card.title.includes(" ") && !/^[\w.$-]+$/.test(card.title);
  // A sentence (a post's title) wraps onto two lines; a name sits on one, as large as fits.
  const title = words ? { size: card.title.length > 44 ? 58 : 68, lines: [card.title] } : titleLayout(card.title, width, 96);
  return renderToString(
    <Ground ink={ink}>
      <div style={{ display: "flex", flexDirection: "column", position: "relative", width: "100%", padding: `40px ${PAD}px 0` }}>
        <Masthead ink={ink} logo={card.logo} product={card.product ?? ""} note={card.note} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: `${card.stats ? 350 : 400}px` }}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: `${width}px` }}>
            {card.kind || card.trail
              ? <div style={{ display: "flex", alignItems: "center", marginBottom: "14px" }}>
                  {card.kind ? <Label ink={ink} style={{ color: ink.accent, fontWeight: 600, fontSize: "21px", marginRight: "12px" }}>{card.kind}</Label> : null}
                  {card.trail ? <Label ink={ink} style={{ fontSize: "21px", lineClamp: 1 }}>{card.trail}</Label> : null}
                </div>
              : null}
            <div style={{ display: "flex", flexDirection: "column", fontFamily: HEAD, fontSize: `${title.size}px`, fontWeight: 600, lineHeight: 1.06, letterSpacing: "-0.035em", lineClamp: 2 }}>
              {title.lines.map(line => <span key={line} style={{ whiteSpace: words ? "normal" : "nowrap" }}>{line}</span>)}
            </div>
            {card.summary
              ? <div style={{ fontFamily: LABEL, fontSize: "24px", lineHeight: 1.42, color: ink.muted, marginTop: "20px", lineClamp: 2 }}>{card.summary}</div>
              : null}
          </div>
          {card.figure ? <Figure ink={ink} figure={card.figure} /> : null}
        </div>
      </div>
      <Foot stats={card.stats} ink={ink} address={card.address ?? ""} />
    </Ground>,
  );
}
