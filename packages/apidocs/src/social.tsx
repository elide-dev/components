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
}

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

// The panel the emblem sits on, and the text column: the card's width less the panel and the padding.
const PANEL = 400;
const COLUMN = CARD_WIDTH - PANEL - 72 - 56;
/**
 * How a title is set: the largest size that puts it on one line of the column, up to 92px. A dotted name (a package)
 * that would fall under 56px there breaks after the dot that best halves it, and is sized to show both lines whole;
 * a name with nowhere to break stays on one line, smaller.
 */
function titleLayout(title: string): { size: number; lines: string[] } {
  const fit = (chars: number) => Math.floor(COLUMN / (0.6 * Math.max(chars, 1))); // JetBrains Mono: 0.6em a character
  const one = fit(title.length);
  const cuts = [...title.matchAll(/[.\s]/g)].map(m => m.index! + 1);
  if (one >= 56 || !cuts.length) return { size: Math.max(32, Math.min(92, one)), lines: [title] };
  const at = cuts.reduce((best, cut) => (Math.max(cut, title.length - cut) < Math.max(best, title.length - best) ? cut : best));
  const lines = [title.slice(0, at).trimEnd(), title.slice(at).trimStart()];
  return { size: Math.max(32, Math.min(72, fit(Math.max(...lines.map(l => l.length))))), lines };
}

/** The navigator's exception glyph, a bolt: the card's font has no ⚡. */
const bolt = (fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="${fill}" d="M13.5 2 4 13.5h6.5L9 22l11-12.5h-6.8z"/></svg>`;

/** The card's markup for one page, with inline styles only: what the rasterizer reads. */
export function cardMarkup(site: Site, theme: Theme, meta: TwinMeta, detail: CardDetail): string {
  const scheme = theme.socialCard && theme.socialCard.scheme === "dark" ? "dark" : "light";
  const c = (name: string) => color(theme, scheme, name);
  // Two colors carry the card: the theme's accent (its light and its edge) and the page's kind (the emblem, the label).
  // A theme that sets its own accent but not this kind's syntax color has a palette the default would clash with (a
  // default blue on a red brand): the kind takes the accent. Exceptions keep their warning color.
  const own = (name: string) => color(theme, scheme, name) !== DEFAULTS[scheme][name];
  const toneToken = TONE_TOKEN[detail.glyph.tone];
  const tone = own("accent") && !own(toneToken) && toneToken !== "deprecated" ? c("accent") : c(toneToken);
  const accent = c("accent");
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
  const ink = (token: Token) =>
    token.kind === "keyword" ? c("syn-keyword") : token.kind === "type" ? c("syn-type") : token.kind === "annotation" ? c("syn-annotation")
      : token.kind === "punct" ? c("muted") : c("fg");
  const layer = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 } as const;
  return renderToString(
    <div style={{ display: "flex", position: "relative", width: `${CARD_WIDTH}px`, height: `${CARD_HEIGHT}px`, background: c("bg"), color: c("fg"), fontFamily: CARD_FONT.family, overflow: "hidden" }}>
      {/* A block of the accent down the right, the card's one bold color, flat (a gradient would cost the PNG several
          times the bytes); the emblem sits on it. */}
      <div style={{ ...layer, left: "auto", width: `${PANEL}px`, background: accent }} />
      {/* The emblem: the navigator's glyph, at the size of the card. */}
      {/* On the page's own ground, so the kind's color reads as it does in the navigator. */}
      <div style={{ display: "flex", position: "absolute", top: "175px", right: `${(PANEL - 280) / 2}px`, width: "280px", height: "280px", borderRadius: "56px", alignItems: "center", justifyContent: "center", background: c("bg") }}>
        {glyphSvg
          ? <img alt="" src={svgUrl(glyphSvg)} style={{ width: "150px", height: "150px" }} />
          : <div style={{ fontSize: detail.glyph.letter!.length > 1 ? "120px" : "170px", fontWeight: 700, color: tone, lineHeight: 1 }}>{detail.glyph.letter}</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", position: "relative", width: "100%", padding: "56px 72px 52px" }}>
        <div style={{ display: "flex", alignItems: "center", height: "44px" }}>
          {logo ? <img alt={product} src={svgUrl(logo)} style={{ height: "40px" }} /> : <div style={{ fontSize: "30px", fontWeight: 700 }}>{product}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center", width: `${COLUMN}px` }}>
          <div style={{ display: "flex", fontSize: "24px", color: c("muted") }}>
            <span style={{ color: tone, fontWeight: 700, marginRight: "14px" }}>{kindLabel(meta.kind)}</span>
            {detail.trail ? <span style={{ lineClamp: 1 }}>{detail.trail}</span> : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: `${title.size}px`, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.02em", marginTop: "14px" }}>
            {title.lines.map(line => <span key={line} style={{ whiteSpace: "nowrap" }}>{line}</span>)}
          </div>
          {code.length
            ? <div style={{ display: "flex", flexWrap: "wrap", fontSize: "24px", lineHeight: 1.45, marginTop: "18px", maxHeight: "70px", overflow: "hidden" }}>
                {code.map((token, i) => <span key={i} style={{ color: ink(token), whiteSpace: "pre", fontWeight: token.kind === "name" ? 700 : 400 }}>{token.text}</span>)}
              </div>
            : null}
          {meta.description
            ? <div style={{ fontSize: "25px", lineHeight: 1.45, color: c("muted"), marginTop: code.length ? "14px" : "22px", lineClamp: 2 }}>{meta.description}</div>
            : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: "22px", lineHeight: 1.5, color: c("muted"), width: `${COLUMN}px` }}>
          {/* Without a logo, the product's name already heads the card. */}
          <span>{logo ? <span style={{ color: c("fg"), fontWeight: 700, marginRight: "12px" }}>{product}</span> : null}{version ? (logo ? version : `Version ${version}`) : ""}</span>
          <span>{address}</span>
        </div>
      </div>
    </div>,
  );
}
