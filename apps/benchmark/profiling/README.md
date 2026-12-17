# Production consumer performance

Run from the repository root with the pinned Node and Bun versions and a frozen install.

```sh
node apps/benchmark/node_modules/playwright/cli.js install chromium --only-shell
bun run perf --primitives  # Tier 1 browser cases, per-family JS and public CSS
bun run perf               # Also run the page scenarios and larger bundles
bun run build --filter=@elide-dev/components && bun run --cwd apps/benchmark perf:ssr  # SSR smoke test
bun run --cwd apps/benchmark perf:ssr:allocations  # After building the SSR fixtures
```

The [performance workflow](../../../.github/workflows/performance.yml) runs this on
every push to main, on PRs whose changes [triage](../../../.github/triage.yml) routes to it
(label a PR `ci:full` to force it), and on manual dispatch. The browser build and measurement
step and the parallel SSR memory job each have a five-minute limit. Browser
setup, artifact transfer and CodSpeed walltime publication run separately.
The summary records the time spent in the runner after the initial Turbo
build. The job compares with the most recent main push that kept a report. The first run establishes a baseline. Download
`component-performance` for the Markdown summary and full `report.json` (90 days).
To compare locally, point `PERF_BASELINE` at an absolute path to an earlier report.
Results go to `apps/benchmark/.profiles/`. Set `PERF_ROUNDS=1` for a smoke test.
Keep seven rounds for comparisons.

Run `bun run perf:models` separately for the [TypeScript, native Rust
and Wasm experiment](../../../experiments/model-port/README.md). It has
additional Rust and Linux prerequisites.

## Chromium gates

The performance workflow runs each gate in sequence on the benchmark host
and publishes three independent checks. Reproduce each on
a quiet host with the pinned browser installed.

```sh
bun run perf:gate rendering
bun run perf:gate animation
bun run perf:gate jit
node --test apps/benchmark/profiling/gate-metrics.test.mjs
```

Each command builds the fixtures. See `apps/benchmark/.profiles/<mode>/report.json`
for the revision, hardware, Chromium version and samples. The `chromium-gates`
artifact includes compressed Chrome traces for out-of-budget samples for 14 days.
Inspect them in DevTools Performance. The broader CodSpeed comparisons below
remain informational.

**Chromium rendering** and **Chromium animation smoothness** enable motion,
warm each workload once, then require at least four of seven rounds to meet
all budgets for each workload. This limits the effect of isolated scheduling
noise. Missing signals and broken interactions fail the job immediately.

- At 1440 × 1000, move across the line chart, scroll the handbook, navigate 90 commands and play
  the first second of the terminal recording alongside highlighted code.
- At 390 × 640, open and close Dialog, Sheet, Popover, AnchoredPopover,
  DropdownMenu, Tooltip and NavigationMenu. Both transitions must start,
  complete and reach the expected state. Full-size overlays are outside this budget.
- Rendering requires p95 at most 8 ms for complete main-thread
  `AnimationFrame::Render` slices. The remaining 60 Hz frame time is shared
  with other browser work.
- Animation requires 99% of the 60 Hz target cadence, at most 1% missed
  refreshes by callback gaps and at most 1% dropped compositor frames by
  sequence ID. No consecutive misses, long animation frames or animation
  callbacks during 250 ms of settled idle time are allowed. The untraced
  callback and long-frame pass runs separately from compositor tracing.
  Continuous scroll and chart motion must also draw at least 99% of their
  180 and 119 expected updates. The terminal updates only when content changes
  and transitions include settling time, so neither needs a draw on every tick.

These headless checks identify regressions in the tested workloads. Confirm
physical presentation and GPU performance separately on reference devices.

**Chromium V8 optimization** runs each shipped code-core workload in a
fresh renderer. The drivers exercise playback with the frame clock and channel,
API catalog ranking and glyph lookup, terminal writes and snapshots, test and
coverage reports, and journal replay. Each runs 24 warmup batches that must show
optimization activity. Each of seven measured batches must complete its work
with zero `V8.DeoptimizeCode` events on the marked renderer thread. A deliberate
shape change after measurement must produce a deopt. Chromium supplies no
function identity on these events. The test includes the driver and excludes
React and third-party scripts. It makes no claim about JIT behavior outside
these measured paths.

## Catalog coverage

Run `bun run perf:catalog` after installing Chromium. Add a representative
story to `src/catalog-stories.json` or compose a fixture in `src/catalog.tsx`
for each new public component. The production build uses story arguments and
loaders without Storybook decorators or play functions. The driver traverses
committed React fibers by export identity and checks upgraded Lit elements after
their first update. An import alone cannot satisfy the catalog check.

The `measure` job saves `catalog.json` in the Chromium artifact. Each workload
warms once before seven mount, six-update and unmount cycles. Chromium runs with
reduced motion here to isolate lifecycle work. At least four cycles must deliver
every update interval within 1% of the 60 Hz period. Full motion and compositor
checks run separately on the workloads listed above. The post-GC unmounted DOM,
document and listener counts cannot grow. Allow up to 768 KiB of retained JS
heap for warmed caches per workload. Measure sampled JS allocations separately
with a 1 KiB interval, including collected objects. This estimate excludes native
and GPU memory.

`catalog-limits.json` sets per-fixture CPU, mounted heap growth and allocation
ceilings. The initial limits use p75 CPU and heap from the production catalog
run, with the greater of 15% or a noise allowance (12 ms CPU, 128 KiB heap,
192 KiB sampled allocations), rounded up to 4 ms, 64 KiB and 128 KiB respectively.
`interaction-limits.json` covers the 19 interaction scenarios from `bun run perf`
and the 16 SSR fixtures. Run `cd apps/benchmark && node profiling/budgets.mjs`
after the full profile. Interaction limits use main run 49642350897 with the
greater of 15% or 6 ms CPU, 256 KiB heap and 128 KiB heap growth. Primitive
unmounts permit 512 KiB heap growth and no additional DOM nodes, listeners or
documents. Server renders use a p75 ceiling based on the warmed Node allocation
run with 15% or 4 KiB headroom. Review new baseline evidence before changing
limits. Missing samples, fixtures or limits fail CI.

## Consumer sizes

Each [shipped Tier 1 family](../src/primitive-names.ts) gets its own minified
Vite production build from its public `@elide-dev/components/components/*` entry. This
includes all exports in the family, such as DialogTrigger and DialogContent
for Dialog. Each [additional entry](./consumers) also builds in isolation. The JS
entries retain their named exports and externalize React, React DOM and their
subpaths. The handbook includes the framework and its own application styles.

| Entry | What ships |
| --- | --- |
| core | Badge, Button, Callout, CopyCommand, Separator and Switch |
| charts | Area, bar, line and pie charts plus Sparkline |
| docs | CodeBlock, CommandPalette, TableOfContents and Terminal |
| all | All runtime exports of `@elide-dev/components`, built for both ES2022 and ESNext |
| styles | Compiled `@elide-dev/components/styles.css` including tokens and Tailwind utilities |
| platform, code-surface | Independent public CSS imports, already included in styles |
| handbook | [Production hydration entry](../src/performance.tsx) including React and CSS |

ES2022 is the default target. Each JS response is counted once per build.
Initial JS follows static imports transitively. Async JS is the sum of remaining
chunks across all possible lazy paths. Compression is per file. CSS is separate
and non-code assets such as fonts have their own raw `assetBytes` count. These
profiles overlap, so avoid adding rows across builds. Codecov receives each
build under a distinct `ui-*` bundle name when CI has `CODECOV_TOKEN`. Local and
secretless builds exercise the plugin in dry-run mode.

## Chromium workloads

Playwright serves the production build at 1440 × 1000. Each [primitive
workload](../src/primitives.tsx) uses a fresh page with reduced motion. A
round mounts the control and changes state three times, allowing four frames
per state. The fixture checks each state and unmounts between rounds. CPU and
heap measurements cover mount through the final active state. Four unreported
warmup rounds precede seven measured rounds and five separate trace rounds.

| Primitive | Work per round |
| --- | --- |
| Button, Badge, Separator | Update 32 copies of one primitive. Change variant and disabled state, status and dot, or orientation. |
| Switch, Accordion, Tabs | Click to change checked state, expansion or selected panel. |
| NativeSelect | Change the selected value among 24 options. |
| ScrollArea | Scroll between the beginning and end region of 160 rows. |
| Select, Tooltip, Popover, AnchoredPopover, DropdownMenu, NavigationMenu, Dialog, Sheet | Open, close and reopen via controlled props. Check the portaled content after each change. |

The full run also covers the existing page scenarios. The scroll driver traverses
80 sections, command navigation moves through 90 of 250 commands and selects
the highlighted item, and the line chart receives 120 pointer moves across three
series. Each workload checks its final UI state. A first pass warms the browser.
Each subsequent pass navigates afresh and waits for fonts and two frames.

| Signal | Measurement window |
| --- | --- |
| Render phase | Five traces per primitive and three per page scenario. The start mark precedes mount. Sum complete Chromium `AnimationFrame::Render` slices on the marked renderer thread within each trace. |
| Frame interval | Time between consecutive animation callbacks in the interaction loop. The summary reports p95 and the fraction over 25 ms. |
| CPU and tasks | Chromium main-thread `ThreadTime` and `TaskDuration` deltas over the entire driver, including palette open and close. Script, style and layout overlap task time. |
| Instructions | Linux `perf stat` counts retired user-mode instructions on that renderer thread across the driver and metric reads. A short trace locates its TID before measurement. |
| Memory | JS heap after forced GC and change from pre-driver GC. The raw report also records DOM node and listener changes. |

### Comparing interactions

The [CodSpeed walltime integration](./codspeed.mjs) publishes two sets of
durations per scenario. Each sample covers an entire interaction loop.
CodSpeed can compare the fastest sample, so treating individual frames as
rounds would let a single idle frame determine the result.

- **Render total** sums render phase durations in one trace. Each primitive
  trace includes all 16 phases from mount through the final state. The page
  drivers include settling frames. An incomplete trace gets one retry.
- **Frame span** sums the animation callback intervals in one untraced loop.
  It includes waits for the next refresh and grows when frames are missed.
  It excludes any setup and teardown outside the interval loop.

Report version 2 preserves the individual `renderMs` slices and frame intervals
and adds `renderTotalsMs` per trace. The summary gives the median render total
and p95 phase and frame times. Version 1 reports still supply size baselines.
The new CodSpeed series include platform, CPU model and Chromium version.
A new environment needs a main run before timings can be compared.

The repository must be connected to CodSpeed. CPU, instruction counts and
browser memory keep their native units in GitHub Actions. On main and
same-repository PRs, `COMPONENT_PERF_RUNNER` selects the Chromium runner
(currently `linux-amd64-hwbench`, with `linux-amd64-bench` as the workflow
fallback). Fork PRs and manual runs on other refs use GitHub-hosted runners.

Instruction counts require Linux `perf`, hardware counters and permission
to profile the renderer. Missing counters produce `n/a`. Check instruction
spread before interpreting small changes.
JIT tiering, garbage collection and coalesced input can change the work per run.

Browser deltas require matching CPU model, platform, Chromium version and round
count. Bump the report version when changing workloads or metric definitions.
The relative deltas are informational. Render phases and callback intervals exclude
parts of the display pipeline. Heap changes can include one-time caches.
For performance decisions follow the [acceptance contract](../../../docs/performance-gates.md)
and reproduce on a quiet host with the same browser and hardware.

## Memory

**Chromium retention.** The first heap table measures the mounted state. The
retention table compares an empty React root after warmup with the empty root
after the last measured round. Each reset removes the component tree, clears
timing marks and waits two frames. We force GC before reading the JS heap,
DOM node, event listener and document counters. The JSON field
`browser.results.<primitive>.unmounted` includes the baseline and every
subsequent checkpoint, eight entries at the default seven rounds. Check the
sequence for sustained growth. Delayed cleanup, caches and JIT activity can
move the endpoints even with no leak.

**Server rendering.** The [Tinybench suite](./ssr.mjs) renders the initial
state of each [shared fixture](../src/primitive-fixtures.tsx) 128 times per
benchmark with production React on Node. Each render builds fresh elements
and discards the HTML. Closed overlays primarily exercise their triggers.
Compare the same primitive across commits since the fixture sizes differ.
Longer batches reduce the effect of occasional allocator activity. Each
series includes the batch size, OS, architecture, CPU model and Node version.
The first main run establishes a fresh baseline for each environment.

[CodSpeed memory](https://codspeed.io/docs/instruments/memory/index) tracks
native allocations and peak resident memory in the Node process. V8 can
reuse allocated pages across many JS objects. Browser interactions, portals
and teardown are covered by Chromium.

The CodSpeed process and local `perf:ssr` smoke test use V8's `--minor-ms`
flag. It selects mark-sweep for the young generation to avoid variable
native allocations from copying live objects during scavenges. Treat the
numbers as comparisons under this collector. Production servers can have
different peaks. Recheck the flag and repeatability on Node upgrades.
The smoke test runs without kernel instrumentation or uploads.

The SSR job summary also reports V8 bytes allocated per render. A separate
Node process uses the default young-generation collector and reads
[V8's cumulative allocation counter](https://nodejs.org/api/v8.html#v8getheapstatistics)
before and after each batch. It warms up once, collects garbage before
each sample, and reports the median and range of seven batches of 512 renders.
Fixed seeds, a fixed 32 MiB semi-space and disabled optimizing compilation
reduce changes in GC and JIT behavior between runs. Use this to cross-check
a CodSpeed peak change. A stable allocation rate can coexist with a higher
peak if objects stay live longer.

On main and same-repository PRs the SSR job uses `linux-amd64-ssrbench`.
This VM has its own kernel and a separate set of physical cores from the
Chromium VM. The memory instrument temporarily changes swap and huge page
settings inside the guest. Fork PRs and manual runs on other refs use
GitHub-hosted runners.

When investigating an alert, check the hardware and batch size first. Repeat
the same commit on the same runner to estimate run-to-run variation. Compare
the range divided by the median for each primitive separately. A concurrent
job on the same physical cores can change render times even if retired
instruction counts barely move.

## Manual rendering profiles

Use the production `/performance.html` fixture to compare changes through the
official [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp).
It contains 80 document sections and 250 commands. Keep the browser version,
viewport, CPU throttle, and machine conditions consistent across revisions.

From the repository root, build the benchmark and its dependencies, then serve it:

```sh
bun run build --filter=@elide-dev/benchmark...
bun --cwd apps/benchmark --bun run preview --port 4173
```

Create `apps/benchmark/.profiles` for local trace files; this directory is ignored
by Git. Open `http://127.0.0.1:4173/performance.html` with MCP. Use the returned
page ID wherever the server's tool schema requests one.

1. Call `emulate` with `cpuThrottlingRate: 4` and `viewport: "1440x1000x1"` in
   the same call. Keep other emulation settings consistent; this tool replaces
   prior settings on each call.
2. Call `performance_start_trace` with `reload: true` and `autoStop: false`.
3. Call `evaluate_script` with `waitForStableDom: false` and this function:

   ```js
   async () => {
     await document.fonts.ready;
     await new Promise(resolve => setTimeout(resolve, 250));
   }
   ```

4. Call `evaluate_script` with `sourcePath` set to the absolute path of
   `scroll.js` or `commands.js` in this directory, `format: "function"`, and
   `waitForStableDom: false`. Save its returned frame-interval diagnostics with
   the sample. The files contain function expressions, not ES modules.
5. Call `performance_stop_trace` with `filePath` set to an absolute path ending in
   `apps/benchmark/.profiles/scroll-before-1.json.gz`.
6. Repeat from step 2 for three samples per scenario and revision. Reloading
   resets search and scroll state. Avoid builds, tests, and unrelated browser
   activity during capture. Compare the samples and their spread.

```sh
node apps/benchmark/profiling/summarize.mjs apps/benchmark/.profiles/*.json.gz
```

The summary accepts `.json` and `.json.gz` traces and reports every valid
`eld:{scenario}:start`/`end` window. Only complete trace events on the marks'
process and thread are counted. Boundary-spanning event durations are clipped
to the window. Counts include events overlapping the window; `ms` and `maxMs`
are inclusive durations. Categories nest, so their totals must not be added
together. Missing or invalid mark pairs produce warnings rather than invented
zero-cost samples; malformed files produce an error and a nonzero exit status.

The scroll driver advances across the document on 181 animation frames. The
command driver opens the palette, lets its entrance settle, and dispatches 90
ArrowDown events before closing it. Their timing windows exclude navigation,
font loading, and the palette's entrance and exit. These synthetic events and
animation-frame intervals are **not INP measurements or proof of real-world
frame rates**. Inspect the trace and follow up with real pointer, keyboard, and
scroll interactions on representative devices.

`performance-check.mjs` runs with the benchmark's normal test command in CI.
It asserts stable geometry, scroll-spy behavior after layout changes, filtering,
selection, and focus. Use the automated measurements above to identify changes to investigate locally.

## November 6, 2026 measurements

The [recorded samples](./2026-11-06.csv) compare components from `c852f44` with
the changes accompanying this report, using the same fixture on macOS arm64,
headless Chrome 157, Chrome DevTools MCP 1.12.0, a 1440×1000 viewport, 4× CPU
slowdown, and no network throttling. These are medians of three local samples;
the scrolling window is approximately 3.05 seconds and command navigation is
approximately 1.53 seconds.

| Interaction metric | Before | After |
| --- | ---: | ---: |
| Scroll: layout passes | 79 | 0 |
| Scroll: layout time | 48.6 ms | 0 ms |
| Scroll: main-thread task time | 809.4 ms | 717.0 ms |
| Commands: layout passes | 90 | 0 |
| Commands: layout time | 33.6 ms | 0 ms |
| Commands: FunctionCall time | 265.6 ms | 149.6 ms |
| Commands: paint time | 130.5 ms | 172.7 ms |
| Commands: main-thread task time | 562.0 ms | 402.3 ms |

TOC links now retain the same font weight as their active state changes. Command
rows are memoized, group offsets replace repeated index searches, and the return
indicator retains its space using `visibility`. An intermediate version using
SVG opacity still caused a layout pass on every selection change in Chrome.

Command paint time increased in these samples, while total main-thread task time
fell about 28%. Keeping the indicators mounted adds DOM nodes; the overall
measurement favors the change for this navigation workload. It does not measure
palette opening, filtering, or memory consumption. Neither baseline nor final
samples had animation-frame intervals above 25 ms, so these results show reduced
work and extra frame-budget headroom, not a demonstrated dropped-frame fix.
