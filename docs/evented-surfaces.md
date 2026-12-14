# From recorded work to portable components

**Proposed roadmap** for [#79](https://github.com/elide-dev/components/issues/79),
[#77](https://github.com/elide-dev/components/issues/77) and
[#78](https://github.com/elide-dev/components/issues/78). The current
[Web delivery strategy](../ARCHITECTURE.md) stays in place.

Start by making one install understandable at any point in its history.
Then make one investigation behave identically on different hosts. Only
then decide which logic to rewrite and which pixels Elide must draw.
Each step should leave a useful result even if we stop there.

## Two kinds of change

A download advancing is a fact about work. Expanding its parent is a choice
made by one viewer. A second viewer can inspect the same download collapsed,
at a different width, ten seconds behind live. Neither viewer changes the
install or the other viewer's history.

```text
library / child CLI / worker
            │ observations
            ▼
    session coordinator ──► ordered journal ──► reduce through cursor ──► facts
                                              ▲                          │
                                      live head or replay                │
                                                                         ▼
host input ──► typed intent ──► update viewer ──► viewer state ──────► derive
                                     │                                   │
                               effect request                    semantic view
                                     ▼                                   │
                              live host policy                plan for capabilities
                                                                         ▼
                                                     Web / Tern / cells / native
```

An immutable report can enter directly as facts. A static meter can go
straight from facts to markup. No global event bus, recording service or
client runtime is required to render a report.

| Contract | Owner and lifetime | Invariant |
| --- | --- | --- |
| Observation | Producer, until accepted | Identifies a reported occurrence independently of transport. |
| Journal record | Coordinator, retained or exported per session | Adds authoritative order and elapsed time. Contains no UI commands. |
| Facts | Pure reducer, rebuildable from a prefix | Includes uncertainty and provenance. Cannot see future records. |
| Viewer state and intents | One owner per investigation | Selection, pinned origin, logical focus, filters and expansion can be tested with a separate intent trace. |
| Effect request | Host, one explicit action | Carries a scoped target and request ID. The host validates permission and freshness, then handles it once. |
| Presentation | Per host and frame | Semantic IDs connect visible parts, actions, accessible names and hit regions. Layout and pixels are disposable. |

Keep the portable interface small. These are conceptual functions, with
family-specific types for install, coverage and testing.

```text
reduce(facts, record)                              → facts
update(facts, viewer, intent)                      → viewer + requestedEffects
derive(facts, viewer, preferences, logicalTime)    → semanticView
plan(semanticView, space, capabilities)            → parts + fallbacks + diagnostics
```

Only the host performs I/O. A live action that causes new work becomes
observable through subsequent producer reports. Rendering, seeking and
restoring state never dispatch actions. Replay has no connection to an
executor. Tests compare requested effects with an inert recorder. For
offline inspection, use only bundled evidence. Ignore stale intents after
the report changes. If seeking hides the selected object, preserve its ID
privately and show an unavailable state without leaking later detail.

## 1. Establish event semantics in TypeScript (#79)

**First slice implemented.** Run `bun run --cwd packages/code-core test`
for the [headless regression](../packages/code-core/test/journal.test.ts).
The [journal reader](../packages/code-core/src/journal.ts) shares prefix
lookup with [SessionReplay](../packages/ui/src/components/session-replay.tsx)
and uses [the playback clock](../packages/code-core/src/playback.ts).
The [in-memory coordinator](../packages/code-core/src/install-journal.ts)
accepts trusted, typed inputs for finite recordings. Checkpoints stay
private to one reader. The CLI adapter adds live ingestion and a retained window in phase 2.
Keep the transcript's call/result pairing local. Its text records and the
[existing props schemas](../proto/elide/components/v1/investigation.proto)
cannot express the identity, ordering and units needed for install.

Define an observation with session ID, producer instance ID, producer
sequence, operation ID, attempt ID, typed payload and optional source time.
The coordinator adds a strictly increasing position and nondecreasing
elapsed milliseconds. Give restarted producers a fresh instance ID.
Use the producer instance and sequence within the session to deduplicate
retransmissions. Flag conflicting duplicates and missing sequences. Never
sort accepted records by producer clocks or rewrite an earlier prefix.

Begin with observed starts, progress, explicit outcomes, dependency links
and recording diagnostics. Track ownership by parent ID. Link two consumers
to one physical transfer and count it once. Separate retries by attempt.
Aggregate only comparable units over disjoint work with known totals.
Show unknown totals as indeterminate. Preserve task progress independently
of bytes. Inventory what JSON progress actually reports before adding
solver events. A final dependency graph cannot supply a search history.

The [synthetic Maven fixture](../packages/code-core/src/fixtures/maven.ts)
feeds both the 23-record regression and the Storybook transcript.
A cursor starts empty. Seeking includes all observations through the
requested time, including at zero. Resuming from a stepped position
consumes the remaining records at that timestamp.

| Operation | Required result |
| --- | --- |
| Seek to 70 ms | Two transfers active. Guava is at 1,500,000 / 3,000,000 bytes. Maven reports 60%. |
| Seek to 90 ms | Both transfers ended. No package records visible yet. |
| Seek to 95 ms or step through it | Seek includes all four tied records. Stepping visits each of the three packages and the summary individually. |
| Seek 110 → 70 → 110 ms | Recover both earlier and final states exactly, with zero execution effects. |

**Exit test.** Compare full reduction with restoration from the nearest
earlier checkpoint at all 24 prefix boundaries, including empty. Bind
checkpoints to recording identity, position and reducer version. Discard
incompatible caches. Test pause, speed, resume within a tie and time zero.
Drive animation and elapsed labels from the same injected time.

## 2. Connect live producers and the existing Web UI (#79)

**Local implementation available.** See [install capture and replay](install-recordings.md)
for the opt-in wrapper, recorded Cold and Warm stories, retention behavior
and measurements. The adapter uses child-process pipes. Changes to the
upstream CLI and its nested commands remain separate.

1. Adapt cold- and warm-cache install JSON into sanitized recordings. Keep
   synthetic unknown-size, retry, loss and disconnect cases separate.
   Strip credentials, private paths and unrelated output before persistence.
2. Run the same script in memory and over local IPC. The CLI coordinator
   owns terminal input and output. Nested commands get scoped producer
   connections. Preserve explicit reporters, redirected output, diagnostics,
   stdout, exit codes and ordinary operation without a coordinator. Track
   CLI integration separately from this repository's adapters and fixtures.
3. Bound ingestion queues and journal retention. Record loss, truncation
   and disconnection explicitly. Silence cannot complete a task. Coalesce
   repaints after capture. The [latest-value channels](../packages/code-core/src/channels.ts)
   can drop intermediate values, so keep them downstream of the journal.
4. Let the live head advance while a viewer is paused. Keep a checkpoint
   for the oldest retained prefix. Mark expired positions unavailable.
   Returning to live switches to the current head without reissuing actions.
5. Add an install story with an operation tree, inspector, scrubber, speed
   and record controls. Project compatible data into existing components.
   [RunStep](../packages/ui/src/lib/run.ts) lacks a running status, so
   show active work explicitly instead of mapping it to missing or passed.

**Exit test.** For identical journal order, both transports and offline
replay produce identical facts. Exercise slow readers, duplicate delivery,
reconnect and retention expiry. Publish capture size, peak memory, seek
latency and render cost before adding more producers.

## 3. Extract behavior behind the current APIs (#77)

**Implemented for coverage and test results.** These reports enter as
immutable evidence. The modules below can run without a browser, React,
D3 or an install journal. Each viewer owns its state. The Web adapters
retain their original props, callback signatures and controlled selection
rules. Omit the selection prop for local state or pass null to clear a
controlled selection.

| Module | Portable behavior | Host responsibilities |
| --- | --- | --- |
| [Coverage](../packages/code-core/src/coverage.ts) | Validate exact counts, distinguish missing and empty from measured zero, rank misses, aggregate immediate groups, drill down and select paths | Localize meter text, resolve colors, lay out tiles with D3 and focus the breadcrumb |
| [Test reports](../packages/code-core/src/test-report.ts) | Index outcomes once per report, derive a bounded page, move the logical cursor, filter, select and reveal hidden selections | Map keyboard direction, apply DOM focus and render the toolbar and list |
| [Investigation](../packages/code-core/src/investigation.ts) | Validate report and row IDs, pin path and revision, change source marks and return to the exact origin | Supply authorized excerpts and use [SourceInspector](../packages/ui/src/components/source-inspector.tsx) to preserve the mounted report, scroll and invoking element |

A selection callback names one observation. The [story adapter](../packages/ui/src/stories/software-engineering/use-report-source.ts)
maps activation to an explicit open intent when the report supplies
an excerpt. A host may use the returned inspection for local presentation
or handle the requested reveal itself. Choose one path per gesture.
Moving the cursor, resizing and rendering never issue a request.
Assign a fresh report ID for each immutable snapshot, even when its rows
have the same file paths as an earlier report.

**Verification.** Run `bun run --cwd packages/code-core test` for the
[headless traces](../packages/code-core/test/reports.test.ts). The
[Web parity tests](../packages/ui/src/components/report-parity.test.tsx)
and Storybook use the [same fixtures](../packages/code-core/src/fixtures/reports.ts).
Coverage totals 184/200 and resolve.ts retains 63/75. The mixed test run
filters four rows to one failure and back. The Distinct Modes story keeps
strict and default observations separate even at the same source location.
The Web tests cover hydration, controlled selection, RTL keyboard input
and focus restoration. Cross-host comparison starts in phase 4.

## 4. Prove the contract on three surfaces (#77 and #79)

See [the comparison guide](surfaces.md) for the Storybook panel, headless
runner, native checks and current support limits.

Build a command-line comparison runner first. Add an opt-in **Surfaces**
panel to Storybook using that runner. Start with coverage, then replay the
install at the same cursor across hosts. Share a validated fixture ID,
revision, normalized args, intent trace, journal position, logical time
and preferences. One owner advances each scenario.

| Target | First output | Evidence required for interactive support |
| --- | --- | --- |
| Web | Existing story in Canvas | Real controls, keyboard, accessibility and focus restoration |
| Tern | Pinned Tern build producing PNG and layout from TSP, labeled recorded | Real input, capability negotiation, unsupported kinds, missing handshake, disconnect and recovery |
| TUI | Browser-free cell renderer with a fixed-grid preview | Assert cells, styles, selection and cursor through 80 → 40 → 80 columns. Check [Lite VT](../packages/code-core/src/vt.ts) and real terminals for grapheme widths and resize. |

Allow a narrow view to drop a bar while retaining exact detail outside
collapsible columns. Declare unsupported tasks. Key captures by all inputs
plus dimensions, scale, fonts and renderer build. Cancel obsolete requests,
reject late responses and clear stale output on Controls changes. Restrict
local and CI runners to allowlisted fixtures. Static Storybook reads a
manifest of precomputed results. Label live, recorded, simulated and
unavailable outputs. Run the same assertions in CI without Storybook open.

**Exit test.** Compare semantic traces first, then host screenshots or cell
snapshots. Verify pointer, keyboard and assistive activation reach the same
target once. A recorded Tern image proves appearance only.

## 5. Decide what to rewrite and where it runs

The [coverage experiment](../experiments/coverage-port/README.md) tracks the
first versioned model. The [install replay experiment](../experiments/install-port/README.md)
tests sustained updates and checkpoint exchange across native Rust and
browser Wasm against the TypeScript journal.

Freeze a small conformance suite after the first hosts expose the actual
boundary. Reuse [Protobuf tooling](../packages/ui/src/contracts/registry.ts)
for versioned observations and portable inputs where they cross processes
or languages. Keep these separate from component props. Specify integer
ranges, presence, ordering, rounding and unknown required variants. Reject
or mark incomplete a recording whose meaning cannot be preserved. Keep
fixtures, expected semantic outputs and intent traces language-neutral.

Try Rust as a candidate for the coverage model and transitions first.
Then port the install reducer to test sustained updates and checkpoint
restoration. Run the same corpus against TypeScript, native and Wasm.
Batch records and return snapshots or bounded changes. Define resource
ownership, cancellation and disposal at the binding boundary. Keep platform
adapters independent of the implementation language.

**Decision gate.** Compare correctness, compressed bytes including bindings,
startup, update latency, memory, bytes per update and maintenance cost
against the TypeScript baseline. Require a concrete native consumer.
Promote one implementation per family when practical. If Wasm costs too
much for Web, retain TypeScript there only with shared conformance tests
and an explicit owner for both implementations. Otherwise defer the port.
Keep the old adapter selectable until parity and [delivery gates](performance-gates.md)
pass. Static pages retain zero client JS.

**Phase 5d result.** Keep TypeScript on the Web and defer production Rust
until a standalone consumer needs it. See the [model measurements and
decision](../experiments/model-port/README.md) for the cost of the
checkpoint boundary and the large-batch exception.

The [standalone Wasmtime experiment](../experiments/standalone/README.md)
runs the terminal without JavaScript and measures retained install state
against full checkpoint exchange.

## 6. Decide independently where to share drawing (#78)

[Phase 6a](../experiments/meter/README.md) reproduces the independent
meter differences and verifies shared pixels and commands in Chromium
and Tern. The comparison includes a deliberately misaligned image.
[Phase 6b](../experiments/meter/PLOT.md) adds canonical brand paths,
positioned English and Arabic glyphs and a selectable benchmark plot.
The drawing decision remains independent of the model language.
Restrict it to designated artwork. Keep native controls and accessible
detail available throughout.

1. Reproduce the issue's 70 × 8 coverage meter at 2×. The reported square
   control differed at 0 of 2,240 pixels and the rounded meter at 76.
   Preserve both designs. Compare independent drawing, presenting one
   lossless buffer and locally replaying one ordered display list.
2. Resolve layout, time, paints, glyphs and hit regions before drawing.
   Key parts by semantic ID. Compare a pinned software path such as
   Skia/CanvasKit with tiny-skia on native x86-64, ARM64 and Wasm. Include
   1×, 2×, fractional scale, off-grid placement and light/dark backgrounds.
3. Compare canonical RGBA8 bytes, then final composited crops against one
   reviewed reference per configuration. Require zero differing pixels
   for exact claims. Report the first divergent stage, pixel count, bounds
   and diff image. Keep host-specific and cell guarantees separate.
4. Add brand paths, multilingual text and an interactive
   [benchmark plot](../packages/ui/src/stories/BenchmarkComparison.stories.tsx).
   Verify missing fonts, RTL, motion preferences, hit testing and accessible
   row alternatives. Add Reference and Diff views to the runner and panel.
5. Prove the meter and plot on Web and a standalone desktop app. Add a
   phone host and record every component-specific change. Measure fonts,
   assets, binary size, first frame, frame latency, idle work and memory.

**Decision gate.** Adopt shared drawing only for regions that justify its
cost. If local replay diverges, test shared pixels for fixed artwork.
Retain host drawing elsewhere. Expand to panels only with equivalent
accessibility, interaction and delivery results.

## Catalog rollout

Prioritize families with repeated investigation behavior or a concrete
second consumer. For each, capture current behavior, extract pure rules,
run both paths against the fixtures, switch the adapter, then remove
redundant logic after verification. Keep browser primitives such as dialogs
and editable controls host-owned. Track support per family and target as
semantic, host-visual, exact-region, cell or unsupported, with evidence
for each claim. A new host should need input, accessibility, lifecycle
and presentation work without reimplementing coverage math or retry rules.
