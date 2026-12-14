# Phase 6b — a plot with text and selection

Open **Software Engineering → Surfaces → Plot replay → Build Phases** in
Storybook. Select a bar, use the linked rows, or focus a radio and press the
arrow keys. Switch between English and Arabic and between light and dark
plots. Storybook displays **recorded** frames. The offline demo runs the
same host with **live Wasm** replay.

![Build phases in light mode](../../apps/storybook/public/plot/en-light-parse.png)
![Build phases in Arabic in dark mode](../../apps/storybook/public/plot/ar-dark-resolve.png)

## Run locally

Use the [meter prerequisites](README.md#reproduce) and run from the repo root.

```sh
bun run test:plot
# Include CPU Tern 0.9.26 and ARM64 under qemu-aarch64
bun run test:plot --arm --tern
```

Open `apps/storybook/test-results/plot/plot.html` directly. The file
contains the plot host, the module and all twelve command lists. CI uploads
it with the positioned runs and comparison report as `plot-replay`.
Use `--record --arm --tern` only when intentionally reviewing new shared
references. Check the changes to the twelve PNGs and [layout hashes](plot.json),
then rerun without recording.

## Where host and renderer meet

- The [benchmark story](../../packages/ui/src/stories/BenchmarkComparison.stories.tsx)
  and plot use the same Build Phases fixture and zero-based comparison scale.
  Parse, resolve and emit each have a stable ID and a full-row hit region.
- [Scene construction](../../apps/storybook/scripts/plot/scene.mjs) resolves
  colors, positions, logical time, text direction and glyphs before replay.
  It reads the canonical full glyph and wordmark paths directly. Instrument
  Sans and Noto Sans Arabic come from the locked token dependencies. Fontkit
  shapes separate directional runs. Arabic layout mirrors the plot while
  the wordmark and Latin measurements retain their orientation. A missing
  face or glyph rejects the scene. The layout manifest pins both font
  digests and each frame's positioned glyphs and commands.
- The optional Rust `paths` feature replays filled contours with tiny-skia.
  Each PL01 list has a four-byte magic, u16 width, height and fill count.
  Each fill has four RGBA bytes, a u16 command count and absolute M, L, Q,
  C or Z commands. Each coordinate is a signed i32 in 1/256 pixel units.
  All integers are little endian. Contours must close. Reject incomplete,
  unknown and trailing data. Inputs are limited to 256 KiB, 512 fills and
  1,024 px per side. The host copies pixels out before the next draw.
- [The browser host](../../apps/storybook/stories/PlotSurface.tsx) owns
  focus, input and selection. The plot is decorative in the accessibility
  tree. A transparent label over each row targets its native radio, and
  that radio is the single source of selection events. The exact values
  remain selectable HTML and form the radio description. The list works
  even when individual marks are too small to select reliably.

## Evidence and limits

All 50 comparisons in the full Linux run matched byte for byte. Each of
three selections × two directions × two themes has one 640 × 352 opaque
RGBA reference. Counts include the entire region, including its corners.

| Comparison | Frames | Result |
| --- | ---: | --- |
| Linux x86-64 native replay | 12 | Exact |
| Linux ARM64 replay under QEMU | 12 | Exact |
| Chromium Wasm output via lossless canvas PNG | 12 | Exact |
| Final Chromium crop at 1× | 12 | Exact |
| Final Tern image crops at device resolution | 2 | Exact |

The Tern samples are English light/parse and Arabic dark/resolve. They use
shared PNGs with a guard band. CI runs the 36 native x86-64 and Chromium
comparisons. The report identifies the first pixel divergence and writes
changed-pixel masks and inclusive bounds. A deliberate rounded clip must
break parity. The narrow viewport check verifies selection and fit only.

The runner checks a deterministic halfway frame and reduced-motion resolution
to the final commands. Interaction changes are immediate. It verifies
single selection events, focus and names/descriptions in Chromium's
accessibility tree. Physical screen readers, device GPUs, mobile hosts,
independent font shaping and general mixed-direction paragraphs remain
untested. A plot compiled this way has a fixed set of frames. It cannot
accept arbitrary measurements or reflow text at runtime.

The offline file measured approximately 1.37 MB including all twelve lists,
React and a 398,642-byte Wasm binary. The reference images and demo stay
outside production components. Before adopting this path, measure how much
a shared resource table saves over repeating the logo and glyph outlines,
and compare a real desktop window against the same references.
