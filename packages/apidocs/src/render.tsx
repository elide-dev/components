/**
 * render(model, theme): the whole site as a map from path to content. A pure
 * function: no file, network, Node, Bun or DOM API, so any JavaScript runtime
 * can run the bundled form. Binary files (fonts, the stylesheet and client
 * script) are references to the renderer's assets directory, which the caller
 * copies: { asset: "apidocs.css" } means <assets>/apidocs.css.
 */
import { BUILD_PAGES, buildPages } from "./build-data";
import { BuildInfoPage, buildMarkdown } from "./build-pages";
import type { Entry } from "./client/search";
import { declarationContracts } from "./contracts";
import { renderToString } from "preact-render-to-string";
import { DeprecatedPage, IndexAllPage, PackagesIndexPage, TypesIndexPage } from "./indexes";
import { Ctx, type Outputs, outputsOf, type PageContext } from "./context";
import { bootScript, kindGlyph, NAV_SCRIPT, NavTree, navScript } from "./components/chrome";
import { CARD_FONT_LIST, type CardFont, type CardDetail, type CardLanguage, type CardMetric, type CardStats, cardMarkup, cardPath, hasCard, type Tone } from "./social";
import { contractRows, deprecatedIndexMarkdown, frontmatter, guideMarkdown, guideTwin, indexAllMarkdown, indexAllParts, indexMarkdown, indexTwin, moduleTwin, NOT_FOUND, notFoundMarkdown, packageMarkdown, packagesIndexMarkdown, packageTwin, type TwinMeta, typeMarkdown, typesIndexMarkdown, typeTwin } from "./markdown";
import type { Model, Type } from "./model";
import { GuidePage } from "./narrative";
import { IndexPage, NotFoundPage, PackagePage, TypePage } from "./pages";
import { buildSite, linkIndex, exampleMember, fragment, tokenText, DEPRECATED_PAGE, INDEX, INDEX_ALL_PAGE, indexPages, isThrowable, overviewGuide, PACKAGES_PAGE, packagePage, type Site, TYPES_PAGE, typePage } from "./site";
import { inlineText, memberOrigins, summaryText, typeKindWord } from "./structure";
import { type SymbolKey, type SymbolMode, typeSymbolKey, withSym } from "./symbols";
import { resolveTheme, type Theme, type ThemeLink, themeCss } from "./theme";
import { ignoreFile, lineOriented } from "./text-search";
import { bundleDestination, markdownDestination, safeUrl } from "./url";

export const SCHEMA = "apidocs/1";

/** A file the caller copies from the renderer's assets directory. */
export interface AssetRef {
  asset: string;
  /** Text the caller writes after the asset's own content. */
  append?: string;
}

/** A link-preview card the caller rasterizes: its markup (src/social.tsx), drawn at 1200 by 630 in `fonts`. */
export interface CardRef {
  card: string;
  /** The card's fonts, each a family and its file below the renderer's assets directory. */
  fonts: CardFont[];
}

export type Output = Record<string, string | AssetRef | CardRef>;

/**
 * What render writes besides the HTML pages and their assets. Every file is written unless its option is false:
 * `markdown` (the Markdown twins), `llms` (llms.txt and llms-full.txt), `model` (api.json). Pages link only to
 * the files the site has. Without Markdown twins, llms.txt lists the HTML pages and llms-full.txt is still whole.
 */
export type RenderOptions = Outputs & {
  /**
   * Self-contained pages: each HTML page carries the whole navigator, its stylesheets and its scripts, so one file
   * opened alone reads like the site. Compact pages leave script-only controls and most navigation
   * in shared files under assets/. The runner inlines assets only for standalone pages.
   */
  standalone?: boolean;
  /** Use Doclet's compact offline layout and split Markdown index. */
  compact?: boolean;
};

/** The renderer's own assets, copied into every site. */
const STATIC_ASSETS = ["apidocs.css", "apidocs.js"];

export function render(modelInput: Model | string, themeInput?: Theme | string, options: RenderOptions = {}): Output {
  const model: Model = typeof modelInput === "string" ? JSON.parse(modelInput) : modelInput;
  if (model.schema !== SCHEMA) throw new Error(`Expected an ${SCHEMA} model, got ${JSON.stringify(model.schema)}`);
  const input = typeof themeInput === "string" ? JSON.parse(themeInput) : themeInput;
  const theme = safeTheme(resolveTheme(input));
  if (!options.compact && !input?.socialCard) theme.socialCard = false;
  const compact = !!options.compact && !options.standalone;
  const site = buildSite(model);
  const out: Output = {};
  const pages: ListedPage[] = [];
  const symbols = theme.symbols ?? "utf";
  // A Markdown twin's canonical URL is its HTML page's, when the site's address is known.
  const canonical = (page: string) => (theme.baseUrl ? `${theme.baseUrl}${page}.html` : undefined);
  const outputs = outputsOf({ outputs: options });
  const contracts = outputs.llms && (options.compact || options.standalone) ? declarationContracts(site) : "";
  const md: Record<string, string> = {};
  const sections = new Map<string, (dest: typeof markdownDestination) => string>();
  const section = (page: string, meta: TwinMeta, body: (dest: typeof markdownDestination) => string, card?: CardDetail) => {
    if (outputs.markdown) md[page] = frontmatter(site, meta, canonical(page)) + body(markdownDestination);
    if (outputs.llms) sections.set(page, body);
    // A page someone may share gets its own link-preview card; the page's head names it (headData).
    const kind = meta.kind === "module" || meta.kind === "package" || meta.kind === "guide" ? meta.kind : "type";
    if (card && hasCard(theme, kind)) out[cardPath(page)] = { card: cardMarkup(site, theme, meta, card), fonts: CARD_FONT_LIST };
  };

  const html = (page: string, language: string, node: preact.VNode) => {
    // Every page carries only its own path through the navigator; assets/nav.js has the whole tree.
    const ctx: PageContext = { site, theme, page, language, nav: options.standalone ? "full" : compact ? "outline" : "split", outlined: compact, outputs, hasContracts: !!contracts };
    out[`${page}.html`] = "<!doctype html>\n" + (compact ? lineOriented : String)(renderToString(<Ctx.Provider value={ctx}>{node}</Ctx.Provider>)) + "\n";
  };

  html(INDEX, site.language, <IndexPage />);
  section(INDEX, moduleTwin(site), dest => indexMarkdown(site, symbols, dest, theme),
    { glyph: theme.favicon ? { svg: theme.favicon, tone: "accent" } : { letter: "{}", tone: "accent" },
      stats: cardStats([["package", site.packages.length], ["type", site.packages.flatMap(p => p.types ?? []).length], ["member", membersIn(site.packages.flatMap(p => p.types ?? []))]],
        site.packages.flatMap(p => p.types ?? [])) });
  pages.push({ page: INDEX, title: `${model.module.name} overview`, summary: overviewSummary(site), symbol: "module" });
  // Guides come right after the overview in llms-full.txt: agents should read them before the reference. The
  // overview guide is the index page, already written.
  const guides: ListedPage[] = [];
  for (const entry of site.guides) {
    if (entry.page === INDEX) continue;
    html(entry.page, site.language, <GuidePage entry={entry} />);
    section(entry.page, guideTwin(entry), dest => guideMarkdown(site, entry, symbols, dest), { glyph: { letter: "¶", tone: "accent" } });
    guides.push({ page: entry.page, title: entry.guide.title, summary: oneLine(inlineText(entry.guide.summary)), symbol: "guide" });
  }
  for (const page of buildPages(model)) {
    const title = BUILD_PAGES[page];
    html(page, site.language, <BuildInfoPage kind={page} />);
    section(page, indexTwin(title, title), dest => buildMarkdown(site, page, dest));
    guides.push({ page, title, summary: "", symbol: "module" });
  }
  for (const pkg of site.packages) {
    const page = packagePage(pkg);
    html(page, site.language, <PackagePage pkg={pkg} />);
    section(page, packageTwin(pkg), dest => packageMarkdown(site, pkg, symbols, dest, theme),
      // The overview's count: top-level types, as the package lists them.
      { trail: site.model.module.name, glyph: { letter: "{}", tone: "keyword" },
        stats: cardStats([["type", (pkg.types ?? []).filter(t => !t.enclosing).length], ["member", membersIn(pkg.types ?? [])]], pkg.types ?? [],
          [pkg.since ? { value: pkg.since, prefix: "since" } : undefined, pkg.deprecated ? { value: "deprecated", tone: "warn" } : undefined]) });
    pages.push({ page, title: `Package ${pkg.name}`, summary: summaryText(pkg.doc), symbol: "package" });
    for (const type of pkg.types ?? []) {
      const tpage = typePage(pkg, type);
      html(tpage, type.language, <TypePage type={type} />);
      const glyph = kindGlyph(type);
      section(tpage, typeTwin(type), dest => typeMarkdown(site, type, symbols, dest, theme),
        { trail: pkg.name || undefined, glyph: { letter: glyph.letter, tone: glyph.tone as Tone }, code: type.signature,
          stats: typeStats(type) });
      pages.push({ page: tpage, title: `${type.name} (${typeKindWord(type)} in ${pkg.name})`, summary: [summaryText(type.doc), contractRows(type).join(" ").slice(0, 600)].filter(Boolean).join(" "), symbol: typeSymbolKey(type.kind, isThrowable(type)) });
    }
  }

  // Javadoc's index pages, each only when it has content.
  const indexes: ListedPage[] = [];
  const indexPage = (page: string, title: string, summary: string, node: preact.VNode, markdown: string) => {
    html(page, site.language, node);
    md[page] = frontmatter(site, indexTwin(title, `${title}: ${summary}.`), canonical(page)) + markdown;
    indexes.push({ page, title, summary, symbol: "module" });
  };
  for (const { page } of indexPages(site)) {
    if (page === PACKAGES_PAGE) indexPage(page, "Packages", "every package with its summary and type counts", <PackagesIndexPage />, packagesIndexMarkdown(site, symbols));
    if (page === TYPES_PAGE) indexPage(page, "All types", "every type, nested ones too, by name", <TypesIndexPage />, typesIndexMarkdown(site, symbols));
    if (page === INDEX_ALL_PAGE) {
      // Outlined, the Markdown index is a directory of one file per first letter, each a few kilobytes.
      const parts = !compact ? undefined : indexAllParts(site, symbols);
      indexPage(page, "Index", "every declaration from A to Z", <IndexAllPage />, parts ? parts.directory : indexAllMarkdown(site, symbols));
      for (const [part, text] of Object.entries(parts?.files ?? {})) {
        md[part] = frontmatter(site, indexTwin(`Index: ${part.split("/").pop()}`, "Declarations by first letter.")) + text;
      }
    }
    if (page === DEPRECATED_PAGE) indexPage(page, "Deprecated", "everything deprecated, for removal first", <DeprecatedPage />, deprecatedIndexMarkdown(site, symbols));
  }

  // What a host serves for a missing URL: the page shell with the way back, and its Markdown form.
  html(NOT_FOUND, site.language, <NotFoundPage />);
  md[NOT_FOUND] = frontmatter(site, { title: "Not found", kind: "notfound" }) + notFoundMarkdown(site, theme.baseUrl ?? "", indexPages(site));

  if (outputs.markdown) for (const [page, text] of Object.entries(md)) out[`${page}.md`] = text;
  if (outputs.llms) {
    if (contracts) out["contracts.ndjson"] = contracts;
    out["llms.txt"] = llms(site, pages, guides, symbols, indexes, theme.whenToUse, outputs, !!contracts, outputs.markdown && compact);
    // Emit links from the module root. Code samples and prose never pass through the URL formatter.
    const htmlTwin = (file: string) => !outputs.markdown && Object.hasOwn(out, file);
    const ext = outputs.markdown ? ".md" : ".html";
    out["llms-full.txt"] = [pages[0]!, ...guides, ...pages.slice(1)].map(({ page }) => {
      const body = sections.get(page)!(href => bundleDestination(page, href, htmlTwin));
      return `<!-- ${page}${ext} -->\n${body}`;
    }).join("\n");
  }
  if (outputs.model) out["api.json"] = JSON.stringify(model);
  if (options.compact) out[".ignore"] = ignoreFile(out, outputs.markdown);
  // Javadoc's element-list: a module line first when the packages belong to a named JPMS module, as -link expects.
  // A guides-only site has no packages for -link to find, so it has no element-list.
  const modulePrefix = model.module.javaModule ? [`module:${model.module.javaModule}`] : [];
  if (site.packages.length > 0 || !site.guides.length) {
    out["element-list"] = [...modulePrefix, ...site.packages.map(p => p.name).filter(Boolean)].join("\n") + "\n";
    out["apidocs-links.json"] = linkIndex(site, "static");
  }
  out["assets/search-index.js"] = searchIndex(site);
  if (!options.standalone && (site.packages.length > 0 || site.guides.length > 0)) {
    const ctx: PageContext = { site, theme, page: INDEX, language: site.language, nav: "split", outputs };
    out[`assets/${NAV_SCRIPT}`] = navScript(renderToString(<Ctx.Provider value={ctx}><NavTree shared /></Ctx.Provider>), compact);
  }
  if (compact) out["assets/boot.js"] = bootScript({ site, theme, page: INDEX, language: site.language, outputs, hasContracts: !!contracts });
  const themeStyles = themeCss({ ...theme, fonts: (theme.fonts ?? []).map(f => ({ ...f, asset: f.asset })) });
  for (const name of STATIC_ASSETS) out[`assets/${name}`] = { asset: name };
  // An outlined site's pages load one stylesheet: the renderer's, with the theme's at its end.
  if (!compact) out["assets/theme.css"] = themeStyles;
  else out["assets/apidocs.css"] = { asset: "apidocs.css", append: themeStyles };
  for (const font of theme.fonts ?? []) out[`assets/${font.asset}`] = { asset: font.asset };
  if (theme.logo?.light) out["assets/logo-light.svg"] = theme.logo.light;
  if (theme.logo?.dark) out["assets/logo-dark.svg"] = theme.logo.dark;
  if (theme.favicon) out["assets/favicon.svg"] = theme.favicon;
  const companyMark = theme.library && (theme.company?.mark ?? theme.company?.logo?.light);
  if (companyMark) out["assets/company-mark.svg"] = companyMark;
  if (theme.socialImage?.asset) out[`assets/${theme.socialImage.asset}`] = { asset: theme.socialImage.asset };
  if (theme.baseUrl) out["sitemap.xml"] = sitemap(theme.baseUrl, [pages[0]!, ...guides, ...pages.slice(1), ...indexes].map(p => `${p.page}.html`), theme.lastModified);
  return out;
}

/**
 * The theme with its URLs checked: header and footer links with an unsafe URL
 * are dropped, and so are a base URL that is not http(s) and a source-link
 * template that would not give a safe URL.
 */
export function safeTheme(theme: Theme): Theme {
  const links = (list: ThemeLink[] | undefined) =>
    list?.flatMap(link => {
      const url = safeUrl(link.url);
      return url ? [{ ...link, url }] : [];
    });
  const base = theme.baseUrl && /^https?:\/\//i.test(safeUrl(theme.baseUrl) ?? "") ? theme.baseUrl : undefined;
  const source = theme.sourceLink && safeUrl(theme.sourceLink.replace(/\{(path|line|ref)\}/g, "x")) ? theme.sourceLink : undefined;
  const brand = (b: Theme["company"]) => (b ? { ...b, url: b.url ? safeUrl(b.url) : undefined } : undefined);
  return {
    ...theme,
    company: brand(theme.company),
    library: brand(theme.library),
    links: { header: links(theme.links?.header), footer: links(theme.links?.footer) },
    baseUrl: base,
    sourceLink: source,
    socialImage: safeSocialImage(theme.socialImage),
    socialImages: Object.fromEntries(Object.entries(theme.socialImages ?? {}).flatMap(([key, value]) => {
      const image = safeSocialImage(value);
      return image?.url ? [[key, image]] : [];
    })),
    lastModified: theme.lastModified && W3C_DATE.test(theme.lastModified) ? theme.lastModified : undefined,
    fontStylesheets: theme.fontStylesheets?.filter(url => /^https:\/\//i.test(safeUrl(url) ?? "")),
  };
}

/** A W3C date or date-time, as sitemap.xml's lastmod takes it: 2026-11-21, or with a time and a zone. */
const W3C_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

/** The social image when it is usable: an absolute http(s) URL, or an asset path with no way out of assets/. */
function safeSocialImage(image: Theme["socialImage"]): Theme["socialImage"] | undefined {
  if (!image || !(image.width > 0) || !(image.height > 0)) return undefined;
  const url = image.url && /^https?:\/\//i.test(safeUrl(image.url) ?? "") ? image.url : undefined;
  const asset = image.asset && /^[a-z0-9][a-z0-9._/-]*\.(png|jpe?g|webp)$/i.test(image.asset) && !image.asset.split("/").includes("..") ? image.asset : undefined;
  return url || asset ? { ...image, url, asset } : undefined;
}

/** llms.txt (llmstxt.org): what the module is, the guides, then every reference page, each with its summary. */
function llms(site: Site, pages: ListedPage[], guides: ListedPage[], symbols: SymbolMode, indexes: ListedPage[] = [], whenToUse?: string,
  outputs: Required<Outputs> = { markdown: true, llms: true, model: true }, hasContracts = false, splitIndex = false): string {
  const example = exampleMember(site);
  // Without Markdown twins, the entries are the HTML pages.
  const ext = outputs.markdown ? ".md" : ".html";
  const m = site.model.module;
  const guidesOnly = site.packages.length === 0 && site.guides.length > 0;
  // Names and summaries are untrusted text: Markdown escapes keep their angle brackets and brackets literal.
  const md = (text: string) => text.replace(/([\\[\]<>])/g, "\\$1");
  const entry = (p: ListedPage) => `- [${withSym(symbols, p.symbol, md(p.title))}](${p.page}${ext})${p.summary ? `: ${md(p.summary)}` : ""}`;
  const lines = [`# ${md(m.name)}${m.version ? ` ${md(m.version)}` : ""}`, ""];
  lines.push(`> ${md(overviewSummary(site)) || `${guidesOnly ? "Documentation" : "API reference"} for ${md(m.name)}.`}`, "");
  lines.push(
    (outputs.markdown ? "Each page below is Markdown; the HTML page of the same name has the same content. " : "Each page below is HTML. ") +
      `llms-full.txt has every page in one file${outputs.markdown ? "" : ", as Markdown"}${outputs.model ? ", and api.json is the apidocs/1 model" : ""}.`,
    "",
  );
  // For an agent deciding whether this is the reference it needs: the theme's words, or one sentence from the module's.
  const what = guidesOnly ? "documentation" : "API reference";
  const summary = overviewSummary(site);
  lines.push("## When to use this", "", whenToUse?.trim() || `Use this ${what} when you write, read or review code that uses ${md(m.name)}${m.version ? ` ${md(m.version)}` : ""}.${summary ? ` ${md(summary)}` : ""}`, "");
  lines.push(
    "## Overview", "",
    `- [${withSym(symbols, "module", md(m.name))}](index${ext}): ${guidesOnly ? "the overview" : "packages and types"}`,
    ...(hasContracts && indexes.some(p => p.page === INDEX_ALL_PAGE)
      ? [splitIndex
        // Outlined, the Markdown index is a directory of one file per first letter.
        ? `- [Alphabetical index](${INDEX_ALL_PAGE}${ext}): one file per first letter${example ? ` (${INDEX_ALL_PAGE}/${example.letter}.md has ${md(example.name)})` : ""}, each line a declaration, its summary and the address to cite. Check the declaring type and overload.`
        : `- [Alphabetical index](${INDEX_ALL_PAGE}${ext}): find ${outputs.markdown ? "`Type.member`" : "a member name"} or search by behavior. Check the declaring type and overload, then follow the matching link.`]
      : []),
    ...(hasContracts ? ["- [Declaration contracts](contracts.ndjson): full structured records for a known `Type.member`, including documented parameters, returns and throws."] : []),
    "- [llms-full.txt](llms-full.txt): every page in one file",
    ...(outputs.model ? ["- [api.json](api.json): the apidocs/1 model"] : []),
    "",
  );
  if (guides.length) {
    lines.push("## Guides", "", ...(guidesOnly ? [] : ["Read these first: they explain the concepts the reference pages assume.", ""]));
    for (const g of guides) lines.push(entry(g));
    lines.push("");
  }
  if (pages.length > 1 || !guides.length) {
    lines.push("## Pages", "");
    for (const p of pages.slice(1)) lines.push(entry(p));
  }
  if (indexes.length) {
    lines.push("", "## Indexes", "");
    for (const p of indexes) lines.push(`- [${p.title}](${p.page}${ext}): ${p.summary}`);
  }
  return lines.join("\n").trimEnd() + "\n";
}

/** The overview's summary: the module documentation's first sentence, else the overview guide's summary. */
function overviewSummary(site: Site): string {
  return summaryText(site.model.module.doc) || oneLine(inlineText(overviewGuide(site)?.guide.summary));
}

/** A page as llms.txt lists it. */
interface ListedPage {
  page: string;
  title: string;
  summary: string;
  symbol: SymbolKey;
}

/**
 * The search index, as a script that assigns a global (browsers block fetch on
 * file://). Entries: [label, kind, path from the root, context, summary, optional overload details].
 */
export function searchIndex(site: Site): string {
  return `window.apidocsSearch=${JSON.stringify(searchRows(site)).replace(/</g, "\\u003c")};\n`;
}

export function searchRows(site: Site): Entry[] {
  const items: Entry[] = buildPages(site.model).map(page => [BUILD_PAGES[page], "section", `${page}.html`, "Build information", ""]);
  for (const entry of site.guides) {
    const file = `${entry.page}.html`;
    items.push([entry.guide.title, "guide", file, entry.group ?? "Guides", oneLine(inlineText(entry.guide.summary))]);
    for (const section of entry.sections) items.push([section.text, "section", `${file}#${section.anchor}`, entry.guide.title, ""]);
  }
  for (const pkg of site.packages) {
    items.push([pkg.name, "package", `${packagePage(pkg)}.html`, "", summaryText(pkg.doc)]);
    for (const type of pkg.types ?? []) {
      const page = typePage(pkg, type);
      items.push([type.name, typeKindWord(type), `${page}.html`, pkg.name, summaryText(type.doc)]);
      for (const member of type.members ?? []) {
        const label = member.kind === "field" || member.kind === "enumConstant" || member.kind === "property"
          ? member.name : `${member.name}(${(member.params ?? []).map(p => p.type.map(t => t.text).join("")).join(", ")})`;
        const { name, version, revision } = site.model.module;
        const details = [
          [name, version, revision, member.id].filter(Boolean).join(" · "),
          tokenText(member.signature), ...memberOrigins(member),
          ...(member.params ?? []).filter(p => p.nullness).map(p => p.name + " · " + p.nullness),
          member.returns?.nullness && "Returns · " + member.returns.nullness,
        ].filter(Boolean).join("\n");
        items.push([label, member.kind, `${page}.html#${fragment(member.anchor)}`, type.name, summaryText(member.doc), details]);
      }
    }
  }
  return items;
}

/** sitemap.xml: each URL (relative to base), with the theme's lastModified as every entry's lastmod when there is one. */
export function sitemap(base: string, paths: string[], lastModified?: string): string {
  const lastmod = lastModified ? `<lastmod>${escapeXml(lastModified)}</lastmod>` : "";
  const urls = paths.map(p => `  <url><loc>${escapeXml(base + p)}</loc>${lastmod}</url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

const plural = (n: number, word: string) => (n === 1 ? word : `${word}s`);

/** The members a list of types declares, nested types' included. */
function membersIn(types: Type[]): number {
  return types.reduce((sum, t) => sum + (t.members?.length ?? 0), 0);
}

/** A card's numbers: nonzero counts, extra metrics, and the languages weighted by their types. */
function cardStats(counts: [string, number][], types: Type[], extra: (CardMetric | undefined)[] = []): CardStats {
  const byLanguage = new Map<string, number>();
  for (const t of types) byLanguage.set(t.language, (byLanguage.get(t.language) ?? 0) + 1);
  const languages: CardLanguage[] = [...byLanguage].sort((a, b) => b[1] - a[1]).map(([name, weight]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), weight }));
  return {
    metrics: [...counts.filter(([, n]) => n > 0).map(([word, n]) => ({ value: n, label: plural(n, word) })), ...extra.filter(m => m !== undefined)],
    languages,
  };
}

/** A type's card numbers: its members by kind, since and deprecation; its language as the whole bar. */
function typeStats(type: Type): CardStats {
  const kinds = new Map<string, number>();
  const word: Record<string, string> = { constructor: "constructor", method: "method", function: "function", field: "field", property: "property", enumConstant: "constant", annotationElement: "element" };
  for (const m of type.members ?? []) kinds.set(word[m.kind] ?? m.kind, (kinds.get(word[m.kind] ?? m.kind) ?? 0) + 1);
  const counts = [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => ({ value: n, label: w === "property" && n !== 1 ? "properties" : plural(n, w) }));
  return {
    metrics: [...counts, ...(type.deprecated ? [{ value: "deprecated", tone: "warn" as const }] : type.since ? [{ value: type.since, prefix: "since" }] : [])],
    languages: [{ name: type.language.charAt(0).toUpperCase() + type.language.slice(1), weight: 1 }],
  };
}
