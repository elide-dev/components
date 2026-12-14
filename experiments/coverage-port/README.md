# Portable coverage model

Run `bun run test:coverage-model` from the workspace root after
`bun install --frozen-lockfile`. The [schema](../../proto/elide/surfaces/v1/coverage.proto)
describes an experimental batch boundary for #77. No Web component consumes it.

The [TypeScript adapter](../../packages/ui/scripts/coverage-port/reference.ts)
calls the existing code-core model. Each key in cases.json maps to the same
key in expected.json. Both use ProtoJSON, including decimal strings for
64-bit output counts. Compare decoded messages, preserving presence and order.
Review changes to expectations alongside the model. Change the version for
incompatible semantics, including new required action kinds.

## Version 1

- Accept up to 65,536 encoded bytes, 256 unique files and 32 activations.
  Report IDs and file paths are nonempty. A directory ends in a slash
  or is the empty root. File paths cannot end in a slash. Compare paths
  literally, without Unicode normalization. An unknown initial directory
  falls back to root.
- Both counts must be safe nonnegative integers with covered at most total.
  Invalid or absent measurements are missing. Zero of zero is empty.
  Reject visible totals above 2^53 − 1. Return unrounded line ratios.
  Hosts own meter presentation and formatting.
- Rank descendants by missed lines, unmeasured rows last. Group measured
  files one level below the prefix by descending total. Ties retain input
  order. No files or only missing and empty rows with at least one missing
  give a missing summary. A measured report with missing rows is partial.
- Emit a view initially and after each activation. Require a report ID and
  an explicit path, including for root. Stale IDs and unavailable targets
  have no effect. Navigation requests trail focus. File selection emits
  a host request and changes local selection only in uncontrolled mode.
  Effects last one view.

## Rust experiment

From the repository root with rustup and workspace dependencies installed, run

```sh
rustup toolchain install stable --profile minimal --target wasm32-unknown-unknown
bun apps/storybook/node_modules/playwright/cli.js install chromium --only-shell
bun run test:coverage-port
```

The script uses a temporary build directory unless CARGO_TARGET_DIR is set.
The build uses the workspace's Buf binary to generate Rust types via prost.
No system protoc or Wasm binding generator is needed. A separate CI job runs
these checks. Web builds and the published components still use TypeScript.

The shared native executable with the `coverage` argument reads one binary request from stdin through EOF and
writes one binary response to stdout. Exit code 2 rejects the batch.
In Chromium, [the wrapper](../model-port/wasm.mjs) owns one Wasm instance. It copies a
Uint8Array into reserved memory, executes synchronously, copies the result
out and releases the scratch buffer on each call. A rejected batch returns
null. Do not interleave calls. Drop the wrapper to reclaim the instance and
its linear memory. Cancellation is between batches only.

The [runner](../../apps/storybook/scripts/check-coverage-port.ts) compares
the reviewed traces, 24 generated traces and rejection behavior, then
checks reuse after errors. This tests model parity only. Full snapshots can
repeat rows on each activation. Measure startup, update cost, memory and
compressed delivery including bindings before deciding on a Web port.
