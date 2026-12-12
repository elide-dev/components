/**
 * The static site's client bundle (assets/apidocs.js): the behaviors in behaviors.tsx over prerendered pages,
 * started once per page load. Classic script, no modules, no fetch: the search index is a script that assigns
 * window.apidocsSearch, loaded on first use. Astro pages use src/astro/client.ts instead.
 */
import { leaving, loadIndex, navigatorScroll, pageBehaviors, searchBox, siteRoot } from "./behaviors";
import { hoverCards } from "./cards";
import { fitGlyphs } from "./glyphs";
import { installDocsTools } from "./webmcp";

function start() {
  document.documentElement.dataset.js = "";
  pageBehaviors();
  searchBox();
  installDocsTools(loadIndex, siteRoot());
  hoverCards(loadIndex, siteRoot());
  fitGlyphs();
  navigatorScroll();
  leaving();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
