# Phase 5d — choosing a runtime

**Keep TypeScript for coverage and install on the Web. Defer a production
Rust port.** The portable reducer beat direct TypeScript on one large
install batch. It took longer to start, to drill into a coverage report
and to handle individual progress events. The native version warrants a
trial when a standalone host needs to own replay locally.

Keep the Rust implementations experimental. The [coverage](../coverage-port/README.md)
and [install](../install-port/README.md) suites let a second renderer check
semantics before it adopts a runtime. Today a Tern or terminal adapter can
consume typed views and send intents to the TypeScript owner. Static output
needs no client runtime.

## What the measurements show

[Raw samples and tool versions](phase-5d.json) from clean commit `3718d20`
on Linux x86-64, AMD Ryzen 9 9950X3D2, Chromium 160, Bun 1.4.4 and Rust 1.100.1.
The tables report medians from seven rounds with rotating execution order.
These are local model measurements. They exclude rendering, network transfer,
time waiting for a batch to fill and real device scheduling.

| Work per call | Direct TS µs | Browser Wasm µs | Native Rust µs | Request + response bytes per update |
| --- | ---: | ---: | ---: | ---: |
| Open one directory in a 256-file report | 32.0 | 254.0 | 65.0 | 21,719 |
| Replay 50 recorded cold install events | 12.5 | 107.0 | 11.6 | 97.9 |
| Update 1 of 128 attempts | 8.5 | 121.5 | 20.9 | 8,661 |
| Update all 128 attempts together | 308.5 | 270.0 | 44.4 | 167.2 |

Each warm sample averages 200 calls after 50 warmups on the same input.
The coverage call computes the initial report and the drill-down. The
two synthetic install cases start from the same checkpoint. TypeScript
keeps the initial facts in memory and copies an attempt map for each
progress event. Wasm receives a complete checkpoint each call and returns
another. The binding encodes the batch, copies bytes in and out, then
decodes the result. Native timings start with encoded input and end with
encoded output, so they estimate a different host boundary. The byte
column counts both wire messages once, divided by the number of actions
or records. Direct TypeScript sends zero wire bytes.

Batching amortizes the checkpoint cost. For the 128-event burst, Wasm
saved 38.5 µs per batch in this run. Before changing languages, measure
a TypeScript batch reducer that copies the map once while preserving
the immutable checkpoints at observable boundaries. Never delay a single
progress event just to hit the large-batch result.

| First usable result, ms | Direct TS | Browser Wasm | Native CLI |
| --- | ---: | ---: | ---: |
| Directory | 2.2 | 12.8 | 1.43 |
| Cold install | 1.9 | 11.6 | 1.30 |
| Single | 1.7 | 11.6 | 1.33 |
| Burst | 2.8 | 12.1 | 1.43 |

A fresh Chromium page imports a minified module from a local blob, prepares
the fixture and runs once. The browser process is reused and bytes are
already available. Wasm includes instantiation. The CLI clock includes
process launch, pipes and one result, with no host-side codec work.

| Combined model artifacts | Raw bytes | Gzip bytes | Brotli bytes |
| --- | ---: | ---: | ---: |
| Direct TypeScript compiled to JS | 2,505 | 1,182 | 1,041 |
| JS bindings including Protobuf | 74,346 | 20,935 | 18,239 |
| Wasm | 94,036 | 32,918 | 28,086 |
| Native executable | 356,248 | 178,196 | 154,521 |

The standalone Web alternatives cost 1,182 versus 53,853 gzip bytes.
This includes both models and their entry code. A consuming app could
already ship some dependencies. Measure its incremental bundle separately.

| Memory, KiB | TS heap change | Wasm host heap change | Wasm linear capacity | Native peak RSS |
| --- | ---: | ---: | ---: | ---: |
| Directory | 68.4 | 805.4 | 1,216 | 2,464 |
| Cold install | 29.2 | 786.1 | 1,152 | 2,200 |
| Single | 23.9 | 796.2 | 1,152 | 2,240 |
| Burst | 37.3 | 809.3 | 1,216 | 2,488 |

Three separate runs measure post-GC V8 heap change from a preloaded
fixture through import, first result, 50 warmups and 100 calls with the
last result retained. The Wasm buffer reports capacity. GNU time measures
the peak resident set of one CLI invocation. These metrics have different
scopes. Do not add them together or infer leak rates.

## Reproduce

On Linux with GNU time at `/usr/bin/time`, rustup and the workspace tools,
run from the repository root.

```sh
bun install --frozen-lockfile
rustup toolchain install stable --profile minimal --target wasm32-unknown-unknown
bun apps/benchmark/node_modules/playwright/cli.js install chromium --only-shell
bun run test:coverage-port
bun run test:install-port
bun run perf:models
```

The [runner](../../apps/benchmark/profiling/models.mjs) checks each workload's
result against TypeScript. The conformance suites also check invalid inputs
and cross-runtime restoration. Output goes to
`apps/benchmark/.profiles/models.json` or `MODEL_REPORT`. Use
`PERF_ROUNDS=1` for the CI smoke test. Timing is informational. Follow the
[delivery gates](../../docs/performance-gates.md) before promotion.

## Conditions for reconsidering

A standalone consumer should demonstrate a need for local computation
without a JS owner. Measure its complete adapter, including decoding,
incremental delivery, first frame, memory and interaction cost. Prefer
one implementation per family. Keeping both adds Rust toolchain and Wasm
builds, two reducers per language, schema evolution and a parity suite
across three runtimes. Require a named maintainer for both paths before
shipping that arrangement. Shared drawing remains a separate decision.
