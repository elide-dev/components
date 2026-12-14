# Compare Web, Tern and terminal output

Open **Software Engineering → Surfaces → Coverage** and choose **Surfaces**
in the toolbar. The Canvas owns input. The panel shows a recorded Tern
image and a simulated terminal. Change the terminal width from 40 to 80
columns to reveal the bar. The row still reads 63/75 (84%). Choose
**Open source**, then return. The source target includes the revision.

For the recorded `resolve.ts` meter, choose **Reference** in the comparison
target menu to inspect both designs across scales and backgrounds. Choose
**Diff** to compare Chromium and Tern, then switch between rounded and
square ends. See the [meter experiment](../experiments/meter/README.md)
for the exact capture regions, commands and live verification steps.

In Controls, change **fixture** to **missing**. The panel clears the old
report. Try **testing** for the failure filter, or **modes** to select
strict and default cases independently. The Tests comparison uses the
report fixture with Web buttons and outcome badges. The separate TestGrid
stories exercise the packed grid and full keyboard model.

In **Install**, pause at 95 ms and step backward. Positions 16–19 share
one timestamp. The operation list, event inspector and panel follow the
same cursor. The **cold** and **warm** options use the [local install
recordings](install-recordings.md). Try 1,790 ms in the cold recording.
Playback is read-only.

## Commands

From the repository root with workspace dependencies installed, run

```sh
bun run surfaces check
bun run surfaces show selected
bun run surfaces show maven-17
bun run --cwd packages/code-core test
```

The [runner](../scripts/surfaces/compare.ts) accepts named scenarios.
It compares the TSP document with the model and replays the ANSI bytes
through Lite VT at 40, 80 and 120 columns. It checks the narrow cell
reference, cursor, style, recorded Tern layout row counts and PNG hashes.
The static Storybook check exercises the actual manager and Canvas in
Chromium, including switching fixtures, resizing, stepping ties and
invalidating unavailable captures. On failure, inspect the CI artifacts
and the expected cell file alongside the per-scenario model, TSP and
positioned terminal output.

For native checks, install Tern 0.9.26 (6a1aeb9) and tmux on Linux.
Use the same fonts and CPU renderer as the references.

```sh
bun run surfaces:native
bun run surfaces verify
```

The first command negotiates TSP in two private PTY sessions, sends Down
and checks the resulting selection. It also resizes a real tmux pane
and checks combining marks, a wide character and emoji. The second
renders the scenarios again with Tern and compares each PNG and row bounds.
Inspect changes in `apps/storybook/test-results/surfaces`. ImageMagick,
when available, adds a visual diff. After reviewing intentional changes,
`bun run surfaces record` replaces the recorded references and cell file.

## Boundaries

- Only the allowlisted fixtures run. The browser has no process launcher.
  The preview publishes the current semantic frame. A new story, fixture
  or theme invalidates the panel subscription. The panel matches the
  exact frame, fixture revision, elapsed time, position, renderer, theme,
  viewport, scale and font configuration against a static manifest.
- Coverage has 480 and 320 pixel captures. Other families have 480 pixel
  captures at selected states. Unrecorded combinations display an explicit
  unavailable status. The cell grid continues to follow every event.
- The terminal formatter targets these bounded fixtures with single-cell
  labels. The native checks exercise Unicode handling separately. More
  general data needs a grapheme-aware fitting policy.
- The panel exposes no interactive Tern controls. The PTY probe verifies
  negotiation and key delivery. Tern pointer routing, native assistive
  technology and arbitrary terminal emulators remain unverified. CI uses
  precomputed Tern output. Run the native checks separately when changing
  the adapter. Web, Tern and terminal output have distinct visual contracts.
