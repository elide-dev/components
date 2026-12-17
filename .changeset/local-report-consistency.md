---
"@elide-dev/components": minor
"@elide-dev/tokens": patch
"@elide-dev/elements": minor
"@elide-dev/apidocs": patch
---

Bring every local-report view into one visual language.

- **Colour:** release comparison, analysis findings, source inspector, benchmark race, benchmark regression, metric readout and trend detail now colour status with the signal inks, so colour-vision settings apply to them outside the control-room environment too. Source inspector colours coverage lines from the coverage range. A failed assertion is amber and only an error is red.
- **Type and shape:** detail text uses the evidence scale, with nothing below 12 px. Corners use the dense radius. Headline figures are no longer bold, and titles are medium weight.
- **Units:** values hold their unit close and quiet through a shared `Quantity` and `Measure` rendering, with a hair space instead of a full space. Millisecond durations are localized in the trace waterfall and test history.
- **Outcomes:** the coverage gate uses the shared outcome mark. Test grid filter chips keep their label and count apart, and a selected cell shows a thin violet ring. A running test shows a glyph when motion is reduced, and failed and errored progress segments are hatched so they read in greyscale. Expected and actual values wrap instead of truncating, and name themselves for assistive technology.
- **Traces:** function names are plain foreground instead of the code-block function colour.
- **Empty states:** benchmark comparison, trace waterfall and the flame graph show one quiet "No data" line, and an empty sparkline shows a dash.
- **Accessibility review:** coverage keeps changing colour above the gate, so 90% and 100% read apart, and missed-line bars fade to neutral as a file meets the gate instead of turning green. Errored progress segments are cross-hatched so they differ from failed ones in greyscale, and the errored tint is stronger in dark mode. In a diff, the expected value recedes and its differences are underlined, while the actual value keeps the amber highlight. The trace waterfall uses one hue deepening with nesting, one-line rows, compact chevrons, a violet selection ring and a marker for spans outside the window. The flame graph's total is no longer bold and self time has a visible ramp. Benchmark comparison shows units on both sides of the arrow, a thin gap before word units such as "files/s", and a dash for a missing baseline. Selected coverage tiles and rows use a violet ring.
- **Fixes:** overlays close again inside a `scroll-quiet` region, Arabic text uses Noto Sans Arabic, and `CopyCommand` highlights only with an already-loaded highlighter, so it no longer pulls in Shiki. Internal parts (`CoverageMeterHeader`, `Disclosure`, `Disclose`, `Quantity`, and doclet internals) are no longer exported. `quantityParts` and `coverageTier` are exported from their own modules. `<api-member>` gains deprecation, since, see-also, upstream, language and type-link properties, and `<docs-catalog-switcher>` marks the current version and module.
- **Focus:** controls in the history matrix, trace waterfall, release comparison and benchmark race show focus rings.

`@elide-dev/tokens`: colour-vision settings now carry into a nested `.dark` or `[data-theme]` region instead of being reset by it.

`@elide-dev/apidocs`: Astro sites bundle the Elide preset's Inter and Instrument Sans files, as they already did JetBrains Mono.
