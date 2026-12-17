---
"@elide-dev/components": minor
---

Redesign `CoverageTreemap` for release gates and dashboards. Coverage runs red, amber and green from the theme's `--coverage-low`, `--coverage-partial` and `--coverage-met`. Each `data-eld-color-vision` setting brings its own set, and the red-green sets blend straight across so they never pass through green. `thresholds` now sets where the color turns. Its `high` value is the gate: the header reports ✓ or ✕ against it, and the legend marks it.

Percentages round down to one decimal, so a file just short of a gate never reads as meeting it, and only complete coverage reads as 100%.

The map nests file tiles inside their folders and sits beside the ranked list on wide containers, at the list's height. Files are 2px apart and folders 4px. The new `labels` prop takes `auto` (the default), `all`, `files` or `none`. `auto` draws folder and file labels, file labels only, or boxes alone, depending on the map's measured size.

Hovering or focusing a tile shows a card: exact counts, missed lines, the file's rank, its share of all missed lines, total coverage if it were covered, and its folder. A folder's card shows its least covered file. The card sits on the side away from its folder, so the neighbors a reader compares next stay in view. Each tile's accessible name carries the same facts. Shift+click or Shift+Enter on a tile opens its folder.

The new `size` prop sets what tile area stands for: `lines` (the default) or `missed`. List rows show the full path, a bar of missed lines relative to the worst file, the missed count and the covered share. Files with no data or nothing to measure are listed by kind under the list, with "Coverage unavailable" in amber.

The contract gains `CoverageTreemapProps.labels` and `CoverageTreemapProps.size`.
