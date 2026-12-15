/**
 * Themes: branding is an input, never part of the components. A theme is JSON
 * (plus optional CSS) that names the product, supplies logo artwork, sets the
 * --apidocs-* token values for light and dark, declares fonts, adds header and
 * footer links, and gives the source-link template and an optional base URL.
 * `extends` picks a preset: "neutral" (the default, unbranded) or "elide".
 */
import type { Token } from "./model";
import { elide } from "./presets/elide";
import type { SymbolMode } from "./symbols";

export interface ThemeLink {
  label: string;
  url: string;
  /**
   * In `links.header`: this entry is the site being rendered. Header links are the sibling documentation sites
   * (a user guide, a developer guide, the API reference), shown as a switcher with the current one marked. When no
   * entry sets it, the renderer marks the entry whose URL is this site's own root: "", "./", "index.html", or the
   * theme's baseUrl.
   */
  current?: boolean;
  /**
   * In `links.header`: where this entry leads, as a menu, such as each module of an API reference. The entry opens
   * the menu instead of following its URL, which stays the link where there is no menu (a page without script).
   */
  children?: ThemeLink[];
}

export interface FontFace {
  family: string;
  /** The font file, a path below the renderer's assets directory (fonts/inter.woff2). */
  asset: string;
  weight?: string;
  style?: string;
  unicodeRange?: string;
  /** Whether pages preload the file. Defaults to true for upright faces, which first paint needs. */
  preload?: boolean;
}

/** An image for link previews (Open Graph and Twitter cards). */
export interface SocialImage {
  /** A PNG or JPEG below the renderer's assets directory (social/elide.png), copied into the site's assets/. */
  asset?: string | undefined;
  /** Or the image's absolute URL, used as given. */
  url?: string | undefined;
  /** In pixels; Open Graph expects 1200 by 630. */
  width: number;
  height: number;
  /** What the image shows, for readers who cannot see it. */
  alt: string;
}

/**
 * A brand: a company's (the maker of many libraries) or a library's own. A library's brand defaults to its
 * company's, so a company theme serves every library it makes, and one library can add its own name and logo.
 */
export interface Brand {
  /** The brand's name: link previews, structured data, and the top bar where there is no logo. */
  name?: string;
  /** Logo artwork as SVG markup, for light and dark surfaces. */
  logo?: { light?: string; dark?: string; alt?: string } | undefined;
  /** A small square mark as SVG markup: the favicon, and the company's sign beside a library's brand. */
  mark?: string;
  /** Where the brand leads: the company's home page. A library's brand leads to the site's home. */
  url?: string | undefined;
}

export interface AnnotationTheme {
  label?: string;
  light?: string;
  dark?: string;
}

export const NULL_MARKED = "org.jspecify.annotations.NullMarked";

/** Find theme entries by annotation name, including Java's dotted name for nested annotations. */
export function annotationName(theme: Theme | undefined, ref: string | undefined): string | undefined {
  if (!ref || (theme?.annotations && Object.hasOwn(theme.annotations, ref))) return ref;
  return ref.replaceAll("$", ".");
}

export function annotationLabel(theme: Theme | undefined, token: Token | undefined): string | undefined {
  if (token?.kind !== "annotation") return undefined;
  const name = annotationName(theme, token.ref);
  const label = name && theme?.annotations?.[name]?.label;
  return (typeof label === "string" ? label.trim().replace(/\s+/g, " ") : "") || token.annotationLabel;
}

export interface Theme {
  /** A preset to start from. */
  extends?: "neutral" | "elide" | undefined;
  /** The theme's own name, for diagnostics. */
  name?: string;
  /**
   * The company that makes the library, such as Elide. Alone, it brands the pages: its logo in the top bar, its mark
   * as the favicon. Beside a library brand, its mark leads the top bar and links to its url.
   */
  company?: Brand | undefined;
  /**
   * The library's own brand, such as TruffleCEL: its name (the product's name) and logo in the top bar after the
   * company's mark, and its mark as the favicon. Without one, the library is branded as its company.
   */
  library?: Brand | undefined;
  /** The product the pages belong to: link previews, structured data and the header. Defaults to the module's name. */
  productName?: string | undefined;
  /**
   * The words beside the logo in the top bar, such as "Docs" or "API Docs" when the logo already names the product.
   * Defaults to productName.
   */
  brand?: string;
  /** Logo artwork as SVG markup, for light and dark surfaces. */
  logo?: { light?: string; dark?: string; alt?: string | undefined } | undefined;
  /** A small square mark used as the favicon, as SVG markup. */
  favicon?: string | undefined;
  /** Token values without the --apidocs- prefix: { light: { accent: "#..." }, dark: { ... } }. */
  tokens?: { light?: Record<string, string>; dark?: Record<string, string> };
  /** Badge labels and colors by fully qualified annotation name. */
  annotations?: Record<string, AnnotationTheme>;
  /** Font files the pages load. Families are set through the font-* tokens. */
  fonts?: FontFace[] | undefined;
  /**
   * Stylesheets that load font families from a font service, such as Google Fonts' css2 URLs
   * (https://fonts.googleapis.com/css2?family=Inter:wght@400..700&display=swap). Pages load them only when served;
   * offline, the families' fallbacks in the font-* tokens apply. Families are set through the font-* tokens.
   */
  fontStylesheets?: string[] | undefined;
  /**
   * `header`: the sibling documentation sites, as a switcher in the top bar (see ThemeLink.current); other links,
   * such as a repository, belong in `footer`. Relative URLs in both are resolved from the site's root.
   */
  links?: { header?: ThemeLink[] | undefined; footer?: ThemeLink[] | undefined };
  /** Text at the foot of every page, such as a copyright line. */
  footer?: string | false | undefined;
  /** Source links: {path}, {line} and {ref} are filled in, such as https://github.com/o/r/blob/{ref}/{path}#L{line}. */
  sourceLink?: string | undefined;
  /** The value of {ref} in sourceLink. */
  sourceRef?: string;
  /**
   * Whether types, members and guides link to their source. false withholds every source link, as for code readers
   * cannot open; the template stays, so a host that knows its reader (an Astro site rendering per request, say) can
   * render with true for those allowed to see the source. Defaults to true.
   */
  sourceLinks?: boolean;
  /**
   * Whether a Java page's member rows write java.util.Optional<X> as X?, Kotlin's nullable type. Off by default:
   * the two differ in Java. A Kotlin page always writes X?.
   */
  optionalAsNullable?: boolean;
  /**
   * The narrowest visibility the build documents. "public" (a doclet run with -public) means every declaration shown is
   * public, so listings and member signatures leave the modifier out; a type's own page keeps it in its header.
   */
  visibility?: "public";
  /**
   * A symbol for each guide, by its slug ("getting-started/installation"), shown in the navigator and on the
   * overview's guide cards in place of the generic guide mark; a section's introduction lends its symbol to the
   * section's row. Short text symbols suit the glyph's tile best; add U+FE0E where a symbol would render as an emoji.
   */
  guideIcons?: Record<string, string>;
  /** The site's absolute URL, with a trailing slash. Enables canonical links and sitemap.xml. */
  baseUrl?: string | undefined;
  /**
   * Where the brand in the top bar leads: a home page above this site, such as the page that lists every guide and
   * module of a version. Resolved like a header link. Defaults to this site's overview.
   */
  homeUrl?: string;
  /**
   * Which symbols pages write beside words: "utf" (plain Unicode symbols, the default), "emoji", or "none".
   * Markdown pages and llms.txt use the set as text; HTML pages draw icons and offer the set where it reads well.
   */
  symbols?: SymbolMode;
  /** Whether a member's full documentation starts folded under its summary row ("collapsed", the default) or open. */
  memberDetails?: "collapsed" | "expanded";
  /**
   * The image link previews show. With one, pages carry og:image and a large Twitter card; without, neither. Both
   * presets have one; null leaves the preset's out.
   */
  socialImage?: SocialImage | null | undefined;
  /** Opt in to experimental read-only tools on supported browsers. */
  webMcp?: boolean;
  /** Public card URLs keyed by page path without .html. */
  socialImages?: Record<string, SocialImage>;
  /**
   * Link-preview cards. With a baseUrl, the overview and each guide, package and type page get their own 1200 by 630
   * image, social/<page>.png, with the page's kind, title and summary in the theme's colors, in place of socialImage.
   * `scheme` picks the theme's light (the default) or dark tokens; false turns cards off.
   */
  socialCard?: false | { scheme?: "light" | "dark" };
  /**
   * When the pages were built or last changed, as a W3C date (2026-11-21) or date-time: sitemap.xml's lastmod.
   * The renderer never reads the clock; without this, the sitemap has no lastmod.
   */
  lastModified?: string | undefined;
  /**
   * The text of llms.txt's "When to use this" section, Markdown, for an agent deciding whether to read on. Defaults
   * to a sentence built from the module's name, version and description.
   */
  whenToUse?: string;
  /** Extra CSS appended to the theme stylesheet. */
  css?: string | undefined;
}

/** The neutral preset's favicon: braces on the default accent, so a browser asking for /favicon.ico finds an icon. */
const NEUTRAL_FAVICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0f6e7a"/><path d="M13 8.5c-2.4 0-3 1-3 3V14c0 1.3-.7 2-2 2 1.3 0 2 .7 2 2v2.5c0 2 .6 3 3 3M19 8.5c2.4 0 3 1 3 3V14c0 1.3.7 2 2 2-1.3 0-2 .7-2 2v2.5c0 2-.6 3-3 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const neutral: Theme = {
  name: "neutral",
  favicon: NEUTRAL_FAVICON,
  // The favicon's mark on the page color, 1200 by 630 (scripts/gen-social.ts).
  socialImage: { asset: "social/neutral.png", width: 1200, height: 630, alt: "A pair of braces on a teal square" },
};

const presets: Record<string, Theme> = { neutral, elide };

/** A theme with its preset applied: the input's values win, token maps and links merge. */
export function resolveTheme(input: Theme | undefined): Theme {
  const theme = input ?? {};
  const base = theme.extends ? presets[theme.extends] : neutral;
  if (!base) throw new Error(`Unknown theme preset "${theme.extends}"; use "neutral" or "elide"`);
  const company = theme.company ?? base.company;
  // A library brand counts once it says something of its own; an empty one is the company's.
  const library = theme.library && (theme.library.name || theme.library.logo || theme.library.mark) ? theme.library : undefined;
  const companyLogo = company?.logo ?? (company?.mark ? { light: company.mark, alt: company.name } : undefined);
  return {
    ...base,
    ...theme,
    company,
    library,
    // The library's name and logo, else the company's (where the theme names no logo of its own).
    productName: theme.productName ?? library?.name ?? base.productName,
    logo: theme.logo ?? (library ? library.logo : base.logo ?? companyLogo),
    favicon: theme.favicon ?? library?.mark ?? company?.mark ?? base.favicon,
    tokens: {
      light: { ...base.tokens?.light, ...theme.tokens?.light },
      dark: { ...base.tokens?.dark, ...theme.tokens?.dark },
    },
    annotations: Object.fromEntries(
      Object.entries({ ...base.annotations, ...theme.annotations }).map(([name, override]) =>
        [name, { ...base.annotations?.[name], ...override }],
      ),
    ),
    fonts: theme.fonts ?? base.fonts,
    links: {
      header: theme.links?.header ?? base.links?.header,
      footer: theme.links?.footer ?? base.links?.footer,
    },
    socialImage: theme.socialImage === null ? undefined : (theme.socialImage ?? base.socialImage),
    css: [base.css, theme.css].filter(Boolean).join("\n") || undefined,
  };
}

/**
 * The theme stylesheet: font faces and token values. Paths are relative to assets/. `root` is the selector the
 * tokens are set on: ":root:root" outranks the stylesheet's own :root defaults wherever the two are loaded.
 */
export function themeCss(theme: Theme, root = ":root"): string {
  const out: string[] = [];
  for (const face of theme.fonts ?? []) {
    out.push(
      `@font-face{font-family:${JSON.stringify(face.family)};font-style:${face.style ?? "normal"};` +
        `font-display:optional;font-weight:${face.weight ?? "100 900"};src:url(${JSON.stringify(face.asset)}) format("woff2");` +
        (face.unicodeRange ? `unicode-range:${face.unicodeRange};` : "") +
        "}",
    );
  }
  // One set of tokens: a token with a light and a different dark value is light-dark(light, dark), which the root's
  // color-scheme resolves (the stylesheet sets it from the system, or from the theme switch). Only colors take
  // light-dark(), and only colors differ between the schemes.
  const light = theme.tokens?.light ?? {};
  const dark = theme.tokens?.dark ?? {};
  const tokens = Object.entries(light).map(([k, l]) => {
    const d = dark[k];
    return `--apidocs-${k}:${d !== undefined && d !== l ? `light-dark(${l},${d})` : l};`;
  }).join("");
  if (tokens) out.push(`${root}{${tokens}}`);
  // A token a theme gives for dark alone keeps the stylesheet's light value, so it is set only where dark applies.
  const darkOnly = Object.entries(dark).filter(([k]) => !(k in light)).map(([k, d]) => `--apidocs-${k}:${d};`).join("");
  if (darkOnly) {
    out.push(`@media (prefers-color-scheme:dark){${root}:not([data-theme=light]){${darkOnly}}}`);
    out.push(`${root}[data-theme=dark]{${darkOnly}}`);
  }
  for (const [name, override] of Object.entries(theme.annotations ?? {})) {
    if (!/^[\p{L}\p{N}\p{M}\p{Pc}\p{Sc}.]+$/u.test(name)) continue;
    const colors = (["light", "dark"] as const).flatMap(scheme => {
      const color = override?.[scheme];
      return typeof color === "string" && color.trim() && !/[;{}<>\\\r\n]/.test(color)
        ? [`--apidocs-annotation-${scheme}:${color};`] : [];
    });
    if (colors.length) out.push(`[data-annotation=${JSON.stringify(name)}]{${colors.join("")}}`);
  }
  if (theme.css) out.push(theme.css);
  return out.join("\n") + "\n";
}

/** A guide's symbol: the theme's for its slug, else the generic guide mark. */
export function guideIcon(theme: Theme, slug: string, fallback: string): string {
  return theme.guideIcons?.[slug] ?? fallback;
}

/** A source link for a file and line, or undefined without a template or when the theme withholds source links. */
export function sourceUrl(theme: Theme, path: string, line: number): string | undefined {
  if (!theme.sourceLink || theme.sourceLinks === false) return undefined;
  return theme.sourceLink
    .replaceAll("{path}", path)
    .replaceAll("{line}", String(line))
    .replaceAll("{ref}", theme.sourceRef ?? "main");
}
