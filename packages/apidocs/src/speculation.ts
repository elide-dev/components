/** Pages of this site only: relative links to .html files. Other sites are never preloaded. */
export const SPECULATION = JSON.stringify({
  prerender: [{ where: { selector_matches: "a[href$='.html']:not([href*='://'], [data-no-prerender]), a[href*='.html#']:not([href*='://'], [data-no-prerender])" }, eagerness: "moderate" }],
});
