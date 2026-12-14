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
