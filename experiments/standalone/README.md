# Phase 5e — standalone Wasm

**A non-Web host can run the coverage and install models without JavaScript.**
The terminal executable embeds the Wasm module, Wasmtime 51.0.1 and a
compiler fixture. Rust handles terminal I/O, presentation and Protobuf
transport. The guest ranks rows, computes coverage, navigates, selects and
reduces events. It imports nothing. The host has no native model fallback.

## Try it

From the repository root on Linux with Bun and rustup installed, run

```sh
bun install --frozen-lockfile
rustup toolchain install stable --profile minimal --target wasm32-unknown-unknown
export CARGO_TARGET_DIR="$(mktemp -d)"
bun run surfaces:wasm
```

Enter **1** to open the compiler directory, then **1** to select
`resolve.ts` (63 of 75 lines, 84%). Enter **/** to return to the root
and **q** to exit. The asterisk follows the selection. This line-oriented
demo uses one bundled report. It does not open files or launch an install.

```sh
# Run the built executable directly, even without tools on PATH.
printf '1\n1\n/\nq\n' | PATH='' "$CARGO_TARGET_DIR/release/elide-standalone"
bun run test:standalone
bun run perf:standalone
```

Bun produces the fixture at build time and drives the tests. The executable
can be copied on its own to a compatible machine. Use a dedicated Cargo
target directory for concurrent builds. With CARGO_TARGET_DIR unset the
script removes its temporary build after each command. For reuse, point
it at your normal external build cache.

## Protocol and ownership

[The host](src/lib.rs) instantiates only the module embedded at build time.
It copies each input to the guest, executes synchronously, copies the result
out and releases scratch space. A runtime trap ends the process. A rejected
call has a zero-length result. The test transport (`frames`) reads an opcode
byte, a little-endian u32 size and a binary payload. It replies with a
little-endian u32 size and payload. There is no multiplexing.

| Opcode | Request | Reply |
| --- | --- | --- |
| 0 | CoverageRequest | CoverageResponse |
| 1 | InstallBatch | InstallCheckpoint |
| 2 | Open or restore from InstallCheckpoint | Accepted checkpoint |
| 3 | One admitted InstallEvent | InstallDelta |
| 4 | Snapshot | InstallCheckpoint |
| 5 | Close | One acknowledgement byte |

Opcodes 0 and 1 use the existing stateless interface. The optional Rust
`session` feature adds the remaining operations. One guest instance owns
one install session. Open validates before replacing state. Closing drops
the checkpoint and attempt index. Dispose of the host to free linear memory.
Cancel between calls. The coordinator remains responsible for admission,
ordering, deduplication, history and viewer cursors.

Each admitted event can touch one attempt and append at most one edge or
package. The guest runs the existing reducer on that subset before committing.
The [delta](../../proto/elide/surfaces/v1/session.proto) contains the absolute
cursor, cache and incomplete flag, plus any affected attempt and append.
Match replies to the owning instance and verify contiguous positions.
A rejected event leaves state unchanged. The 1 MiB budget conservatively
includes the previous checkpoint plus delta. Near the limit even a
size-neutral update can be rejected. The size check still traverses the
checkpoint. Restore a saved checkpoint to seek or switch instances.

The test suite exercises all 45 coverage and 181 install batches, including
rejection and reuse, then swaps checkpoints with native Rust. It compares
the delta mirror to TypeScript at every position of the recorded cold, warm,
diagnostic and 8,192-event traces, including failed restores and midstream
close/reopen. The terminal test runs with an empty PATH.

## Local measurements

[Seven rounds on Linux x86-64](phase-5e.json) at commit `3acca3e`. The
[benchmark](examples/compare.rs) alternates order, warms each implementation
50 times and averages 200 calls per sample. These are medians in microseconds.
Both sides receive encoded requests and return encoded responses. Wasmtime
includes the host/guest copies. Each workload checks output byte equality.

| Phase 5d workload | Native Rust | Embedded Wasmtime |
| --- | ---: | ---: |
| Coverage directory | 74.47 | 77.78 |
| Cold install | 12.78 | 25.11 |
| One update with 128 attempts | 31.62 | 56.51 |
| 128 updates in one batch | 82.36 | 122.52 |

For the last workload, sending the 128 events **one at a time** gives a
different comparison inside Wasmtime. Both paths reach the same checkpoint.

| Per-event interface | Median µs per event | Total request + reply bytes |
| --- | ---: | ---: |
| Full checkpoints | 68.79 | 1,547,812 |
| Retained state and deltas | 2.37 | 18,376 |

These stream timings exclude opening, closing, exporting the final snapshot,
host-side message preparation and applying a UI patch. One batch is faster
when all 128 events are already available. Use deltas to explore immediate
updates without waiting to fill a batch. This comparison measures the
interface change. A native reducer could also retain state.

Median engine setup, compilation and instantiation took 82.65 ms across
28 processes. The executable occupied 12,004,496 bytes including the
100,234-byte guest. Linear memory capacity reached 1,152–1,216 KiB, which
excludes Wasmtime and host memory. Local timings vary with scheduling.
The runner writes samples to `apps/benchmark/.profiles/standalone.json`
or `MODEL_REPORT`.

**Decision.** Keep the [Web decision](../model-port/README.md). For a
long-lived non-Web consumer, test the delta interface with real rendering
and compare it to a stateful native implementation. Prefer native linking
when startup and binary size dominate. Choose an embedded runtime when
reusing the guest across hosts justifies its cost. This experiment covers
Linux desktop/terminal execution. Mobile runtime policies, device latency
and shared drawing remain untested.
