/**
 * The page shell: head, header, navigation, breadcrumbs, table of contents and footer.
 *
 * Two renderers compose these parts. The static renderer (src/render.tsx) renders Shell into a whole document
 * that works from file:// and inside a jar. The Astro integration (src/astro/) renders the same Shell in its
 * "astro" variant: the same markup, minus what only a static site needs (its stylesheet links, the deferred
 * client bundle, speculation rules), plus the attributes the client router persists elements by and named holes
 * where Astro puts its own content (a slot in the top bar, the search island, a notice above the page).
 */
import { searchInputProps } from "../client/search";
import { css } from "../styles/classes";
import { buildPages, BUILD_PAGES } from "../build-data";
import { createContext, Fragment, h, type ComponentChildren } from "preact";
import { renderToString } from "preact-render-to-string";
import { useContext } from "preact/hooks";
import { Ctx, outputsOf, type PageContext, usePage } from "../context";
import type { Package, Type } from "../model";
import { SPECULATION } from "../speculation";
import { CARD_HEIGHT, CARD_WIDTH, cardPath, hasCard } from "../social";
import { type GuideGroup, exampleMember, INDEX, INDEX_ALL_PAGE, PACKAGES_PAGE, TYPES_PAGE, guideNav, indexPages, isAbsolute, isThrowable, packagePage, relative, rootOf, type Site, typePage } from "../site";
import { guideIcon, type Theme } from "../theme";
import { kotlinKind } from "../structure";
import { SYMBOLS, sym } from "../symbols";

export interface Crumb {
  label: string;
  page?: string;
  /** A name from the API (a module, package or type), set in the code face like every other symbol. */
  symbol?: boolean;
}

export interface TocItem {
  id: string;
  label: string;
  depth: number;
  code?: boolean;
}

/**
 * Which document Shell renders. "static" (the default) is the static renderer's page. "astro" is the Astro
 * integration's: `persist` names the elements the client router keeps across navigations within one site.
 */
export type ShellVariant = { kind: "static" } | { kind: "astro"; persist: string };

export const ShellVariantContext = createContext<ShellVariant>({ kind: "static" });

function useVariant(): ShellVariant {
  return useContext(ShellVariantContext);
}

/** A named place in the astro variant's markup where the Astro component puts its own content. */
export const HOLES = ["topbar", "search", "notice"] as const;
export type Hole = (typeof HOLES)[number];

function HoleMark({ name }: { name: Hole }) {
  const Tag = "apidocs-hole" as "span";
  return <Tag {...({ name } as object)} />;
}

/** The attribute Astro's client router keeps an element by (what `transition:persist="id"` compiles to). */
function persistAttr(variant: ShellVariant, id: string): Record<string, string> {
  return variant.kind === "astro" ? { "data-astro-transition-persist": `${id}:${variant.persist}` } : {};
}

/**
 * Runs before first paint: applies a stored theme choice, and marks the page as scripted so the controls that
 * need the script take their space at once instead of appearing (and moving the page) when the bundle loads.
 */
export const THEME_BOOT =
  'var d=document.documentElement;d.setAttribute("data-js","");' +
  // A page opened from disk cannot read its neighbors, so the controls that need to are left out there.
  'if(location.protocol==="file:")d.setAttribute("data-file","");' +
  // Color emoji are used only where the platform draws them well; elsewhere the drawn icons stay.
  'try{if(!/Win/.test((navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||""))d.setAttribute("data-emoji","")}catch(e){}' +
  // Coming from another page of this site: finish the load bar that page started.
  'try{if(sessionStorage.getItem("apidocs-load")){sessionStorage.removeItem("apidocs-load");d.setAttribute("data-arriving","")}}catch(e){}' +
  'try{var t=localStorage.getItem("apidocs-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}';

/** The width that keeps an SVG's aspect ratio at a height, from its viewBox, so the image reserves its box before it loads. */
function logoWidth(svg: string, height: number): number | undefined {
  const box = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(svg);
  if (!box) return undefined;
  const w = Number(box[1]);
  const h = Number(box[2]);
  return w > 0 && h > 0 ? Math.round((height * w) / h) : undefined;
}

/**
 * Where the navigator scrolls to show the current row: about a third of the way down, at a position where no row
 * lies partly under the sticky filter field, which covers the navigator's top once it is scrolled (a row half under
 * the field is a link with part of it covered). It picks the scroll position nearest the third whose field sits over
 * a gap between rows (a heading, the space between sections), with the current row still in view; at the top
 * nothing is under the field. Defined once, as a global the page's scripts call (apidocsNavTop), and used at once to
 * restore the navigator's position before it is painted.
 */
const NAV_TOP =
  'window.apidocsNavTop=function(n,c){var m=n.scrollHeight-n.clientHeight,w=Math.max(0,Math.min(c.offsetTop-n.clientHeight/3,m)),i=n.querySelector(".nav-filter input"),' +
  'a=i?i.offsetTop:0,z=i?a+i.offsetHeight:0,best=0,end=0;' +
  'Array.prototype.forEach.call(n.querySelectorAll(".nav-row"),function(r){if(!r.offsetHeight)return;var t=r.offsetTop,s=t-z;' +
  'if(t-end>=z-a&&s>=0&&s<=m&&end<=s+a&&c.offsetTop>=s+z&&c.offsetTop+c.offsetHeight<=s+n.clientHeight&&Math.abs(s-w)<Math.abs(best-w))best=s;end=Math.max(end,t+r.offsetHeight)});' +
  'return best};';

/** Restores the navigator's scroll position. With a split navigator, apidocsNavTop comes from assets/nav.js. */
const NAV_RESTORE =
  '(function(){var n=document.getElementById("apidocs-nav");if(!n)return;try{var k="apidocs-nav:"+new URL(document.documentElement.getAttribute("data-root")||"./",location.href).pathname;var s=sessionStorage.getItem(k);if(s)n.scrollTop=+s}catch(e){}var c=n.querySelector(\'[aria-current="page"]\');if(c&&window.apidocsNavTop&&(c.offsetTop<n.scrollTop||c.offsetTop>n.scrollTop+n.clientHeight-40))n.scrollTop=apidocsNavTop(n,c)})()';

const NAV_BOOT = NAV_TOP + NAV_RESTORE;

/**
 * Preloads the upright font files, so they are ready at first paint. Done from the head script, not with link
 * elements in the markup, because a font preload is a cross-origin request and a page opened from file:// has
 * no origin to make one with: there the links would fail and log errors, and the faces load from CSS as usual.
 */
function fontPreload(fonts: Theme["fonts"], root: string): string {
  const urls = (fonts ?? [])
    .filter(face => face.preload ?? (face.style ?? "normal") === "normal")
    .map(face => `${root}assets/${face.asset}`);
  if (urls.length === 0) return "";
  const list = JSON.stringify(urls).replace(/</g, "\\u003c");
  return `;if(location.protocol!=="file:")${list}.forEach(function(h){var l=document.createElement("link");l.rel="preload";l.as="font";l.type="font/woff2";l.crossOrigin="anonymous";l.href=h;document.head.appendChild(l)})`;
}

/**
 * assets/boot.js, which an outlined page loads in its head in place of the inline script: the same work, with the
 * font files found from the page's data-root, since one file serves pages at every depth.
 */
/**
 * The theme's font service stylesheets (Theme.fontStylesheets), loaded from the head script when the page is served:
 * from file:// a page makes no requests elsewhere, and the families' fallbacks apply.
 */
function fontSheets(urls: string[] | undefined): string {
  if (!urls?.length) return "";
  const list = JSON.stringify(urls).replace(/</g, "\\u003c");
  return `;if(location.protocol!=="file:")${list}.forEach(function(h){var l=document.createElement("link");l.rel="stylesheet";l.href=h;document.head.appendChild(l)})`;
}

export function bootScript(ctx: PageContext): string {
  const { theme, site } = ctx;
  const fonts = theme.fonts;
  // The script-only controls' markup, rendered once for the whole site from the components the pages would render,
  // as from the overview: links from the site's root, which each page's data-root prefixes.
  const at = (node: preact.VNode, over: Partial<PageContext> = {}) =>
    renderToString(<Ctx.Provider value={{ ...ctx, page: INDEX, outlined: true, ...over }}>{node}</Ctx.Provider>);
  // The formats menu always offers the keyboard shortcuts: an outlined page's footer does not.
  const menu = { theme: { ...theme, footer: false as const } };
  const templates = {
    search: at(<SearchField apiLabel={site.packages.length > 0} />),
    theme: at(<ThemeSwitch />),
    toggle: at(<NavToggle />),
    filter: at(<NavFilter />),
    // The page's name is #\u0001 (a fragment, so the root is not put in front of it); with an address, the links that
    // open the page in an assistant name its Markdown (\u0002, %02 once encoded) and title (\u0003, %03).
    formats: at(<PageActions name={"#\u0001"} root="" canonical={undefined} title="" />, menu),
    ask: theme.baseUrl ? at(<PageActions name={"#\u0001"} root="" canonical={"\u0002"} title={"\u0003"} />, menu) : "",
  };
  return 'var d=document.documentElement;' + THEME_BOOT.slice(THEME_BOOT.indexOf(";") + 1) +
    (fonts?.length ? ';(function(){var r=d.getAttribute("data-root")||"";if(r==="./")r="";' + fontPreload(fonts, "\u0000").replace(/"\\u0000/g, 'r+"') + "})()" : "") +
    fontSheets(theme.fontStylesheets) +
    ";(function(){var T=" + JSON.stringify(templates).replace(/</g, "\\u003c") + ',r=d.getAttribute("data-root")||"";if(r==="./")r="";' +
    'var rel=function(h){return h.replace(/ (href|src)="(?![a-z][a-z0-9+.-]*:|[\\/#])/gi,function(m){return m+r})};' +
    // Each control is a light-DOM element that becomes its markup as it is parsed, before first paint.
    'var def=function(n,f,g){customElements.define(n,class extends HTMLElement{connectedCallback(){if(!this.firstChild){var h=rel(f(this));this.innerHTML=g?g(this,h):h;if(this.ready)this.ready()}}})};' +
    'def("api-search",function(){return T.search});def("api-theme",function(){return T.theme});def("api-filter",function(){return T.filter});' +
    'def("api-toggle",function(e){e.ready=function(){' + NAV_STATE_BOOT +
    'var b=document.createElement("div");b.className="' + css.loadbar + '";b.setAttribute("aria-hidden","true");document.body.prepend(b)};return T.toggle});' +
    // The page's own name goes in after the root, as its Markdown is beside it.
    'var canon=document.querySelector("link[rel=canonical]");def("api-formats",function(){return canon&&T.ask||T.formats},function(e,h){h=h.replace(/#\\u0001/g,e.getAttribute("md"));' +
    'if(canon)h=h.replace(/%02/g,encodeURIComponent(canon.href.replace(/\\.html$/,".md"))).replace(/%03/g,encodeURIComponent(document.title));return h})' +
    "})()\n";
}

/** The navigator's toggle: a checkbox that shows or hides it without script, and its button. `state` restores a reader's choice inline. */
function NavToggle({ state }: { state?: boolean }) {
  const { outlined } = usePage();
  return (
    <>
      <input type="checkbox" id="apidocs-nav-toggle" className={`${css["nav-toggle"]} ${css["visually-hidden"]}`} aria-label="Hide the navigator" aria-keyshortcuts="[" autoComplete="off" />
      {state && <script dangerouslySetInnerHTML={{ __html: NAV_STATE_BOOT }} />}
      <label className={css["nav-button"]} htmlFor="apidocs-nav-toggle" title="Show or hide the navigator ([)" aria-hidden="true">
        {outlined ? <Icon name="panel" /> : <svg viewBox="0 0 16 16" width="16" height="16"><rect x="2" y="2.75" width="12" height="10.5" rx="2.25" /><path d="M6.25 2.75v10.5" /></svg>}
      </label>
    </>
  );
}

/** The color theme switch: the drawn icon everywhere; a sun or a moon where the platform's emoji are good (data-emoji). */
function ThemeSwitch() {
  return (
    <button type="button" className={css["theme-switch"]} data-theme-switch data-js-only aria-label="Color theme: system">
      <span aria-hidden="true" className={css["theme-icon"]} />
      <span aria-hidden="true" className={css["theme-emoji"]} />
    </button>
  );
}

/** The navigator's filter field and its fold-all button, whose icon follows data-action (drawn by the stylesheet). */
function NavFilter() {
  const { site } = usePage();
  return (
    <div className={css["nav-filter"]} data-nav-filter data-js-only>
      <label className={css["visually-hidden"]} htmlFor="apidocs-nav-filter">{site.packages.length ? "Filter packages, types and guides" : "Filter guides"}</label>
      <input id="apidocs-nav-filter" type="search" placeholder="Filter" {...searchInputProps} />
      <button type="button" className={css["nav-fold-all"]} data-nav-fold-all aria-label="Expand all" title="Expand all" data-action="expand" />
    </div>
  );
}

export { SPECULATION } from "../speculation";

/**
 * Sizes the suite switcher before first paint, and again whenever the script calls it (on resize). The layout
 * alone already shows the row or the menu (see SuiteSwitcher); this gives the switcher exactly the width of what it
 * shows, so a menu leaves no empty space for the search field, and takes the switcher out of a drawer layout's bar
 * when its row does not fit. The room it measures is what the tools would leave it with the search field at its
 * narrowest, so the decision never depends on the switcher's own width.
 */
export const SUITES_BOOT =
  'window.apidocsFitSuites=function(){var b=document.querySelector(".suites");if(!b)return;var t=b.parentElement,g=parseFloat(getComputedStyle(t).columnGap)||0,' +
  'a=t.clientWidth-(parseFloat(getComputedStyle(b).marginInlineStart)||0),r=0,l=b.querySelectorAll(".suites-ghost"),f=b.querySelector(".suites-floor"),' +
  // The search field's floor beside a switcher (a length in rem or px), not its floor once the switcher has left.
  'm=getComputedStyle(t).getPropertyValue("--apidocs-search-floor").trim(),q=parseFloat(m)*(/rem$/.test(m)?parseFloat(getComputedStyle(document.documentElement).fontSize):1)||0;' +
  'Array.prototype.forEach.call(t.querySelectorAll(".search,.theme-switch,.search-fallback"),function(e){var c=getComputedStyle(e);if(c.display==="none")return;a-=g+(e.classList.contains("search")?q:e.getBoundingClientRect().width)});' +
  'Array.prototype.forEach.call(l,function(e){r+=e.getBoundingClientRect().width});r+=(parseFloat(getComputedStyle(l[0].parentElement).columnGap)||0)*(l.length-1)+1;' +
  'var s=r<=a?"row":matchMedia("(min-width:861px)").matches?"menu":"none";b.setAttribute("data-fit",s);b.style.setProperty("--apidocs-suites-width",(s==="row"?r:f.getBoundingClientRect().width)+"px")};apidocsFitSuites()';

/** Applies a stored "navigator hidden" choice on a wide screen, before the navigator is painted. */
const NAV_STATE_BOOT =
  'try{if(matchMedia("(min-width:861px)").matches&&localStorage.getItem("apidocs-nav")==="closed")document.getElementById("apidocs-nav-toggle").checked=true}catch(e){}';

export interface ShellProps {
  title: string;
  description: string;
  crumbs: Crumb[];
  /** The page's heading. The last breadcrumb is left out when it says the same. */
  heading?: string;
  toc: TocItem[];
  jsonLd: object;
  /** What the page documents, for machine-readable metadata. */
  meta?: PageMeta | undefined;
  children: ComponentChildren;
}

export interface PageMeta {
  kind: "module" | "package" | "type" | "guide" | "index" | "notfound";
  /** The declaration's stable id. */
  id?: string;
  /** The qualified name as it is written and imported: a nested type's with dots (p.Outer.Inner). */
  name?: string;
  package?: string;
  language?: string;
  /** Terms a search should find this page by, most specific first. */
  keywords?: string[];
}

/**
 * Where a page's machine-readable versions are: absolute when the site's address is known, else relative to the
 * page. A form the site does not have (see Outputs) is left out.
 */
export interface Formats {
  markdown?: string;
  llms?: string;
  full?: string;
  model?: string;
  contracts?: string;
}

/**
 * A page's head metadata as data: what HeadMeta renders, and what a program can compare or reuse. URLs are in
 * the static renderer's form (relative, or under theme.baseUrl, naming .html files); the Astro integration maps
 * them to its own form after rendering.
 */
export interface HeadData {
  title: string;
  description: string;
  keywords: string[];
  /** The product the pages belong to: the theme's productName, else the module's name. */
  product: string;
  canonical?: string | undefined;
  /** name or property, and content, in document order. */
  meta: { name?: string; property?: string; content: string }[];
  /** The alternate and index links, in document order. */
  links: { rel: string; type?: string; href: string; title: string }[];
  formats: Formats;
  /** The JSON-LD graph. */
  jsonLd: object;
}

/** The head metadata of the page being rendered, from Shell's props. */
export function headData(ctx: PageContext, props: Pick<ShellProps, "title" | "description" | "crumbs" | "jsonLd" | "meta">): HeadData {
  const { site, theme, page } = ctx;
  const { title, description, crumbs, jsonLd, meta } = props;
  const root = rootOf(page);
  const name = page.split("/").pop()!;
  const product = theme.productName ?? site.model.module.name;
  // The not-found page is served at every missing URL: it names no canonical one.
  const canonical = theme.baseUrl && meta?.kind !== "notfound" ? `${theme.baseUrl}${page}.html` : undefined;
  const m = site.model.module;
  const at = (path: string, fromRoot: boolean) => (theme.baseUrl ? `${theme.baseUrl}${fromRoot ? path : `${page.slice(0, page.lastIndexOf("/") + 1)}${path}`}` : `${fromRoot ? root : ""}${path}`);
  const has = outputsOf(ctx);
  const formats: Formats = {
    ...(has.markdown ? { markdown: at(`${name}.md`, false) } : {}),
    ...(has.llms ? { llms: at("llms.txt", true), full: at("llms-full.txt", true) } : {}),
    ...(ctx.hasContracts ? { contracts: at("contracts.ndjson", true) } : {}),
    ...(has.model ? { model: at("api.json", true) } : {}),
  };
  const keywords = [...new Set([...(meta?.keywords ?? []), m.name, ...(m.languages ?? []).map(languageName), ...(site.packages.length ? ["API reference"] : [])])].filter(Boolean);
  // Another page's URL in the graph: absolute under the base URL, else relative to this page, as the breadcrumbs are.
  const pageUrl = (target: string) => (theme.baseUrl ? `${theme.baseUrl}${target}.html` : relative(page, target, ".html"));
  // The page's own link-preview card where it has one (src/social.tsx), else the theme's one image. The card shows the
  // page's title; its summary is og:description already.
  const custom = theme.socialImages?.[page];
  const shot = custom?.url ? custom : (hasCard(theme, meta?.kind)
    ? { url: `${theme.baseUrl}${cardPath(page)}`, width: CARD_WIDTH, height: CARD_HEIGHT, alt: title }
    : socialImageUrl(theme, root) ? { url: socialImageUrl(theme, root)!, width: theme.socialImage!.width, height: theme.socialImage!.height, alt: theme.socialImage!.alt } : undefined);
  const image = shot?.url;
  // An outlined page leaves the site's catalog to the overview, and what the page's own elements already say
  // (its title, language, keywords and Markdown link) out of the graph.
  const lean = !!ctx.outlined;
  const catalog = !lean || page === INDEX;
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        ...jsonLd,
        "@context": undefined,
        url: pageUrl(page),
        ...(lean ? {} : { headline: title, inLanguage: "en", keywords: keywords.join(", ") }),
        ...(formats.markdown && !lean ? { encoding: [{ "@type": "MediaObject", encodingFormat: "text/markdown", contentUrl: formats.markdown, name: "This page as Markdown" }] } : {}),
        ...(m.version ? { version: m.version } : {}),
        ...(shot ? { image: { "@type": "ImageObject", url: shot.url, width: shot.width, height: shot.height, caption: shot.alt } } : {}),
        // The overview lists what the site holds: the guides, then the packages.
        ...(page === INDEX && (site.guides.length > 0 || site.packages.length > 0)
          ? {
              hasPart: [
                ...site.guides.filter(g => g.page !== INDEX).map(g => ({ "@type": "TechArticle", name: g.guide.title, url: pageUrl(g.page) })),
                ...site.packages.map(pkg => ({ "@type": "APIReference", name: pkg.name || "(default package)", url: pageUrl(packagePage(pkg)) })),
              ],
            }
          : {}),
      },
      ...(crumbs.length > 1
        ? [{
            "@type": "BreadcrumbList",
            itemListElement: crumbs.map((crumb, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: crumb.label,
              item: theme.baseUrl ? `${theme.baseUrl}${crumb.page ?? page}.html` : relative(page, crumb.page ?? page, ".html"),
            })),
          }]
        : []),
      ...((formats.llms || formats.model) && catalog
        ? [{
            "@type": "DataCatalog",
            name: `${product} machine-readable reference`,
            description: "The same reference as Markdown and JSON, for programs and AI agents.",
            dataset: [
              ...(formats.llms
                ? [
                    { "@type": "Dataset", name: "llms.txt", description: "Index of every page as Markdown links.", encodingFormat: "text/plain", url: formats.llms },
                    { "@type": "Dataset", name: "llms-full.txt", description: "The whole reference in one Markdown file.", encodingFormat: "text/plain", url: formats.full },
                  ]
                : []),
              ...(formats.contracts ? [{ "@type": "Dataset", name: "contracts.ndjson", description: "Addressable declaration contracts.", encodingFormat: "application/x-ndjson", url: formats.contracts }] : []),
              ...(formats.model ? [{ "@type": "Dataset", name: "api.json", description: "The apidocs/1 model of the module.", encodingFormat: "application/json", url: formats.model }] : []),
            ],
          }]
        : []),
    ],
  };
  // Outlined, a page keeps what identifies it (its kind and id, for programs that read pages) and leaves out what
  // repeats its title and description, or names what every page shares, for previews that fall back to those.
  const tags: HeadData["meta"] = [
    { name: "description", content: description },
    ...(lean ? [] : [{ name: "keywords", content: keywords.join(", ") }, { name: "generator", content: "apidocs" }]),
    // The stylesheet, which blocks rendering, sets the color scheme for an outlined page.
    ...(lean ? [] : [{ name: "color-scheme", content: "light dark" }]),
    // What this page documents, for programs that read pages.
    { name: "apidocs:kind", content: meta?.kind ?? "module" },
    { name: "apidocs:module", content: m.name },
    ...(theme.webMcp === true ? [{ name: "apidocs:webmcp", content: "enabled" }] : []),
    ...(m.version ? [{ name: "apidocs:version", content: m.version }] : []),
    ...(meta?.id ? [{ name: "apidocs:id", content: meta.id }] : []),
    // An outlined page keeps these too: copying a symbol's link (client/symbol-link.ts) reads them.
    ...(meta?.name ? [{ name: "apidocs:name", content: meta.name }] : []),
    ...(meta?.package ? [{ name: "apidocs:package", content: meta.package }] : []),
    ...(meta?.language ? [{ name: "apidocs:language", content: meta.language }] : []),
    ...(lean && !image
      ? []
      : [
          { property: "og:type", content: meta?.kind === "module" || !meta ? "website" : "article" },
          { property: "og:title", content: title },
          { property: "og:description", content: description },
          { property: "og:site_name", content: product },
        ]),
    ...(canonical ? [{ property: "og:url", content: canonical }] : []),
    ...(image
      ? [
          { property: "og:image", content: image },
          { property: "og:image:width", content: String(shot!.width) },
          { property: "og:image:height", content: String(shot!.height) },
          { property: "og:image:alt", content: shot!.alt ?? title },
        ]
      : []),
    ...(lean && !image ? [] : [{ name: "twitter:card", content: image ? "summary_large_image" : "summary" }]),
    ...(meta?.kind === "notfound" ? [{ name: "robots", content: "noindex" }] : []),
  ];
  // The same content for programs and AI agents: this page as Markdown, the index, the whole reference, the model.
  const hasIndex = indexPages(site).some(entry => entry.page === INDEX_ALL_PAGE);
  // Every page links its Markdown twin, the declaration index, llms.txt and the declaration contracts: a cold agent may
  // land on any page, and agent-readiness checks (AFDocs) read each page's head.
  const example = exampleMember(site);
  const links: HeadData["links"] = [
    ...(has.markdown ? [{ rel: "alternate", type: "text/markdown", href: `${name}.md`, title: "This page as Markdown" }] : []),
    ...(hasIndex ? [{ rel: "index", type: has.markdown ? "text/markdown" : "text/html",
      href: `${root}${INDEX_ALL_PAGE}${has.markdown ? ".md" : ".html"}`,
      // Outlined, index-all.md is a directory of one file per first letter, which a grep of it would not find.
      title: !has.markdown ? "Alphabetical declaration index" : ctx.outlined ? `Find a declaration in its first letter's file${example ? `: index-all/${example.letter}.md has ${example.name}` : ""}` : "Find Type.member or behavior. Check declaring type and overload." }] : []),
    ...(has.llms
      ? [
          { rel: "help", type: "text/plain", href: `${root}llms.txt`, title: "Documentation index (llms.txt)" },
          { rel: "describedby", type: "text/plain", href: `${root}llms-full.txt`, title: "Complete documentation (llms-full.txt)" },
        ]
      : []),
    ...(formats.contracts ? [{ rel: "describedby", type: "application/x-ndjson", href: `${root}contracts.ndjson`, title: "Structured declaration contracts" }] : []),
    ...(has.model && !lean ? [{ rel: "describedby", type: "application/json", href: `${root}api.json`, title: "api.json: the apidocs/1 model of this module" }] : []),
    ...(!hasIndex ? [{ rel: "index", type: "text/html", href: `${root}index.html`, title: `${product} reference` }] : []),
  ];
  return { title, description, keywords, product, canonical, meta: tags, links, formats, jsonLd: graph };
}

/**
 * Where the theme's social image is: its URL as given, else its asset under the base URL. Open Graph needs an
 * absolute URL and link previews ignore a relative one, so without a base URL (a jar, a page opened from disk) a
 * page names no image. Undefined without an image.
 */
export function socialImageUrl(theme: Theme, _root: string): string | undefined {
  const image = theme.socialImage;
  if (!image) return undefined;
  if (image.url) return image.url;
  if (!image.asset || !theme.baseUrl) return undefined;
  return `${theme.baseUrl}assets/${image.asset}`;
}

/** The head's metadata elements: charset and viewport, title, meta tags, canonical, alternates and index. */
export function HeadMeta({ head, lean }: { head: HeadData; lean?: boolean | undefined }) {
  return (
    <>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{head.title}</title>
      {head.meta.map(tag => <meta key={tag.name ?? tag.property} name={tag.name} property={tag.property} content={tag.content} />)}
      {head.canonical && <link rel="canonical" href={head.canonical} />}
      {/* An outlined page's links say what they are by rel and type alone, but for the index's, which tells an agent
          how to search it. */}
      {head.links.map(link => <link key={link.href} rel={link.rel} type={link.type} href={link.href} title={lean && link.rel !== "index" ? undefined : link.title} />)}
    </>
  );
}

/** The JSON-LD graph as a script element; the head's last element. */
export function JsonLd({ head, compact }: { head: HeadData; compact?: boolean | undefined }) {
  // One property per line: a text search for the page's name returns those properties, not the whole graph. An
  // outlined page's graph is small enough to be one line.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(head.jsonLd, null, compact ? undefined : 1).replace(/</g, "\\u003c") }} />;
}

// These two local scripts are parser-ordered, even on file://. Boot sets the theme and registers
// controls before the body is parsed. The shared nav must exist before the inline scroll restore.
function firstPaintScript(root: string, file: "boot.js" | typeof NAV_SCRIPT) {
  return h("script", { src: `${root}assets/${file}` });
}

function PageAssets({ astro, root }: { astro: boolean; root: string }) {
  const ctx = usePage();
  const { theme } = ctx;
  return (
    <>
      {/* Astro bundles the stylesheet and inlines the theme's tokens itself. */}
      {!astro && <link rel="stylesheet" href={`${root}assets/apidocs.css`} />}
      {/* An outlined site's theme is the end of apidocs.css. */}
      {!astro && !ctx.outlined && <link rel="stylesheet" href={`${root}assets/theme.css`} />}
      {theme.favicon && <link rel="icon" type="image/svg+xml" href={`${root}assets/favicon.svg`} />}
      {/* Astro preloads the fonts with link elements: its pages are always served. */}
      {ctx.outlined
        ? firstPaintScript(root, "boot.js")
        : <script dangerouslySetInnerHTML={{ __html: astro ? THEME_BOOT : THEME_BOOT + fontPreload(theme.fonts, root) + fontSheets(theme.fontStylesheets) }} />}
      {!astro && <script defer src={`${root}assets/apidocs.js`} />}
    </>
  );
}

function PageHead({ head, astro, root, content, notFound }: {
  head: HeadData; astro: boolean; root: string; content: string; notFound: boolean;
}) {
  const ctx = usePage();
  const { theme } = ctx;
  return (
    <>
      {/* A host serves the not-found page at any depth: with the site's address known, its links resolve from the root. */}
      {notFound && theme.baseUrl && !astro && <base href={theme.baseUrl} />}
      <HeadMeta head={head} lean={ctx.outlined} />
      <PageAssets astro={astro} root={root} />
      {/* Hold first paint until the content element is parsed, so a page transition starts from real content. */}
      <link rel="expect" href={content} {...({ blocking: "render" } as object)} />
      {/* On a server, start loading and rendering a page of this site when a link to it is hovered or pressed.
          Astro pages navigate with its client router and prefetch instead. */}
      {/* An outlined page leaves them to assets/apidocs.js, which adds them. */}
      {!astro && !ctx.outlined && <script type="speculationrules" dangerouslySetInnerHTML={{ __html: SPECULATION }} />}
      {/* Structured data is for search engines, which index a site at its address: an outlined page without one
          leaves it out. */}
      {!(ctx.outlined && !theme.baseUrl) && <JsonLd head={head} compact={ctx.outlined} />}
    </>
  );
}

export function Shell({ title, description, crumbs, heading, jsonLd, meta, children }: ShellProps) {
  const ctx = usePage();
  const variant = useVariant();
  const { theme, page } = ctx;
  const root = rootOf(page);
  const name = page.split("/").pop()!;
  const notFound = meta?.kind === "notfound";
  const content = notFound ? "#content" : `${name}.html#content`;
  const head = headData(ctx, { title, description, crumbs, jsonLd, meta });
  const astro = variant.kind === "astro";
  return (
    <html lang="en" data-root={root || "./"}>
      <head>
        <PageHead head={head} astro={astro} root={root} content={content} notFound={notFound} />
      </head>
      <body>
        {/* An outlined page's load bar comes with its navigator toggle (api-toggle). */}
        {!ctx.outlined && <div className={css.loadbar} aria-hidden="true" />}
        {meta?.kind === "guide" && <div className={css.readbar} aria-hidden="true" />}
        {/* The not-found page is served at whatever URL was missing, so its skip link names no file. */}
        <a className={css.skip} href={content}>Skip to content</a>
        <TopBar />
        <div className={css.layout}>
          <Navigation />
          {/* An outlined page's assets/nav.js restores the navigator's place itself. */}
          {!(ctx.outlined && hasTree(ctx.site)) && <script dangerouslySetInnerHTML={{ __html: ctx.nav === "split" || ctx.nav === "outline" ? NAV_RESTORE : NAV_BOOT }} />}
          <main id="content" className={css.content}>
            <AgentNote formats={head.formats} />
            <PageTools crumbs={crumbs} heading={heading} canonical={head.canonical} title={title} />
            {astro && <HoleMark name="notice" />}
            {children}
          </main>
          {/* In the layout, under the content: the navigator spans both rows, so it stays put to the page's end. */}
          {theme.footer !== false && <Footer />}
        </div>
      </body>
    </html>
  );
}

function declarationHints(site: Site, page: string, outputs: PageContext["outputs"]) {
  const example = exampleMember(site);
  const index = indexPages(site).some(e => e.page === INDEX_ALL_PAGE)
    ? `${rootOf(page)}${INDEX_ALL_PAGE}${outputsOf({ outputs }).markdown ? ".md" : ".html"}` : undefined;
  return [
    index && (index.endsWith(".md")
      ? `Find a declaration by its name's first letter, with the address to cite: ${index.replace(/\.md$/, "")}/<LETTER>.md${example ? ` (${example.name}: ${example.letter}.md)` : ""} .`
      : `Find a declaration (Type.member, with the address to cite): ${index} .`),
    page === INDEX && site.packages.length > 0 && "A type's page is its package's directory and its name: org/example/Type.html, and Type.md beside it. One declaration: grep -A10 'id=." + (example?.name ?? "method") + "(' Type.md .",
  ];
}

/** For programs that read the page as text: where the other forms are. Not shown, not read aloud. */
export function AgentNote({ formats }: { formats: Formats }) {
  // An outlined page names its Markdown twin and the declaration index; the entry page, where a cold agent starts,
  // also names llms.txt and the declaration contracts. llms.txt lists the rest.
  const { outlined, page, site, outputs } = usePage();
  const entry = !outlined || page === INDEX;
  const parts = [
    formats.markdown && `Markdown: ${formats.markdown} .`,
    ...(outlined ? declarationHints(site, page, outputs) : []),
    entry && formats.llms && `Index of every page (llms.txt): ${formats.llms} .`,
    !outlined && formats.full && `The whole reference in one Markdown file: ${formats.full} .`,
    entry && formats.contracts && `Declaration contracts: ${formats.contracts} .`,
    !outlined && formats.model && `The API model as JSON (apidocs/1): ${formats.model} .`,
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <p className={css["visually-hidden"]} aria-hidden="true" data-agent-note>
      {`Machine-readable versions of this page. ${parts.join(" ")}`}
    </p>
  );
}

/** The module's name (when the product has another) and version, beside the brand in the top bar. */
export function ModuleVersion() {
  const { site, theme } = usePage();
  const product = theme.productName ?? site.model.module.name;
  return (
    <span className={css["module-version"]}>
      {site.model.module.name !== product && <span>{site.model.module.name} </span>}
      {site.model.module.version && <span className={css.version}>{site.model.module.version}</span>}
    </span>
  );
}

/** The search field's markup. The static client script and the Astro search island both drive this markup. */
export function SearchField({ apiLabel = true }: { apiLabel?: boolean }) {
  return (
    <search className={css.search} data-search data-js-only>
      <label className={css["visually-hidden"]} htmlFor="apidocs-search">{apiLabel ? "Search the API" : "Search the guides"}</label>
      <input id="apidocs-search" type="search" placeholder={apiLabel ? "Search types and members" : "Search the guides"} {...searchInputProps}
        role="combobox" list={undefined} aria-expanded="false" aria-controls="apidocs-results" aria-autocomplete="list" />
      <kbd className={css["search-key"]} aria-hidden="true">/</kbd>
      <ul id="apidocs-results" className={css["search-results"]} role="listbox" aria-label="Search results" hidden />
    </search>
  );
}

function Brand() {
  const { theme, site, page } = usePage();
  const root = rootOf(page);
  const brand = theme.brand ?? theme.productName ?? site.model.module.name;
  const company = theme.library ? theme.company : undefined;
  const mark = company?.mark ?? company?.logo?.light;
  return (
    <>
      {/* A library brand follows its company's mark, which leads to the company. */}
      {company && mark && (
        <a className={css["brand-company"]} href={company.url ? hrefFor(page, company.url) : relative(page, INDEX, ".html")} title={company.name}>
          <img className={css["brand-mark"]} src={`${root}assets/company-mark.svg`} alt={company.name ?? ""} height={22} width={logoWidth(mark, 22)} />
        </a>
      )}
      <a className={css.brand} href={theme.homeUrl ? hrefFor(page, theme.homeUrl) : relative(page, INDEX, ".html")}>
        {theme.logo?.light && (
          <>
            <img className={`${css.logo} ${css["logo-light"]}`} src={`${root}assets/logo-light.svg`} alt={theme.logo.alt ?? ""} height={22} width={logoWidth(theme.logo.light, 22)} />
            <img className={`${css.logo} ${css["logo-dark"]}`} src={`${root}assets/logo-${theme.logo.dark ? "dark" : "light"}.svg`} alt={theme.logo.alt ?? ""} height={22} width={logoWidth(theme.logo.dark ?? theme.logo.light, 22)} />
          </>
        )}
        <span className={css.product} title={brand}>{brand}</span>
      </a>
    </>
  );
}

/**
 * The top bar holds what belongs to the whole site: the navigator toggle, the brand, the module's version (or an
 * Astro app's version menu), the switcher between sibling documentation sites, search and the theme switch. The
 * module's indexes (overview, packages, types, A to Z, deprecated) are in the navigator. One checkbox toggles the
 * navigator with no script: it hides it on a wide screen and shows it on a narrow one.
 *
 * Nothing in the bar wraps, overflows or is cut off at any width from 320px; the stylesheet's top-bar section says
 * in what order its parts give way.
 */
export function TopBar() {
  const { site, theme, page, outlined } = usePage();
  const variant = useVariant();
  const astro = variant.kind === "astro";
  const list = suites(theme, page);
  return (
    <header className={css.topbar} {...persistAttr(variant, "apidocs-topbar")}>
      {/* An outlined page names its script-only controls; assets/boot.js expands each as it is parsed (bootScript). */}
      {outlined ? h("api-toggle", null) : <NavToggle state />}
      <Brand />
      {astro ? <HoleMark name="topbar" /> : <ModuleVersion />}
      <div className={css["topbar-tools"]}>
        <SuiteSwitcher list={list} />
        {site.packages.length > 0 && <a className={css["search-fallback"]} href={`${relative(page, INDEX, ".html")}#all-types`}>All types</a>}
        {astro ? <HoleMark name="search" /> : outlined ? h("api-search", null) : <SearchField apiLabel={site.packages.length > 0} />}
        {outlined ? h("api-theme", null) : <ThemeSwitch />}
      </div>
      {list.length > 0 && <script dangerouslySetInnerHTML={{ __html: SUITES_BOOT }} />}
    </header>
  );
}

/**
 * One sibling documentation site, as the switcher and the navigator list it. The current site is marked with
 * aria-current="true", not "page": its link goes to the site's overview, which is rarely the page being read.
 */
export interface Suite {
  label: string;
  /** The link from the page being rendered. */
  href: string;
  /** Whether this is the site being rendered. */
  current: boolean;
  /**
   * The theme's link to the site, from the page: the same for every page of every sibling site that names it, so
   * the script can remember the last page read in each site under it (suiteMemory in client/behaviors.tsx).
   */
  key: string;
  /** Where the entry leads, as a menu (ThemeLink.children), linked from the page. */
  children?: { label: string; href: string; current: boolean }[];
}

/**
 * The sibling documentation sites from the theme's header links, linked from a page, with the current one
 * marked: the entry with `current: true`, else the one whose URL is this site's own root (see ThemeLink). The
 * current entry links to this site's overview. Empty when there is nothing to switch to: no links, or only this site.
 */
export function suites(theme: Theme, page: string): Suite[] {
  const links = theme.links?.header ?? [];
  const marked = links.some(link => link.current);
  const isOwnRoot = (url: string) => {
    if (["", "./", ".", "index.html", "./index.html"].includes(url.trim())) return true;
    if (!theme.baseUrl) return false;
    try {
      const at = new URL(url, theme.baseUrl).href;
      return at === theme.baseUrl || at === `${theme.baseUrl}index.html`;
    } catch {
      return false;
    }
  };
  let found = false;
  const list = links.map(link => {
    const current = !found && (marked ? !!link.current : isOwnRoot(link.url));
    found ||= current;
    const children = link.children?.map(child => ({ label: child.label, href: hrefFor(page, child.url), current: !!child.current }));
    return { label: link.label, href: current ? relative(page, INDEX, ".html") : hrefFor(page, link.url), current, key: hrefFor(page, link.url),
      ...(children?.length ? { children } : {}) };
  });
  return list.some(entry => !entry.current) ? list : [];
}

/** The label of the suite menu's button: the current site, or a word for the set when no entry is current. */
function currentSuiteLabel(list: Suite[]): string {
  return list.find(entry => entry.current)?.label ?? "Documentation";
}

const CHEVRON = <svg className={css.icon} viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 6.25 8 10.25l4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>;

/**
 * The switcher between sibling documentation sites: a row of the sites with the current one marked when the bar
 * has room for it, else one menu button that names the current site and opens the list. The browser's layout
 * decides, with no script and no width written down anywhere: the hidden copies of the labels (.suites-fit) are a
 * wrapping row whose height says whether the labels fit on one line, and that height places the visible row or
 * the menu (see "Suite switcher" in apidocs.css). The script only hides the one out of view from assistive
 * technology and the keyboard. Where the navigator is a drawer, the drawer lists the sites first, and the bar shows
 * the row only when it fits.
 */
export function SuiteSwitcher({ list }: { list: Suite[] }) {
  if (!list.length) return null;
  const label = currentSuiteLabel(list);
  return (
    <div className={css.suites}>
      <div className={css["suites-fit"]}>
        {/* Empty and zero-wide, so that even a first label wider than the switcher moves to a second line. */}
        <span className={css["suites-probe"]} aria-hidden="true" />
        {list.map(entry => <span key={entry.key} className={css["suites-ghost"]} data-current={entry.current ? "" : undefined} aria-hidden="true">{entry.label}{entry.children && CHEVRON}</span>)}
        <nav className={css["suites-row"]} aria-label="Documentation">
          {list.map((entry, i) => entry.children ? (
            // A menu of where the entry leads: a popover in the top layer, so the row's clipping does not cut it.
            <span key={entry.key} className={css["suite-group"]}>
              <button type="button" className={css["suite-group-button"]} popoverTarget={`apidocs-suite-${i}`} aria-current={entry.current ? "true" : undefined}
                style={{ anchorName: `--apidocs-suite-${i}` }}>{entry.label}{CHEVRON}</button>
              <ul id={`apidocs-suite-${i}`} className={`${css["suite-list"]} ${css["suite-popover"]}`} popover="auto" style={{ positionAnchor: `--apidocs-suite-${i}` }}>
                {entry.children.map(child => <li key={child.href}><a href={child.href} aria-current={child.current ? "true" : undefined}>{child.label}</a></li>)}
              </ul>
            </span>
          ) : <a key={entry.key} href={entry.href} data-suite={entry.key} aria-current={entry.current ? "true" : undefined}>{entry.label}</a>)}
        </nav>
        <details className={css["suite-menu"]}>
          <summary className={css["suite-current"]} aria-label={`${label}: other documentation`} title="Other documentation">
            <span className={css["suite-label"]}>{label}</span>
            {CHEVRON}
          </summary>
          <ul className={css["suite-list"]}>
            {list.map(entry => entry.children ? (
              <li key={entry.key}>
                <span className={css["suite-list-group"]}>{entry.label}</span>
                <ul>{entry.children.map(child => <li key={child.href}><a href={child.href} aria-current={child.current ? "true" : undefined}>{child.label}</a></li>)}</ul>
              </li>
            ) : <li key={entry.key}><a href={entry.href} data-suite={entry.key} aria-current={entry.current ? "true" : undefined}>{entry.label}</a></li>)}
          </ul>
        </details>
      </div>
      {/* The menu button's width, so the bar keeps room for it. */}
      <span className={css["suites-floor"]} aria-hidden="true"><span>{label}</span>{CHEVRON}</span>
    </div>
  );
}

/** The row above the page's title: where the page is, and its other forms. */
export function PageTools({ crumbs, heading, canonical, title }: { crumbs: Crumb[]; heading?: string | undefined; canonical: string | undefined; title: string }) {
  const { page, outlined } = usePage();
  return (
    <div className={css["page-tools"]}>
      <Breadcrumbs crumbs={crumbs} heading={heading} />
      {outlined
        ? h("api-formats", { md: page.split("/").pop()! })
        : <PageActions name={page.split("/").pop()!} root={rootOf(page)} canonical={canonical} title={title} />}
    </div>
  );
}

/** The foot of every page: the theme's footer text, the machine-readable forms, the theme's footer links. */
export function Footer() {
  const ctx = usePage();
  const { theme, page } = ctx;
  const root = rootOf(page);
  const name = page.split("/").pop()!;
  const has = outputsOf(ctx);
  // An outlined page's forms are in its formats menu and, for agents, in its first lines (AgentNote); the footer
  // keeps only the theme's own text and links, and is left out without them.
  const forms = ctx.outlined ? [] : [
    has.markdown && <a key="markdown" href={`${name}.md`}>This page as Markdown</a>,
    has.llms && <a key="llms" href={`${root}llms.txt`}>llms.txt</a>,
    has.model && <a key="model" href={`${root}api.json`}>api.json</a>,
  ].filter(Boolean);
  if (ctx.outlined && !theme.footer && !(theme.links?.footer ?? []).length) return null;
  return (
    <footer className={css.footer}>
      <p>
        {theme.footer && <span>{theme.footer} </span>}
        {forms.map((link, i) => <Fragment key={link && link.key}>{i > 0 && ", "}{link}</Fragment>)}
        {!ctx.outlined && <span data-js-only>{forms.length > 0 && ", "}<button type="button" className={css["footer-keys"]} data-keys-open aria-keyshortcuts="?">Keyboard shortcuts</button></span>}
      </p>
      {(theme.links?.footer ?? []).length > 0 && (
        <p className={css["footer-links"]}>{theme.links!.footer!.map(link => <a key={link.url} href={hrefFor(page, link.url)}>{link.label}</a>)}</p>
      )}
    </footer>
  );
}

/**
 * An icon the stylesheet draws (i.icon-<name> in apidocs.css), for an outlined page: the class names it, where a
 * self-contained page draws the SVG. `cls` adds classes the stylesheet styles the drawn icon by.
 */
function Icon({ name, cls }: { name: "markdown" | "done" | "chevron" | "panel" | "java" | "kotlin"; cls?: string }) {
  // Empty, so assistive technology has nothing to read in it.
  return <i className={`${css.icon} icon-${name}${cls ? ` ${cls}` : ""}`} />;
}

/** The Markdown mark (Dustin Curtis's, public domain), in the text color. */
export function MarkdownIcon() {
  if (usePage().outlined) return <Icon name="markdown" />;
  return (
    <svg className={`${css.icon} ${css["icon-markdown"]}`} viewBox="0 0 208 128" width="19" height="12" aria-hidden="true">
      <rect x="5" y="5" width="198" height="118" rx="14" fill="none" stroke="currentColor" stroke-width="10" />
      <path fill="currentColor" d="M30 98V30h20l20 25 20-25h20v68H90V59L70 84 50 59v39zm125 0l-30-33h20V30h20v35h20z" />
    </svg>
  );
}

const LANGUAGE_NAME: Record<string, string> = { java: "Java", kotlin: "Kotlin" };

export function languageName(language: string): string {
  return LANGUAGE_NAME[language] ?? language;
}

/**
 * A language's mark, drawn for these pages in the same weight as the other icons: a cup for Java, the folded
 * square for Kotlin. With `label`, the name follows; without, the title carries it.
 */
export function LanguageMark({ language, label, release }: { language: string; label?: boolean; release?: ComponentChildren }) {
  const name = languageName(language);
  const { outlined } = usePage();
  const art = language === "kotlin"
    ? <path d="M3 3h10L8 8l5 5H3z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
    : language === "java"
      ? (
        <g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 7.5h7.5v2.25a3.75 3.75 0 0 1-7.5 0z" />
          <path d="M10.5 8.25h.9a1.6 1.6 0 0 1 0 3.2h-1.2" />
          <path d="M5.4 2.4c-.9 1 .9 1.7 0 2.8M8.1 2.4c-.9 1 .9 1.7 0 2.8" />
        </g>
      )
      : null;
  return (
    <span className={css.lang} data-lang={language} title={label ? undefined : name}>
      {art && (outlined ? <Icon name={language as "java" | "kotlin"} /> : <svg className={css.icon} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">{art}</svg>)}
      {label ? <span>{name}</span> : <span className={css["visually-hidden"]}>{name}</span>}
      {release}
    </span>
  );
}

/** The languages a package's declarations are written in. */
export function packageLanguages(pkg: Package, fallback: string[] | undefined): string[] {
  const found = new Set<string>((pkg.types ?? []).map(t => t.language));
  if (pkg.functions?.length || pkg.properties?.length || pkg.typeAliases?.length) found.add("kotlin");
  return found.size ? [...found].sort() : (fallback ?? []);
}

/**
 * The page's other forms, as one small split button at the top of every page. The mark copies the page as
 * Markdown; the arrow opens the rest: the Markdown file, the index, the whole reference, the model. Copying needs
 * the script and a server (a page opened from disk cannot read the file beside it); without either, the mark is
 * a plain link to the Markdown file and looks the same.
 */
export function PageActions({ name, root, canonical, title }: { name: string; root: string; canonical: string | undefined; title: string }) {
  const ctx = usePage();
  const { theme } = ctx;
  const has = outputsOf(ctx);
  // Without the Markdown twins there is nothing to copy or open beside the page, and the menu holds only the rest.
  if (!has.markdown) return <OtherFormats name={name} root={root} has={has} />;
  const menuLabel = theme.footer === false ? "Page options" : "Other formats";
  const markdown = canonical ? canonical.replace(/\.html$/, ".md") : undefined;
  const ask = markdown ? encodeURIComponent(`Read ${markdown} so that I can ask questions about ${title}.`) : undefined;
  const out = sym("utf", "external");
  return (
    <div className={css.formats}>
      <button type="button" className={css["formats-main"]} data-copy-markdown={`${name}.md`} data-js-only data-served-only
        aria-label="Copy this page as Markdown" title="Copy this page as Markdown">
        <MarkdownIcon />
        {ctx.outlined ? <Icon name="done" cls="formats-done" /> : <svg className={`${css.icon} ${css["formats-done"]}`} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>}
      </button>
      <a className={css["formats-main"]} href={`${name}.md`} data-static-only aria-label="This page as Markdown" title="This page as Markdown">
        <MarkdownIcon />
      </a>
      <details className={css["formats-menu"]}>
        <summary aria-label={theme.footer === false ? menuLabel : "Other formats of this page"} title={menuLabel}>
          {ctx.outlined ? <Icon name="chevron" /> : <svg className={css.icon} viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 6.25 8 10.25l4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>}
        </summary>
        <ul className={css["formats-list"]}>
          <li><a href={`${name}.md`}><code>{name.split("/").pop()}.md</code><small>this page as Markdown</small></a></li>
          <FormatItems root={root} has={has} />
          {theme.footer === false && <li className={css["formats-sep"]} data-js-only><button type="button" data-keys-open aria-keyshortcuts="?">Keyboard shortcuts</button></li>}
          {ask && <li className={css["formats-sep"]}><a href={`https://claude.ai/new?q=${ask}`} rel="noopener"><span>Open in Claude</span><small>{out}</small></a></li>}
          {ask && <li><a href={`https://chatgpt.com/?q=${ask}`} rel="noopener"><span>Open in ChatGPT</span><small>{out}</small></a></li>}
        </ul>
      </details>
    </div>
  );
}

/** The site-wide forms in the formats menu: the llms files and the model, those the site has. */
function FormatItems({ root, has }: { root: string; has: { llms: boolean; model: boolean } }) {
  return (
    <>
      {has.llms && <li><a href={`${root}llms.txt`}><code>llms.txt</code><small>index of every page</small></a></li>}
      {has.llms && <li><a href={`${root}llms-full.txt`}><code>llms-full.txt</code><small>the whole reference</small></a></li>}
      {has.model && <li><a href={`${root}api.json`}><code>api.json</code><small>the model</small></a></li>}
    </>
  );
}

/**
 * The formats menu of a site without Markdown twins: the site-wide forms, and the keyboard shortcuts when the page
 * has no footer to hold them. Nothing when there is nothing to list.
 */
function OtherFormats({ root, has }: { name: string; root: string; has: { llms: boolean; model: boolean } }) {
  const { theme } = usePage();
  const keys = theme.footer === false;
  if (!has.llms && !has.model && !keys) return null;
  const menuLabel = keys ? "Page options" : "Other formats";
  return (
    <div className={css.formats}>
      <details className={css["formats-menu"]}>
        <summary aria-label={keys ? menuLabel : "Other formats of this page"} title={menuLabel}>{CHEVRON}</summary>
        <ul className={css["formats-list"]}>
          <FormatItems root={root} has={has} />
          {keys && <li className={has.llms || has.model ? css["formats-sep"] : undefined} data-js-only><button type="button" data-keys-open aria-keyshortcuts="?">Keyboard shortcuts</button></li>}
        </ul>
      </details>
    </div>
  );
}

export function Breadcrumbs({ crumbs, heading }: { crumbs: Crumb[]; heading?: string | undefined }) {
  const { page } = usePage();
  if (crumbs.length < 2) return null;
  // The last crumb is this page. When the heading below says the same, the heading stands for it.
  const shown = heading !== undefined && crumbs.at(-1)!.label === heading ? crumbs.slice(0, -1) : crumbs;
  // Crumbs that all name symbols (an API page's) are marked once, on the trail.
  const symbols = shown.every(crumb => crumb.symbol);
  const mark = (crumb: Crumb) => (crumb.symbol && !symbols ? "crumb-symbol" : undefined);
  return (
    <nav className={symbols ? `${css.crumbs} ${css["crumbs-symbols"]}` : css.crumbs} aria-label="Breadcrumbs">
      <ol>
        {shown.map((crumb, i) => (
          <li key={crumb.page ?? crumb.label}>
            {crumb.page && i < crumbs.length - 1
              ? <a className={mark(crumb)} href={relative(page, crumb.page, ".html")}>{crumb.label}</a>
              : <span className={mark(crumb)} aria-current={i === crumbs.length - 1 ? "page" : undefined}>{crumb.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The longest dotted prefix every package name shares, so rows show only what differs. */
export function sharedPrefix(names: string[]): string {
  const named = names.filter(Boolean);
  if (named.length === 0) return "";
  let parts = named[0]!.split(".");
  for (const name of named.slice(1)) {
    const other = name.split(".");
    let i = 0;
    while (i < parts.length && i < other.length && parts[i] === other[i]) i++;
    parts = parts.slice(0, i);
  }
  // A package may equal the prefix (dev.app beside dev.app.spi): the heading still names the whole prefix, and that
  // package's row shows its full name.
  return parts.join(".");
}

/** One letter per kind, as IDEs show them. Read with the row's title; hidden from assistive technology. */
/** The letter each tone's tile shows unless a kind has its own (a Kotlin kind's), which the stylesheet also writes. */
const TONE_LETTER: Record<string, string> = { class: "C", interface: "I", record: "R", enum: "E", annotation: "@", object: "O", exception: SYMBOLS.exception.utf };

/**
 * A type's kind glyph: an empty tile the stylesheet letters by its tone (i[data-tone]), with data-g only where the
 * kind has a letter of its own. The letter is for the eye: assistive technology and readers of the text skip it.
 */
export function KindGlyph({ type, large }: { type: Type; large?: boolean }) {
  const { letter, tone } = kindGlyph(type);
  return <i className={large ? css["glyph-large"] : undefined} data-tone={tone} data-g={TONE_LETTER[tone] === letter ? undefined : letter} />;
}

export function kindGlyph(type: Type): { letter: string; tone: string } {
  if (type.kind === "class" && isThrowable(type)) return { letter: SYMBOLS.exception.utf, tone: "exception" };
  const specialized = kotlinKind(type);
  if (specialized) return { letter: specialized.letter, tone: type.kind };
  switch (type.kind) {
    case "interface": return { letter: "I", tone: "interface" };
    case "record": return { letter: "R", tone: "record" };
    case "enum": return { letter: "E", tone: "enum" };
    case "annotation": return { letter: "@", tone: "annotation" };
    case "object": return { letter: "O", tone: "object" };
    default: return { letter: "C", tone: "class" };
  }
}

/**
 * The navigator: one tree. Guides by group, then the module, whose heading leads to its overview, then every
 * package with its types, and every type with its nested types, each shown as `.Name` under its enclosing type.
 * Every branch folds. On the server, the branches on the current page's path are open and the rest are folded; the
 * script keeps a reader's own folding across pages (refreshNavigator in astro/client.ts) and the fold-all button
 * folds or opens them all. Without the script nothing is folded, so every row stays reachable. A row is one line
 * and truncates; its title carries the full name.
 */
export function Navigation() {
  const { site, theme, page, nav, outlined } = usePage();
  const sites = suites(theme, page);
  const build = buildPages(site.model);
  const tree = hasTree(site);
  const split = (nav === "split" || nav === "outline") && tree;
  const outline = nav === "outline" && tree;
  return (
    <nav className={css.sidebar} id="apidocs-nav" aria-label={build.length ? "Contents" : site.packages.length ? "Packages and types" : "Guides"} {...persistAttr(useVariant(), "apidocs-nav")}>
      {/* Shown only where the navigator is a drawer: there the top bar may have no room for the switcher. */}
      {sites.length > 0 && (
        <section className={`${css["nav-section"]} ${css["nav-suites"]}`}>
          <h2 className={css["nav-heading"]}><span>Documentation</span></h2>
          <ul className={css["nav-list"]}>
            {sites.map(entry => (
              <li key={entry.key}><a className={css["nav-row"]} href={entry.href} data-suite={entry.key} aria-current={entry.current ? "true" : undefined}><span className={css["nav-label"]}>{entry.label}</span></a></li>
            ))}
          </ul>
        </section>
      )}
      {tree && (outlined ? h("api-filter", null) : <NavFilter />)}
      {outline
        // Without the script, the way to every package and type is the overview, which lists them.
        ? <section className={css["nav-section"]} data-nav-filterable><a className={css["nav-row"]} href={relative(page, INDEX, ".html")}>{site.packages.length ? "All packages and types" : "All guides"}</a></section>
        : <NavTree prune={split} />}
      {build.length > 0 && <section className={css["nav-section"]}>
        <h2 className={css["nav-heading"]}><span>Build information</span></h2>
        <ul className={css["nav-list"]}>{build.map(item => <li className={css["nav-item"]} key={item}>
          <a className={css["nav-row"]} href={relative(page, item, ".html")} aria-current={page === item ? "page" : undefined}>
            <span className={css["nav-label"]}>{BUILD_PAGES[item]}</span>
          </a>
        </li>)}</ul>
      </section>}
      {/* The whole tree, shared by every page: it replaces the branches above, keeping which are open and current. */}
      {split && firstPaintScript(rootOf(page), NAV_SCRIPT)}
    </nav>
  );
}

/** The shared navigator's file under assets/: the whole tree, and the script that puts it in the page. */
export const NAV_SCRIPT = "nav.js";

/**
 * assets/nav.js: the whole tree as markup (links from the site's root), and the script that puts it in place of the
 * page's pruned copy. It runs where the page loads it, at the navigator's end, before the navigator is painted. The
 * rows the page marks as current or on its path (aria-current, data-open), and the branches it opens, are marked
 * the same in the whole tree. A classic script that assigns a global, as the search index is: a page opened from
 * file:// cannot fetch its neighbors.
 */
export function navScript(tree: string, outlined = false): string {
  const tail = outlined ? `${NAV_RESTORE}\n` : "";
  return `window.apidocsNav=${JSON.stringify(tree).replace(/</g, "\\u003c")};\n${NAV_TOP}\n${NAV_HYDRATE}\n${tail}`;
}

/** Whether the site has a navigator tree, and so an assets/nav.js. */
export function hasTree(site: Site): boolean {
  return site.packages.length > 0 || site.guides.length > 0;
}

const NAV_HYDRATE =
  '(function(){var n=document.getElementById("apidocs-nav"),h=window.apidocsNav;if(!n||!h)return;' +
  'var old=n.querySelectorAll("section[data-nav-filterable]");if(!old.length)return;' +
  'var r=document.documentElement.getAttribute("data-root")||"";if(r==="./")r="";' +
  'var d=document.createElement("div");d.innerHTML=h.replace(/ href="(?![a-z][a-z0-9+.-]*:|[/#])/gi,function(m){return m+r});' +
  // A row is known by its classes and where it leads: a group's row and its first guide's row share a link.
  'var k=function(a){return a.className+" "+a.href},marks={},open={},t;' +
  'Array.prototype.forEach.call(old,function(s){' +
  'Array.prototype.forEach.call(s.querySelectorAll("a[aria-current],a[data-open]"),function(a){marks[k(a)]=a});' +
  'Array.prototype.forEach.call(s.querySelectorAll(".nav-branch[data-path]"),function(b){open[b.getAttribute("data-nav-key")]=1})});' +
  // An outlined page has no tree of its own to copy marks from: its row is the one that leads to the page itself,
  // and the branches holding it are its path.
  'if(!Object.keys(marks).length){var here=location.href.replace(/[?#].*$/,""),hit=null;' +
  'Array.prototype.forEach.call(d.querySelectorAll("a[href]"),function(a){if(!hit&&a.href.replace(/[?#].*$/,"")===here&&!a.closest(".nav-index"))hit=a});' +
  'if(hit){hit.setAttribute("aria-current","page");for(var b=hit.closest(".nav-branch");b;b=b.parentElement&&b.parentElement.closest(".nav-branch")){' +
  'open[b.getAttribute("data-nav-key")]=1;var row=b.querySelector(".nav-branch-row>a");if(row)row.setAttribute("data-open","")}}}' +
  'Array.prototype.forEach.call(d.querySelectorAll("a"),function(a){var m=marks[k(a)];if(!m)return;' +
  'if(m.hasAttribute("aria-current"))a.setAttribute("aria-current",m.getAttribute("aria-current"));if(m.hasAttribute("data-open"))a.setAttribute("data-open","")});' +
  'Array.prototype.forEach.call(d.querySelectorAll(".nav-branch"),function(b){if(!open[b.getAttribute("data-nav-key")])return;' +
  'b.removeAttribute("data-folded");b.setAttribute("data-path","");t=b.querySelector(".nav-branch-row>button.nav-twisty");' +
  'if(t){t.setAttribute("aria-expanded","true");t.setAttribute("aria-label",t.getAttribute("aria-label").replace(/: unfold$/,": fold"))}});' +
  'while(d.firstChild)old[0].parentNode.insertBefore(d.firstChild,old[0]);Array.prototype.forEach.call(old,function(s){s.remove()})})();';

/**
 * The navigator's tree: guides by group, then the module with its packages and types. `shared` renders it for
 * assets/nav.js: links from the site's root, as from the overview, and no row current or open. `prune` renders the
 * page's own copy, for readers and crawlers without the script: the module's heading (the overview, which lists every
 * package) and indexes, the guides with a row per group, and the page's path (its package with its types, and the
 * current type's nested types); the other packages and the children of folded branches are left out.
 */
export function NavTree({ shared = false, prune = false }: { shared?: boolean; prune?: boolean }) {
  const { site, page: at } = usePage();
  // The shared tree links from the root, as the overview does, and marks nothing as current.
  const page = shared ? INDEX : at;
  const here = shared ? undefined : at;
  const guides = guideNav(site, page);
  if (shared) for (const group of guides.groups) for (const guide of group.guides) guide.current = false;
  const overview = relative(page, INDEX, ".html");
  return (
    <>
      {guides.groups.length > 0 && (
        <section className={`${css["nav-section"]} ${css["nav-guides"]}`} data-nav-filterable>
          <h2 className={css["nav-heading"]}>{site.packages.length > 0 ? <span>Guides</span> : <a href={overview} aria-current={here === INDEX ? "page" : undefined}>Guides</a>}</h2>
          <ul className={`${css["nav-list"]} ${css["nav-tree"]}`}>
            {guides.groups.map(group => <GuideBranch key={group.guides[0]!.id} group={group} prune={prune} />)}
          </ul>
        </section>
      )}
      {site.packages.length > 0 && (
        <PackageTree page={page} here={here} prune={prune} />
      )}
    </>
  );
}

function packagePath(site: Site, here?: string) {
  const chain = new Set<string>();
  if (here === undefined) return { chain, currentPkg: undefined };
  const current = currentType(site.types, here);
  const currentPkg = current ? site.types.get(current.id)!.pkg : site.packages.find(pkg => packagePage(pkg) === here);
  for (let t = current; t; t = t.enclosing ? site.types.get(t.enclosing)?.type : undefined) chain.add(t.id);
  return { chain, currentPkg };
}

function PackageTree({ page, here, prune }: { page: string; here?: string | undefined; prune: boolean }) {
  const { site } = usePage();
  const { currentPkg, chain } = packagePath(site, here);
  const prefix = sharedPrefix(site.packages.map(pkg => pkg.name));
  // The package named by the prefix, when there is one: the tree's root (dev.app, beside dev.app.spi).
  const root = prefix ? site.packages.find(pkg => pkg.name === prefix) : undefined;
  const indexes = navIndexes(site, page);
  const overview = relative(page, INDEX, ".html");
  const single = site.packages.length === 1;
  // Prune before collecting and sorting top-level types for every package on every page.
  const packages = prune ? (currentPkg ? [currentPkg] : [])
    : root ? [...site.packages.filter(pkg => pkg !== root), root] : site.packages;
  return (
    <section className={`${css["nav-section"]} ${css["nav-packages"]}`} data-nav-filterable>
      <h2 className={`${css["nav-heading"]} ${css["nav-module"]}`}>
        {/* The packages below show only what follows their shared prefix (".api"), so the heading shows that prefix,
            which they continue; without one, the module's name. A package that is the prefix itself is the tree's
            root: the heading is that package, leading to its page, and its types are the tree's top level. Else
            the heading leads to the module's overview. */}
        {root
          ? <a href={relative(page, packagePage(root), ".html")} aria-current={packagePage(root) === here ? "page" : undefined} title={root.name}>{prefix}</a>
          : <a href={overview} aria-current={here === INDEX ? "page" : undefined} title={`${site.model.module.name}: overview`}>{prefix || site.model.module.name}</a>}
        {indexes.length > 0 && (
          <span className={css["nav-index"]}>
            {indexes.map(entry => <a key={entry.page} href={entry.href} aria-current={here !== undefined && entry.current ? "page" : undefined}>{entry.label}</a>)}
          </span>
        )}
      </h2>
      <ul className={`${css["nav-list"]} ${css["nav-tree"]}`}>
        {/* The root's subpackages, then its types, as a folder lists folders before files. */}
        {packages.map(pkg => {
          const tops = sortedTypes((pkg.types ?? []).filter(t => !t.enclosing));
          const types = <NavTypes types={tops} pkg={pkg} chain={chain} page={page} here={here} prune={prune} />;
          if (single || pkg === root) return <li key={pkg.id} className={`${css["nav-item"]} ${css["nav-children-wrap"]}`}>{types}</li>;
          const rooted = !!prefix;
          const label = pkg.name ? (rooted ? pkg.name.slice(prefix.length + 1) : pkg.name) : "(default package)";
          return (
            <NavBranch key={pkg.id} id={`p:${pkg.id}`} open={pkg === currentPkg} prune={prune} label={pkg.name || label} empty={tops.length === 0}
              row={
                <a className={`${css["nav-row"]} ${css["nav-package"]}`} href={relative(page, packagePage(pkg), ".html")} title={pkg.name}
                  aria-current={packagePage(pkg) === here ? "page" : undefined} data-open={pkg === currentPkg ? "" : undefined}>
                  <span className={css["nav-label"]}>{rooted && <span className={css["nav-dot"]} aria-hidden="true">.</span>}{label}</span>
                  {tops.length > 0 && <span className={css["nav-count"]}>{tops.length}</span>}
                </a>
              }>
              {tops.length > 0 && <li className={`${css["nav-item"]} ${css["nav-children-wrap"]}`}>{types}</li>}
            </NavBranch>
          );
        })}
      </ul>
    </section>
  );
}

function GuideBranch({ group, prune }: { group: GuideGroup; prune: boolean }) {
  const { theme } = usePage();
  // A section's row leads to its first guide. When that guide is the section's own page (its index), it is
  // not listed again under the row; any other first guide keeps its own row.
  const [first, ...others] = group.guides;
  const overview = !!group.title && /(^|\/)index$/.test(first!.slug);
  const rest = overview ? others : group.guides;
  const rows = (group.title ? rest : group.guides).map(guide => (
    <li key={guide.id} className={css["nav-item"]}>
      <a className={css["nav-row"]} href={guide.href} title={guide.summary || guide.title} aria-current={guide.current ? "page" : undefined}>
        <span className={css.glyph} data-tone="guide" aria-hidden="true">{guideIcon(theme, guide.slug, SYMBOLS.guide.utf)}</span>
        <span className={css["nav-label"]}>{guide.label}</span>
      </a>
    </li>
  ));
  if (!group.title) return <>{rows}</>;
  const open = group.guides.some(guide => guide.current);
  return (
    <NavBranch id={`g:${group.title}`} open={open} prune={prune} label={group.title} empty={rest.length === 0}
      row={<a className={`${css["nav-row"]} ${css["nav-group-row"]}`} href={first!.href} title={first!.summary || group.title}
        aria-current={overview && first!.current ? "page" : undefined}>
        {theme.guideIcons && <span className={css.glyph} data-tone="guide" aria-hidden="true">{guideIcon(theme, first!.slug, SYMBOLS.guide.utf)}</span>}
        <span className={css["nav-label"]}>{group.title}</span></a>}>
      {rows}
    </NavBranch>
  );
}

/**
 * A branch of the navigator's tree: a twisty button that folds it, its row, and its children. `open` is the
 * server's choice: open along the current page's path. `id` names the branch across pages, so the script can keep a
 * reader's folding. The children's list is the twisty's controlled region.
 */
function NavBranch({ id, open, prune, label, row, empty: none, children }: { id: string; open: boolean; prune?: boolean; label: string; row: ComponentChildren; empty?: boolean; children: ComponentChildren }) {
  const region = `nav-${id.replace(/[^A-Za-z0-9_-]+/g, "-")}`;
  // A pruned branch that is folded has no children in the page: assets/nav.js brings them, with its twisty.
  const empty = none || (prune && !open);
  return (
    <li className={`${css["nav-item"]} ${css["nav-branch"]}`} data-nav-key={id} data-folded={open ? undefined : ""} data-path={open ? "" : undefined}>
      <div className={css["nav-branch-row"]}>
        {empty
          // A pruned branch's twisty holds its place for the script, which brings the real one; without the script,
          // it goes like every other twisty.
          ? <span className={css["nav-twisty"]} aria-hidden="true" data-js-only={none ? undefined : true} />
          : (
            <button type="button" className={css["nav-twisty"]} data-js-only aria-expanded={open ? "true" : "false"} aria-controls={region} aria-label={`${label}: ${open ? "fold" : "unfold"}`}>
            </button>
          )}
        {row}
      </div>
      {!empty && <ul className={`${css["nav-list"]} ${css["nav-children"]}`} id={region}>{children}</ul>}
    </li>
  );
}

/** Types by name, as a reader scans them: the kind glyph beside each name says what it is. */
function sortedTypes(types: Type[]): Type[] {
  return [...types].sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** One of the module's index pages, as the navigator lists it. */
export interface NavIndex {
  page: string;
  label: string;
  href: string;
  current: boolean;
}

/**
 * The module's index pages that hold what the overview does not: the A to Z index of every declaration and the
 * deprecated list. The overview itself is the module's heading, and it lists the packages and their types, so the
 * separate package and type lists are not in the navigator. A guides-only site has none.
 */
export function navIndexes(site: Site, page: string): NavIndex[] {
  const entries = indexPages(site).filter(entry => entry.page !== PACKAGES_PAGE && entry.page !== TYPES_PAGE);
  return entries.map(entry => ({ ...entry, href: relative(page, entry.page, ".html"), current: entry.page === page }));
}

function NavTypes({ types, pkg, chain, page, here, prune, depth = 0 }: { types: Type[]; pkg: Package; chain: Set<string>; page: string; here?: string | undefined; prune: boolean; depth?: number }) {
  const { site } = usePage();
  const mixed = (site.model.module.languages ?? []).length > 1;
  return (
    <ul className={css["nav-list"]} data-depth={depth || undefined}>
      {types.map(type => {
        const target = typePage(pkg, type);
        const nested = sortedTypes(site.types.get(type.id)!.nested);
        const simple = type.name.split(".").pop()!;
        const row = (
          <a className={`${css["nav-row"]} ${css["nav-type"]}`} href={relative(page, target, ".html")} title={`${type.name} (${type.kind})`}
            aria-current={target === here ? "page" : undefined} data-open={chain.has(type.id) ? "" : undefined}>
            <KindGlyph type={type} />
            {/* A nested type reads as a member of its enclosing type's name: ".Inner" under "Outer". */}
            <span className={css["nav-label"]}>{depth > 0 && <span className={css["nav-dot"]} aria-hidden="true">.</span>}{simple}</span>
            {mixed && <LanguageMark language={type.language} />}
          </a>
        );
        if (nested.length === 0) return <li key={type.id} className={css["nav-item"]}>{row}</li>;
        return (
          <NavBranch key={type.id} id={`t:${type.id}`} open={chain.has(type.id)} prune={prune} label={type.name} row={row}>
            <li className={`${css["nav-item"]} ${css["nav-children-wrap"]}`}><NavTypes types={nested} pkg={pkg} chain={chain} page={page} here={here} prune={prune} depth={depth + 1} /></li>
          </NavBranch>
        );
      })}
    </ul>
  );
}

function currentType(types: Map<string, { type: Type; page: string }>, page: string): Type | undefined {
  for (const entry of types.values()) if (entry.page === page) return entry.type;
  return undefined;
}

/**
 * A theme link from a page: an absolute URL or a path from the server's root ("/docs/") as given, and a relative
 * URL resolved from the site's root, so it works from a page at any depth.
 */
export function hrefFor(page: string, url: string): string {
  return isAbsolute(url) || url.startsWith("/") ? url : relative(page, url, "");
}
