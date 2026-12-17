---
"@elide-dev/components": minor
"@elide-dev/code-core": minor
---

Add `TestReport` and `StackTrace` for locally generated test reports, which are also used in the cloud and on dashboards.

`TestReport` starts from an empty waiting state and grows as results arrive, without moving rows. Failures appear as they happen, and the report settles into its final state, or says where a stopped run stopped. The header gives one verdict line and a progress bar: one cell per test up to 60 tests, proportional segments above that. It also shows a remaining-time estimate while the run goes, then a floored pass rate that excludes skipped tests. Failed assertions are amber, errors red and passes green. Failures show an expected and actual diff that marks only the differing words, and passing files collapse to one line. When every test recorded a start time, a Replay control plays the run back at its own pace, with steps between failures. Tools without timings simply get no Replay button.

`StackTrace` reads JavaScript (V8, Bun and Gecko), Python and JVM traces, plus Elide's polyglot tree form or its structured exception. Package and folder qualifiers are shaded so the class or file name leads, and paths are never broken apart. Library and runtime frames fold away, while the project's own frames, set by `appPrefixes`, always show. Elide traces label each frame's language wherever it changes. Copying any selection gives the runtime's original lines in their original order, folded frames included, and Copy trace copies the whole trace.

`@elide-dev/code-core` exports the parsers as `@elide-dev/code-core/stack-trace` and the run model (`runSummary`, `testFiles`, `testFailures`, `canReplay`, `replayAt`, `remainingMs`) from `@elide-dev/code-core/test-report`.

Traces also read Ruby, with `#` for instance methods and block scopes such as `block in`. Python exception groups and JavaScript `AggregateError`s list each error they collect, numbered. With `sourceMaps`, bundled frames show and copy their original source, and the compiled position stays in the tooltip. `@elide-dev/code-core` exports `remapTrace` and `originalPosition` for the same.

`TestReport` takes `layout: "tile"` for dashboards: the verdict, the bar and the newest failure.

`TestGrid` and `FailureInspector` now share the report's tinted outcome squares (✓ ✕ ! – ?), with passes in green. Expected and actual values show as one diff that marks only the words that differ. Logs that read as stack traces render as `StackTrace`, and durations are localized.
