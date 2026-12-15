/**
 * The static site's client bundle (assets/apidocs.js): the behaviors in behaviors.tsx over prerendered pages,
 * started once per page load. Classic script, no modules, no fetch: the search index is a script that assigns
 * window.apidocsSearch, loaded on first use. Astro pages use src/astro/client.ts instead.
 */
import { leaving, loadIndex, navigatorScroll, pageBehaviors, searchBox, siteRoot } from "./behaviors";
import { hoverCards } from "./cards";
import { fitGlyphs } from "./glyphs";
import { installDocsTools } from "./webmcp";
import { SPECULATION } from "../speculation";

/** An outlined page leaves its speculation rules to this script: prerender the site's pages on hover, when served. */
function speculation() {
  if (location.protocol === "file:" || document.querySelector('script[type="speculationrules"]')) return;
  if (!(HTMLScriptElement as unknown as { supports?: (t: string) => boolean }).supports?.("speculationrules")) return;
  const rules = document.createElement("script");
  rules.type = "speculationrules";
  rules.textContent = SPECULATION;
  document.head.append(rules);
}

function start() {
  document.documentElement.dataset["js"] = "";
  speculation();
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
