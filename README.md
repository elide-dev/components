<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/images/components-dark.png">
    <img src="./docs/images/components-light.png" width="100%" alt="Elide Components for React, Preact and the web. A TypeScript editor and terminal showing Hello, Elide!">
  </picture>
</h1>

<p align="center">
  <a href="https://github.com/elide-dev/components/actions/workflows/on.push.yml"><img alt="CI on main" src="https://github.com/elide-dev/components/actions/workflows/on.push.yml/badge.svg?branch=main"></a>
  <a href="https://app.codecov.io/gh/elide-dev/components/tree/main"><img alt="Codecov coverage of UI components on main" src="https://codecov.io/gh/elide-dev/components/branch/main/graph/badge.svg?precision=2"></a>
  <a href="#license"><img alt="Apache 2.0 or MIT" src="https://img.shields.io/badge/license-Apache--2.0%20OR%20MIT-blue.svg"></a>
</p>
<p align="center">
  <a href="#react"><img alt="React 19" src="https://img.shields.io/badge/-React%2019-blue.svg?logo=react&amp;logoColor=white"></a>
  <a href="#preact"><img alt="Preact 11" src="https://img.shields.io/badge/-Preact%2011-673AB8.svg?logo=preact&amp;logoColor=white"></a>
  <a href="#web-components"><img alt="Web Components" src="https://img.shields.io/badge/-Web%20Components-324FFF.svg?logo=webcomponents.org&amp;logoColor=white"></a>
  <a href="./docs/integration.md#production-integration"><img alt="Tailwind CSS 4" src="https://img.shields.io/badge/-Tailwind%20CSS%204-087EA4.svg?logo=tailwindcss&amp;logoColor=white"></a>
  <a href="./apps/storybook/README.md"><img alt="Storybook 11" src="https://img.shields.io/badge/-Storybook%2011-FF4785.svg?logo=storybook&amp;logoColor=white"></a>
</p>

Elide Components is the design system behind our documentation and marketing
sites. Build a docs page with navigation, search, and interactive code examples,
or drop a single copy button into plain HTML. The editor and terminal above
are rendered with the same components you’ll find in Storybook.

[Quick start](#quick-start) · [Evidence views](#evidence-views) · [Tuned for software engineering](#tuned-for-software-engineering) · [Developer themes](#developer-themes) · [React](#react) · [Preact](#preact) · [Web Components](#web-components) · [Shadow DOM](#shadow-dom) · [AI and agents](#ai-and-agents) · [Social cards](#social-cards)

## Quick start

**React**

```sh
npm install @elide-dev/components react@19 react-dom@19 tailwindcss@4
```

**Web Components**, for any page or framework

```sh
npm install @elide-dev/elements
```

**Editor and terminal themes**: [download the themes](#developer-themes), or install the VS Code extension:

```sh
curl -LO https://github.com/elide-dev/components/releases/latest/download/elide-themes.vsix
code --install-extension elide-themes.vsix
```

Then see [React](#react), [Web Components](#web-components) or a
[CDN build with no bundler](./docs/cdn.md). Both libraries include default
colors and accept [your own theme and logo](./docs/integration.md#custom-branding).
When migrating, replace `@elide/ui` with `@elide-dev/components` and use the
`@elide-dev` scope for `elements` and `code-core`.

To run the catalog from this repository at [localhost:6006](http://localhost:6006),
use mise and Bun.

```sh
mise install
bun install --frozen-lockfile
bun run build --filter=@elide-dev/storybook^...
bun run storybook
```

[Edit a file](http://localhost:6006/?path=/story/docs-codeblock--editable),
[replay a terminal session](http://localhost:6006/?path=/story/docs-terminal--recording),
or [step through TypeScript, Kotlin, and Python](http://localhost:6006/?path=/story/docs-codescene--polyglot-debugging)
in a simulated debugger.

The examples below assume a workspace app with the imported packages in its dependencies.

Explore [Software Engineering](./apps/storybook/README.md#software-engineering) for coverage reports, test results, benchmark comparisons, and documentation components.

## Evidence views

Test results, coverage and benchmarks, built to be read all day. Every tile
follows your light or dark setting. Click one to open the live sample.

<table>
<tr>
<td width="50%" valign="top">
<a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-testing-test-report--finished"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/tile-tests-dark.png">
  <img src="./docs/images/tile-tests-light.png" width="100%" alt="A unit test report with one errored and two failed tests of 21, each failure showing its assertion and a diff.">
</picture></a>
<br><a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-testing-test-report--finished"><b>Test report</b></a>
</td>
<td width="50%" valign="top">
<a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-coverage-treemap--directories"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/tile-coverage-dark.png">
  <img src="./docs/images/tile-coverage-light.png" width="100%" alt="A coverage treemap for a compiler at 65.9 percent, with files ordered by missed lines.">
</picture></a>
<br><a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-coverage-treemap--directories"><b>Coverage treemap</b></a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-benchmarking-regression--startup"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/tile-benchmark-dark.png">
  <img src="./docs/images/tile-benchmark-light.png" width="100%" alt="A benchmark comparison where median startup regressed from 20 to 22 milliseconds, with the command to reproduce it.">
</picture></a>
<br><a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-benchmarking-regression--startup"><b>Benchmark regression</b></a>
</td>
<td width="50%" valign="top">
<a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-testing-test-history-matrix--retries"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/tile-history-dark.png">
  <img src="./docs/images/tile-history-light.png" width="100%" alt="A suite history grid of test outcomes across four runs, with one retried failure expanded.">
</picture></a>
<br><a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-testing-test-history-matrix--retries"><b>Flaky test history</b></a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-testing-failure-inspector--full-run"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/tile-failures-dark.png">
  <img src="./docs/images/tile-failures-light.png" width="100%" alt="A failure inspector for a Test262 run of 103 thousand tests, grouping four failures by error message.">
</picture></a>
<br><a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-testing-failure-inspector--full-run"><b>Failure inspector</b></a>
</td>
<td width="50%" valign="top">
<a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-benchmarking-metric-readout--build-summary"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/tile-runs-dark.png">
  <img src="./docs/images/tile-runs-light.png" width="100%" alt="Four test shards with their progress, a sparkline each, and states of active, delayed, stale and disconnected.">
</picture></a>
<br><a href="https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/?path=/story/software-engineering-benchmarking-metric-readout--build-summary"><b>Live run status</b></a>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="#developer-themes"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/tile-vscode-dark.png">
  <img src="./docs/images/tile-vscode-light.png" width="100%" alt="Visual Studio Code in the Elide theme, editing TypeScript with a distinct ink for keywords, functions, types, strings and numbers.">
</picture></a>
<br><a href="#developer-themes"><b>VS Code theme</b></a>
</td>
<td width="50%" valign="top">
<a href="#developer-themes"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/tile-terminal-dark.png">
  <img src="./docs/images/tile-terminal-light.png" width="100%" alt="A terminal in the Elide theme and the Elide Mono font, showing a directory listing, git status, a diff and a test run.">
</picture></a>
<br><a href="#developer-themes"><b>Terminal theme and Elide Mono</b></a>
</td>
</tr>
</table>

[Browse the full Storybook](https://main--6a4bd8c98bbac1cba1fbf0af.chromatic.com/) ·
[See the original control-room study](https://static.elideusercontent.com/samples/control-room/index.html)

## Tuned for software engineering

**The goal:** work in it eight hours a day without fatigue, and spot the one
thing that changed without reading everything else.

### Color means something

| | Color | Means |
| --- | --- | --- |
| 🟧 | Amber | Needs a look: a regression, a failed assertion |
| 🟥 | Red | An error, a crash, data you would lose |
| 🟩 | Green | Good: improved, or a target met |
| 🟪 | Violet | Yours to act on: a button, a link, focus |

- **Everything else stays muted,** so a signal is found at a glance.
- **Red is scarce.** A screen full of red teaches you to ignore it.
- **Never color alone.** Each signal also has a mark, a letter or an exit code.
- **A state is not an outcome.** An edited file gets a quiet ink and an `M`, not a warning.

### Built for every kind of color vision

About 1 in 12 men has a color vision deficiency. One attribute, or one theme
choice, swaps the status colors for a set that stays distinct.

<table>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/vision-typical-dark.png">
  <img src="./docs/images/vision-typical-light.png" width="100%" alt="The coverage treemap with the typical palette.">
</picture>
<br><b>Typical</b><br>Green is good, red is bad
</td>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/vision-protanopia-dark.png">
  <img src="./docs/images/vision-protanopia-light.png" width="100%" alt="The coverage treemap with the protanopia and deuteranopia palette.">
</picture>
<br><b>Protanopia and deuteranopia</b><br>Good becomes a vivid blue
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/vision-tritanopia-dark.png">
  <img src="./docs/images/vision-tritanopia-light.png" width="100%" alt="The coverage treemap with the tritanopia palette.">
</picture>
<br><b>Tritanopia</b><br>Amber lightens, the low tier deepens
</td>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/vision-achromatopsia-dark.png">
  <img src="./docs/images/vision-achromatopsia-light.png" width="100%" alt="The coverage treemap with the achromatopsia palette.">
</picture>
<br><b>Achromatopsia</b><br>No hue: lightness alone orders the tiers
</td>
</tr>
</table>

- **Components:** set `data-eld-color-vision="protanopia"` on the page or any region.
- **Themes:** every editor and terminal theme ships in [all four variants](#developer-themes).
- **Only status colors change.** Layout, type and brand stay the same.
- **Checked in the build.** Tests simulate each deficiency and fail when two signals get too close.

### Detail on demand

```mermaid
flowchart LR
  A["<b>24k</b> tests"] -- hover --> B["<b>24,101</b>"] -- open --> C["Every row"]
```

The resting state shows what fits. Exact figures, library stack frames and
raw samples appear on hover, focus or tap.

### It steps down, never breaks

```mermaid
flowchart LR
  A["OKLCH"] --> B["Display P3"] --> C["24-bit sRGB"] --> D["16 colors"] --> E["No color"]
```

One design, from a wide-gamut browser down to a sixteen-color terminal. With
no color at all, the marks and letters still carry the meaning.

### Built on control-room standards

Operators watch dense displays for long shifts. That field has rules, and we
use the ones with evidence behind them.

| Source | What we take |
| --- | --- |
| [NUREG-0700](https://www.nrc.gov/reading-rm/doc-collections/nuregs/staff/sr0700/index), US Nuclear Regulatory Commission | Interface review guidelines for long-shift operators |
| ANSI/ISA-101 and the *High Performance HMI Handbook* | A muted field, with color kept for what is abnormal |
| ANSI Z535.1 | Fixed meanings for red, amber and green |
| WCAG | Contrast, checked in the build for every release |
| Faber Birren | Seafoam green. This one is taste, and we say so |

### One job per font

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/typography-dark.png">
  <img src="./docs/images/typography-light.png" width="100%" alt="Six fonts, each shown doing its job. Geist sets a large 98.6 percent. Instrument Sans sets a heading. Inter sets a sentence of labels and prose. Google Sans Flex sets three rows of right-aligned figures. JetBrains Mono sets four lines of TypeScript with ligatures. Elide Mono sets a terminal prompt with a branch icon and a test run.">
</picture>

Hierarchy comes from type and space, not from boxes or capitals. Elide Mono
is our own build: a narrower cell than JetBrains Mono, with ligatures and
Nerd Font icons in one family.

[Read the full design guidance](./docs/design-guidance.md) for the rules, the
evidence and the options we set aside.

## Browser distributions

See [versioned CDN downloads](./docs/cdn.md) for standalone Web Components, design tokens, package archives and signed releases.

## Developer themes

[Download all Elide themes](https://github.com/elide-dev/components/releases/latest/download/elide-themes.zip)
and unzip the archive, or choose individual files below. Each release includes
light and dark variants built from Elide’s control-room palette.

| Tool | Put the files in | Then |
| --- | --- | --- |
| VS Code | Install `elide-themes.vsix` | **Preferences: Color Theme** → Elide Light or Elide Dark |
| Ghostty, Rex | `~/.config/ghostty/themes/` | `theme = dark:elide-dark.ghostty,light:elide-light.ghostty` |
| Claude Code | `~/.claude/themes/` as `elide-light.json`, `elide-dark.json` | `/theme` |
| Codex CLI | `~/.codex/themes/` | `/theme` |
| Oh My Zsh | `~/.oh-my-zsh/custom/themes/` | `ZSH_THEME="elide"` |
| Pi | `~/.pi/agent/themes/` as `elide-light.json`, `elide-dark.json` | `pi --use-theme elide-light/elide-dark` |
| Oh My Pi | `~/.omp/agent/themes/` as `elide-light.json`, `elide-dark.json` | **Settings → Appearance** |
| Antigravity CLI | `~/.gemini/antigravity-cli/themes/` | `/theme` |
| Mermaid | Import the JSON in your page | `mermaid.initialize(theme)` |
| Fonts | Extract `elide-fonts.zip` | `bash install.sh` or `.\install.ps1` |

Each tool has its own steps below. Three things apply to all of them.

- **Match light to light.** A terminal program does not follow the terminal
  when it changes appearance. If the terminal is light and a tool inside it
  still uses the dark theme, its quiet text turns pale and hard to read.
  Select the same variant in both.
- **Fonts first.** Install the fonts and restart the application before you
  select them. On Windows, some terminals list only fonts installed for all
  users. If one cannot find Elide Mono, select the TTFs in `desktop` and
  choose **Install for all users**.
- **Use your own configuration directory.** If you set `CLAUDE_CONFIG_DIR`,
  `CODEX_HOME`, `ZSH_CUSTOM` or `XDG_CONFIG_HOME`, the themes go under that
  directory in place of the default shown.

**Color vision.** The ZIP and VSIX include `protanopia`, `deuteranopia`,
`tritanopia` and `achromatopsia` alongside the standard pair. Only error,
warning and success colors change. Protanopia and deuteranopia share the
red-green palette. The settings follow the [component guidance](https://github.com/elide-dev/components/blob/main/docs/design-guidance.md#accessibility-and-color-vision).

Use the same steps below with a suffix on both the source and installed name.
For example, copy `elide-dark-protanopia.pi.json` to `elide-dark-protanopia.json`
and select `elide-dark-protanopia`. In VS Code select **Elide Dark Protanopia**.
Use the matching Ghostty or VS Code terminal palette for Oh My Zsh. Programs
using ANSI red, yellow or green will inherit those colors for any use of
those slots. Keep labels, marks or exit codes alongside color.

**Offline fonts.** Download and extract [elide-fonts.zip](https://github.com/elide-dev/components/releases/latest/download/elide-fonts.zip).
From the extracted folder, run `bash install.sh` on macOS or Linux, or
`.\install.ps1` in Windows PowerShell. Restart the editor and terminal.
Both installers verify the TTFs and install for the current user. The prompt
uses symbols that every monospace face here has (`❯ ✕`), so it reads the same
in any of them.

Use **JetBrains Mono** for source code, **Elide Mono** in the terminal, where
its narrower cell fits more columns, **Inter** for labels, **Geist** for headline
numbers and **Google Sans Flex** for numeric columns. The bundle also includes
**Instrument Sans** and **Noto Sans Arabic**. For offline web use, keep
`web/` intact and load `web/fonts.css` to use the variable WOFF2 subsets.
The enclosed guide covers OpenType features, system rendering and licenses.

Elide Mono r3 keeps prompt icons and text marks like ✓ in one cell and
lets the system emoji font draw ✅ and ❌. Keep font fallback enabled.
To upgrade from r1 or r2, remove the four old Elide Mono faces, run the installer
again and restart the terminal. Open `icons.html` in the extracted folder
to search and copy 10,616 Nerd Fonts icons and the Elide outline offline.
Try `printf '\ue106  Elide\n'` in Bash. The [font guide](scripts/themes/fonts/README.md#use-the-elide-mark)
lists the small-size variants and the matching SVGs in `web/marks/`.

**VS Code.** Download [elide-themes.vsix](https://github.com/elide-dev/components/releases/latest/download/elide-themes.vsix).
Run `code --install-extension ./elide-themes.vsix` or use **Extensions: Install
from VSIX…**. In **Preferences: Color Theme** select **Elide Light** or
**Elide Dark**. In Settings, set `editor.fontFamily` to
`'JetBrains Mono', 'Elide Mono'` and `terminal.integrated.fontFamily` to
`'Elide Mono'`. Source code is the one place where the themes use color to
direct attention inside the text: keywords, functions, types, strings and
numbers each have an ink, all at one lightness.

**Mermaid.** Download [Light](https://github.com/elide-dev/components/releases/latest/download/elide-light.mermaid.json)
or [Dark](https://github.com/elide-dev/components/releases/latest/download/elide-dark.mermaid.json).
Import the JSON as a [Mermaid theme configuration](https://mermaid.js.org/config/theming.html).
Load the Inter web font before drawing so the renderer measures the intended glyphs.
For a transparent SVG, use the theme background on the surrounding element.

```js
import mermaid from "mermaid";
import theme from "./elide-dark.mermaid.json" with { type: "json" };

await document.fonts.load('16px "Inter Variable"');
mermaid.initialize({ ...theme, startOnLoad: false });
for (const diagram of document.querySelectorAll(".mermaid")) {
  diagram.style.backgroundColor = theme.themeVariables.background;
}
await mermaid.run();
```

To mark outcomes in a flowchart, append the matching
[Light](https://github.com/elide-dev/components/releases/latest/download/elide-light.mermaid.mmd)
or [Dark](https://github.com/elide-dev/components/releases/latest/download/elide-dark.mermaid.mmd)
class definitions to its source. For example, add `class Publish elide-success`,
`class Review elide-warning` or `class Failed elide-error` on separate lines.
The border changes and the node keeps its label.

**Ghostty.** Save [Light](https://github.com/elide-dev/components/releases/latest/download/elide-light.ghostty)
and [Dark](https://github.com/elide-dev/components/releases/latest/download/elide-dark.ghostty)
in `${XDG_CONFIG_HOME:-$HOME/.config}/ghostty/themes/`, creating that
directory if needed. Add these lines to your [Ghostty configuration](https://ghostty.org/docs/features/theme)
and reload it to follow system appearance.

```ini
font-family = Elide Mono
theme = dark:elide-dark.ghostty,light:elide-light.ghostty
```

The theme sets `minimum-contrast = 4.5`, which keeps text readable when a
program draws it on a colored cell. Terminals that read Ghostty themes, such
as Rex, use the same files.

On a wide-gamut Mac, the ZIP also has `elide-light.p3.ghostty` and
`elide-dark.p3.ghostty`. They hold the same colors as Display P3 values and
set `window-colorspace = display-p3`. Everywhere else, use the files above:
their 24-bit values are the palette reduced to sRGB without a change of hue.

**Pi.** Download [Light](https://github.com/elide-dev/components/releases/latest/download/elide-light.pi.json)
and [Dark](https://github.com/elide-dev/components/releases/latest/download/elide-dark.pi.json).
Install them in [Pi’s theme directory](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/themes.md).

```sh
mkdir -p ~/.pi/agent/themes
cp elide-light.pi.json ~/.pi/agent/themes/elide-light.json
cp elide-dark.pi.json ~/.pi/agent/themes/elide-dark.json
pi --use-theme elide-light/elide-dark
```

Use `/settings` to keep the selection across sessions.

**Oh My Pi.** Download [Light](https://github.com/elide-dev/components/releases/latest/download/elide-light.omp.json)
and [Dark](https://github.com/elide-dev/components/releases/latest/download/elide-dark.omp.json).
From the download directory, copy them to your [profile’s themes directory](https://github.com/can1357/oh-my-pi/blob/main/docs/theme.md)
under their theme names. For the default profile, run

```sh
mkdir -p ~/.omp/agent/themes
cp elide-light.omp.json ~/.omp/agent/themes/elide-light.json
cp elide-dark.omp.json ~/.omp/agent/themes/elide-dark.json
```

Restart `omp` and open **Settings → Appearance**. Set **Light Theme** to
`elide-light` and **Dark Theme** to `elide-dark`. Pair them with a matching
terminal background.

**Oh My Zsh.** Save [elide.zsh-theme](https://github.com/elide-dev/components/releases/latest/download/elide.zsh-theme)
under `${ZSH_CUSTOM:-$HOME/.oh-my-zsh/custom}/themes/`. In `~/.zshrc`,
set `ZSH_THEME="elide"` before the line that loads `oh-my-zsh.sh`, then
start a new shell. The prompt uses the terminal’s ANSI palette and shows
the exit code when a command fails.

**Antigravity CLI (`agy` 1.6.1+).** Save [Light](https://github.com/elide-dev/components/releases/latest/download/elide-light.agy.json)
and [Dark](https://github.com/elide-dev/components/releases/latest/download/elide-dark.agy.json)
in `~/.gemini/antigravity-cli/themes/`. Open [`/theme`](https://antigravity.google/docs/themes/?tab=cli)
and choose **Elide Light** or **Elide Dark**. For automatic switching, select
**Adaptive** under **/config → Color Scheme** and assign both variants.
The schemes leave the terminal background under your terminal’s control.

**Claude Code.** Save [Light](https://github.com/elide-dev/components/releases/latest/download/elide-light.claude.json)
and [Dark](https://github.com/elide-dev/components/releases/latest/download/elide-dark.claude.json)
as `elide-light.json` and `elide-dark.json` in `~/.claude/themes/`.
Run [`/theme`](https://code.claude.com/docs/en/terminal-config#create-a-custom-theme)
and select the Elide variant matching your terminal background.
Claude Code inherits any remaining colors from the corresponding built-in preset.

**Codex CLI.** Save [Light](https://github.com/elide-dev/components/releases/latest/download/elide-light.tmTheme)
and [Dark](https://github.com/elide-dev/components/releases/latest/download/elide-dark.tmTheme)
in `${CODEX_HOME:-$HOME/.codex}/themes/`. Choose `elide-light` or `elide-dark`
in [`/theme`](https://learn.chatgpt.com/docs/cli-customization#syntax-highlighting-and-themes).
These TextMate themes color fenced code and diffs. The surrounding interface
uses Codex and terminal colors.

## Theme development

Run `bun run build:themes` to generate the archives in `dist/themes/`.
Run `bun run preview:themes ghostty mermaid` to capture light and dark PNGs
and open `dist/theme-previews/index.html` to inspect them. Repeat with
`THEME_VARIANT=tritanopia` to add that pair to the gallery.
The [screenshot guide](scripts/themes/README.md) lists dependencies and
commands for VS Code and the other targets.

## Package previews

Pull requests from this repository and pushes to `main` publish previews of
`@elide-dev/components`, `@elide-dev/elements`, and `@elide-dev/code-core`
through [pkg.pr.new](https://github.com/stackblitz-labs/pkg.pr.new). Use the
install command in the **Package previews** workflow summary or the PR comment.
For example, in a React 19 project with Tailwind CSS 4, replace `COMMIT_SHA`
with the full commit hash.

```sh
bun add https://pkg.pr.new/elide-dev/components/@elide-dev/components@COMMIT_SHA
```

The UI preview pulls in the other two packages from the same commit. These
public builds are separate from npm releases.
To enable publishing, install the [pkg.pr.new GitHub App](https://github.com/apps/pkg-pr-new)
on this repository.

## React

Import [`@elide-dev/components`](./packages/ui/src/index.ts) and process its stylesheet with
Tailwind CSS 4. It includes the default colors, font stacks, and component styles.

```tsx
import { useState } from "react";
import "@elide-dev/components/styles.css";
import { CodeBlock, Terminal } from "@elide-dev/components";

export function Hello() {
  const [code, setCode] = useState('console.log("Hello, Elide!");');

  return (
    <>
      <CodeBlock
        filename="hello.ts"
        lang="ts"
        code={code}
        editable
        onCodeChange={setCode}
      />
      <Terminal code={"$ elide run hello.ts\nHello, Elide!"} />
    </>
  );
}
```

The terminal displays a transcript. Its copy button puts only `elide run hello.ts`
on the clipboard. Edits stay in React state. This example doesn’t run the code.

- **Code and playback.** [CodeBlock](./packages/ui/src/stories/CodeBlock.stories.tsx)
  supports Shiki highlighting, diffs, annotations, and type hovers.
  [Terminal](./packages/ui/src/stories/Terminal.stories.tsx) renders ANSI output
  and plays asciinema recordings. Both have portable counterparts.
- **Navigation and search.** Pair a [sidebar](./packages/ui/src/stories/Sidebar.stories.tsx)
  with a [table of contents](./packages/ui/src/stories/TableOfContents.stories.tsx)
  and a keyboard-driven [command palette](./packages/ui/src/stories/CommandPalette.stories.tsx).
- **Forms and overlays.** [NativeSelect](./packages/ui/src/stories/NativeSelect.stories.tsx)
  uses real HTML options and the platform picker.
  [AnchoredPopover](./packages/ui/src/stories/AnchoredPopover.stories.tsx) uses CSS
  anchor positioning where available and falls back to floating placement.
- **Languages and layout.** [Load one of 12 locales](./docs/internationalization.md)
  with `I18nProvider`. Keyboard navigation and portals follow text direction.
  Use `data-eld-landmark` to identify regions across translations.

For a custom UI, start with [design tokens](./packages/tokens/README.md) and
[brand artwork](./packages/brand/README.md). Both work independently of React.

[Shared timing](./docs/timing.md) covers synchronized playback, chart pointer
input, offscreen rendering and worker computation via `@elide-dev/components/timing`.

### Summarized numbers

Pass raw quantities to `SummaryNumber` for inline text and `NumberCard` for
a single labeled figure. Mount one `HintLayer` per page. In English, **24k**
reveals **24,101** on hover, focus or tap. Use `exact` to keep all digits
visible. See [progressive disclosure](docs/design-guidance.md#summarized-numbers)
for the rules on thresholds, comparisons and tables.

```tsx
import { HintLayer, NumberCard, SummaryNumber } from "@elide-dev/components";

function RunSummary() {
  return <>
    <HintLayer />
    <p>Ran <SummaryNumber value={24_101} /> tests.</p>
    <NumberCard label="Requests" value={1_204_024} />
  </>;
}
```

### Preact

Use `preact/compat` in the browser and on the server. The [Preact app](./apps/preact)
shows the [Vite aliases and SSR setup](./apps/preact/vite.config.mjs) and
[TypeScript paths](./apps/preact/tsconfig.json). See the
[integration guide](./docs/integration.md#preact) for other bundlers.

## Web Components

Add a copyable command to a plain HTML page with [`@elide-dev/elements`](./packages/elements/README.md).
Import just the tag you need in your browser bundle. These Lit elements work
without React or Tailwind.

```js
import "@elide-dev/elements/tokens.css";
import "@elide-dev/elements/define/copy-command";
```

```html
<eld-copy-command command="elide run hello.ts" label="Copy command"></eld-copy-command>
```

| Tag | What it brings to a page |
| --- | --- |
| [`<eld-summary-number>` and `<eld-number-card>`](./packages/elements/README.md#summary-numbers-and-cards) | Localized counts with exact disclosure in the shadow root |
| [`<eld-copy-command>`](./packages/elements/README.md#copy-command) | A localized copy button that leaves the prompt behind |
| [`<eld-code-block>`](./packages/elements/README.md#portable-code-and-recordings) | Source text or precomputed Shiki tokens |
| [`<eld-terminal>` and `<eld-playback>`](./packages/elements/README.md#portable-code-and-recordings) | ANSI output and recordings using the [same playback engine](./packages/code-core) as React |
| [`<eld-select>`](./packages/elements/README.md#form-associated-select-pilot) | A single-select pilot with form submission, reset, and required validation |

### Shadow DOM

Embedding a demo in a page that already has its own component library?
The `define/` entry points register tags for the whole document. For a local
registration, give [`@elide-dev/islands`](./packages/islands/README.md) the definition
function instead. Each island gets a shadow root, a registry, and a portal target.

```ts
import { defineCopyCommand } from "@elide-dev/elements/copy-command";
import { createIsland, supportsScopedRegistry } from "@elide-dev/islands";

export function mountExample(host: HTMLElement) {
  if (!supportsScopedRegistry()) {
    const fallback = document.createTextNode("elide run hello.ts");
    host.append(fallback);
    return () => fallback.remove();
  }
  const island = createIsland(host, { define: [defineCopyCommand] });
  const command = island.create("eld-copy-command");
  command.setAttribute("command", "elide run hello.ts");
  island.mount.append(command);
  return () => island.dispose();
}
```

Call the returned cleanup function when removing the demo. Third-party elements
can join the same island if they accept a registry. For React, `createReactIsland`
owns the root and `IslandContext` keeps Elide overlays inside it. Pass `island.portal`
to other libraries that accept a portal target. Shadow DOM shares the page’s
JavaScript environment. Use a sandboxed iframe for untrusted code.

## AI and agents

### Find a component and test it

An agent can look up a component without starting a server. After the quick
start build, inspect one record from the repository root.

```sh
node -p "require('./packages/ui/dist/catalog/CopyCommand.json')"
```

The record includes the import, required `command` prop, example, story path,
and matching HTML tag. Discover names in `@elide-dev/components/components.json` and read
`@elide-dev/components/catalog/<Name>.json` for details. For element properties and CSS parts,
use `@elide-dev/elements/custom-elements.json`. Check the TypeScript declarations
for overloads and inherited attributes.

To read or save component props, use [the Protobuf and typed JSON API](./proto/README.md)
at `@elide-dev/components/proto`. Each catalog record includes the message's `typeName` and
a `hostOnly` list for props supplied locally. The `elements` index in
`components.json` maps custom element tags to their property messages.

With Storybook running, [`.mcp.json`](./.mcp.json) connects compatible clients to
[Storybook MCP](./apps/storybook/MCP.md) at `http://localhost:6006/mcp`.
Try this with the [component discovery skill](./.agents/skills/elide-components/SKILL.md).

> Find the Button interaction story, show me its source, open a preview, and
> run its interaction and accessibility checks.

### Give readers a page they can take with them

[`AiActions`](./packages/ui/src/stories/AiActions.stories.tsx) adds **Copy as Markdown**
and optional links to Claude, ChatGPT, or another destination you choose.
[`@elide-dev/apidocs`](./packages/apidocs/README.md) generates HTML and Markdown
from the same API model, along with `llms.txt`, `llms-full.txt`, and `api.json`.

For browser agents, opt in with `webMcp: true` on the documentation theme.
[Experimental WebMCP](./packages/apidocs/README.md#experimental-webmcp) exposes
two read-only tools on supported browsers. `search_docs` searches the current
version, and `get_docs_page` returns page metadata and links. Ordinary links
and Markdown work with the feature off.

## Social cards

Link previews that carry the page's data, 1200 × 630, drawn at build time.
These use sample data.

<table>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/card-pull-request-dark.png">
  <img src="./docs/images/card-pull-request-light.png" width="100%" alt="Pull request card. State, checks, reviews, the diff, and a before and after">
</picture>
<br><b>Pull request</b><br>State, checks, reviews, the diff, and a before and after
</td>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/card-release-dark.png">
  <img src="./docs/images/card-release-light.png" width="100%" alt="Release card. Download sizes per platform, commits and contributors">
</picture>
<br><b>Release</b><br>Download sizes per platform, commits and contributors
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/card-repository-dark.png">
  <img src="./docs/images/card-repository-light.png" width="100%" alt="Repository card. Stars, forks, issues and every language by share">
</picture>
<br><b>Repository</b><br>Stars, forks, issues and every language by share
</td>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/card-package-dark.png">
  <img src="./docs/images/card-package-light.png" width="100%" alt="Package card. What a page downloads, per entry point">
</picture>
<br><b>Package</b><br>What a page downloads, per entry point
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/card-benchmark-dark.png">
  <img src="./docs/images/card-benchmark-light.png" width="100%" alt="Benchmark card. Each runtime as a bar from zero, with its factor">
</picture>
<br><b>Benchmark</b><br>Each runtime as a bar from zero, with its factor
</td>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/card-tests-dark.png">
  <img src="./docs/images/card-tests-light.png" width="100%" alt="Test report card. Pass rate, its trend, and failures apart from errors">
</picture>
<br><b>Test report</b><br>Pass rate, its trend, and failures apart from errors
</td>
</tr>
</table>

- **One contract.** A title, an optional state, a headline figure or a table of bars, up to five numbers, a diff and a language bar. A card draws what it has.
- **Color is for outcomes.** Green, amber and red each come with a mark. A removed line or an open pull request stays neutral.
- **No browser.** [`@elide-dev/apidocs`](./packages/apidocs/README.md) draws them with Takumi, in light or dark, in your theme's colors.

```ts
import { BRAND_INK, statCardMarkup } from "@elide-dev/apidocs";

const card = statCardMarkup({
  ink: BRAND_INK.light,
  state: { label: "Latest", icon: "tag" },
  kind: "Release",
  title: "Elide 1.0.0",
  table: { title: "Downloads", unit: "compressed", rows: [
    { label: "linux-amd64.tgz", value: "48.2 MB", weight: 48.2 },
    { label: "macos-arm64.tgz", value: "44.1 MB", weight: 44.1 },
  ] },
  stats: {
    metrics: [{ value: 214, label: "commits", icon: "commit" }],
    diff: { added: 48_210, removed: 12_904, files: 1_318 },
    languages: [{ name: "Kotlin", weight: 52 }, { name: "Java", weight: 21 }],
  },
});
```

For a guide or a code sample, [`@elide-dev/graphics`](./packages/graphics/README.md)
highlights the example with Shiki and captures it in Chromium.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/images/card-code-dark.png">
    <img src="./docs/images/card-code-light.png" width="560" alt="A guide card titled Run your first TypeScript file, with two highlighted lines of TypeScript.">
  </picture>
</p>

<details>
<summary>Generate a code card</summary>

Follow the [build and Chromium setup](./CONTRIBUTING.md#setup). Serve
`public/cards` at the supplied URL and pass `theme` to the docs renderer.

```ts
import { renderCards } from "@elide-dev/graphics";

const socialImages = await renderCards({
  "guides/hello": {
    kind: "Code",
    title: "Run your first TypeScript file",
    language: "shell",
    source: "elide run hello.ts",
  },
}, "public/cards", new URL("https://example.org/cards/"));

const theme = { extends: "elide", socialImages };
```

</details>

## Contributing

Start with the [contributor guide](./CONTRIBUTING.md) for setup, focused tests,
accessibility checks, and visual review. The [Codecov badge](./codecov.yml)
combines unit and Storybook browser coverage for
[UI components](./packages/ui/src/components).

[Get help](./SUPPORT.md) · [Code of conduct](./CODE_OF_CONDUCT.md) · [Report a vulnerability](./SECURITY.md) · [Governance](./GOVERNANCE.md)

[Architecture](./ARCHITECTURE.md) · [Component inventory](./COMPONENTS.md) · [Integration and benchmarks](./docs/integration.md) · [Visual CI](./apps/storybook/CI.md) · [Performance gates](./docs/performance-gates.md)

## License

Use Elide Components under the [Apache License 2.0](./LICENSE-APACHE) or the
[MIT License](./LICENSE-MIT), at your option. See [LICENSE](./LICENSE).
