# Phase 6a — drawing one coverage meter

The artwork for `resolve.ts/coverage` can match across these hosts when
they use the same software rasterizer and place the finished image on the
device pixel grid. The production meter, keyboard targets, source action
and accessible text remain host-owned. This probe ships no renderer to
the component catalog.

## Results

The [original probe](https://github.com/elide-dev/components/issues/77#experiment-appendix)
compares Tern's meter and a CSS meter. Both show 63 of 75 lines (84%) on a
70 × 8 logical track. At 2× the square control differed at **0 of 2,240**
pixels. Rounded ends with radius 4 differed at **76 of 2,240**. The result
alone cannot identify the cause. The mask below marks changed pixels in pink.

| Chromium | Tern | Difference |
| --- | --- | --- |
| ![CSS](../../apps/storybook/public/meter/web-r4.png) | ![Tern](../../apps/storybook/public/meter/tern-r4.png) | ![Changed edges](../../apps/storybook/public/meter/diff-r4.png) |

[Shared reference](../../apps/storybook/public/meter/meters.png) ·
[resolved commands](reference/layout.json) · [measured pixel counts](results.json)

| Stage | Compared against the same reference | Differing pixels |
| --- | --- | ---: |
| Transparent raster | Linux x86-64, Linux ARM64 under QEMU and Chromium Wasm, 8 buffers each | 0 |
| Shared PNG | Tern and Chromium, 16 regions each | 0 |
| Local replay | Native Rust → Tern and browser Wasm → Chromium, 16 regions each | 0 |
| Placement control | Shift the finished PNG right by half a device pixel in Chromium | 1,005 |

Each column of the reference shows one design. Within each background,
rows are 1×, 1.25×, 2× and 2× with a 0.25 logical pixel offset on both axes.
The offset is resolved **before** rasterization. The placement control
applies a CSS transform **after** rasterization. Fractional geometry can
be repeatable even when resampling an already rendered image changes it.

This is a recorded CPU comparison on Linux x86-64. ARM64 is emulated and
tested only through the raw buffer stage. The PNGs are composed at device
resolution before presentation. Both hosts use a 2× viewport to present
one source pixel per physical pixel. The scale matrix changes the raster
inputs, not the operating system's display scale. This does not certify
host alpha blending, GPU paths, physical displays or mobile devices.

## Reproduce

Use the workspace tools, rustup and the locked Chromium shell.

```sh
bun install --frozen-lockfile
rustup toolchain install stable --profile minimal --target wasm32-unknown-unknown
bun apps/storybook/node_modules/playwright/cli.js install chromium --only-shell
bun run test:meter
```

CI runs this subset on Linux. It checks native and Wasm replay, Chromium
presentation, the placement control and Chromium's independent baseline
against pinned Tern crops. Download the `meter-pixels` artifact or inspect
`apps/storybook/test-results/meter/report.json` and the adjacent PNGs.
Each changed region has a mask and inclusive pixel bounds. Expected
baseline differences and the deliberately shifted control are separate
from the first failed comparison.

For the full matrix install Tern 0.9.26 (6a1aeb9) and qemu-aarch64 on PATH.

```sh
rustup target add --toolchain stable aarch64-unknown-linux-musl
bun run test:meter --arm --tern
```

The two flags are independent. The [Tern adapter](../../apps/storybook/scripts/meter/tern.mjs)
uses the pinned layout selectors and [Tern image blobs](https://docs.stencil.so/tern/elements/data.html#image).
A second paint allows image decode to complete. Guard bands keep outer
image decoration outside the measured region. The probe verifies layout
size and origin, then checks every pixel of each designated crop. The two
independent baselines retain the original neutral row background.

Use `--record --arm --tern` only for intentional reference changes.
Inspect the resulting images and layout diff. Rerun without `--record`
before accepting them. Reviewed captures are also available under
**Software Engineering → Surfaces → Coverage → Surfaces → Reference / Diff**.

## Drawing boundary

The fixture resolves the measurement with code-core. The renderer receives
a 40-byte display list, independent of the durable model contracts.
`MT01` and two little-endian u16 viewport dimensions precede two ordered
16-byte rounded fills. Each contains opcode 1, a reserved zero, x, y,
width, height and radius as unsigned little-endian 1/256 device pixels,
then straight RGBA8. Positive coordinates round to nearest with ties up.
The caller owns the part ID. An unsupported command or invalid geometry
rejects the entire list.

Both targets use tiny-skia 0.12.0 without its SIMD feature. Raw references
are row-major premultiplied RGBA8. For each opaque background the harness
adds the premultiplied channel to the nearest integer of the background
channel times (255 − alpha) / 255. The light and dark backgrounds are
#f8f8f8 and #18181b. The shared-pixels path presents the reference.
The shared-commands path presents each target's own raster after the same
composition and lossless PNG encoding. The Wasm adapter retains one input
and one output per instance. Copy the output before drawing again.

The standalone raster module measured 396,726 bytes (117,556 gzip) before
bindings. Exact edges here do not justify shipping that cost for a meter.
Next test richer paths, multilingual labels and interactive plot marks
before selecting an engine or broadening the drawing boundary.
