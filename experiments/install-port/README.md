# Portable install replay

This Phase 5c experiment for #77 and #79 tests the
[install reducer](../../packages/code-core/src/install-journal.ts) independently
of the CLI, the journal coordinator and the display. The production components
still run TypeScript. The [Rust crate](../model-port) and Chromium harness are
shared with the [coverage experiment](../coverage-port/README.md).

Run from the repository root with rustup and Bun installed.

```sh
bun install --frozen-lockfile
rustup toolchain install stable --profile minimal --target wasm32-unknown-unknown
bun apps/storybook/node_modules/playwright/cli.js install chromium --only-shell
bun run test:install-port
bun run test:coverage-port
```

## Version 1

One [InstallBatch](../../proto/elide/surfaces/v1/install.proto) contains a
checkpoint and up to 256 admitted records. The result is a complete
InstallCheckpoint suitable as the next base. Start with version 1, a nonempty
session ID and position zero. Cap each encoded input and result at 1 MiB.
Split work or cancel between calls. The caller owns checkpoints and retention.

- The coordinator assigns absolute positions, orders records, deduplicates
  observations and supplies diagnostics. Replay requires contiguous positions
  within a session and finite, nondecreasing ingestion time. Ties are allowed.
  Source time never orders the records. Producer sequences and positions
  start at one. Integer counts and cursors stay within JavaScript's safe range.
- Preserve attempt insertion order, dependency edges and package order.
  Absent totals remain unknown. Finite nonnegative fractional progress is
  valid. Inconsistent progress requires a value greater than the reported
  total. A later valid measurement clears that flag. Missing and false
  attempt flags both mean false.
- Gaps mark the facts incomplete and still apply the payload. Late records
  and conflicts only advance the cursor and mark the facts incomplete.
  Invalid transitions such as updates after finish also mark incompleteness.
  Structural errors, unsupported versions and missing or unknown payloads
  reject the batch atomically. Use a new version for new required semantics.
- A checkpoint restores presentation facts. It omits the coordinator's
  duplicate history, producer connections, viewer cursors and playback clock.
  Seeking earlier requires an earlier checkpoint and retained records.
  Replay never executes an install.

The native process takes the `install` argument, reads one binary batch on
stdin and writes a binary checkpoint on stdout. Exit code 2 means rejection.
The [Wasm wrapper](../model-port/wasm.mjs) accepts the compiled bytes and
`true` for install mode. Each synchronous call copies input and output,
releases scratch storage and returns null on rejection. Drop the wrapper
to release the instance. No model state survives calls.

## Evidence

The [runner](../../apps/storybook/scripts/check-install-port.ts) tests each
prefix and every checkpoint plus suffix of the cold, warm and diagnostic
traces against TypeScript. [diagnostics.json](diagnostics.json) freezes the
diagnostic input and expected result as ProtoJSON. Review both when changing
semantics.

The sustained test alternates native and Chromium checkpoints in both
directions across 8,192 records, then compares the live head with replay from
the journal's retained 128-record window. It checks correctness, including
reuse after rejection. The shared binary includes both models. Measure
delivery size with bindings, checkpoint copying, latency and memory before
selecting a runtime.
