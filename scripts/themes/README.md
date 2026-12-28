# Capture developer theme previews

Run the commands from the repository root on Linux. The scripts launch the
installed applications in Xvfb or headless Chromium and save one PNG per
mode. For installation on your own desktop, see [Developer themes](../../README.md#developer-themes).

## Prepare the files

Use the Node.js and Bun versions in [mise.toml](../../mise.toml).

```sh
bun install --frozen-lockfile
bun run build:themes
```

The capture scripts read the generated files in `dist/themes/`, including
the JetBrains Mono and Symbols Nerd Font Mono desktop faces in `elide-fonts.zip`. They use temporary
profiles and leave your installed fonts and editor settings alone. Rebuild
after editing a theme.

The desktop and terminal scripts need Bash, `unzip`, Fontconfig, `xvfb-run`, Xvfb and `xauth`.
Run `bun run preview:themes` to capture every target, or pass only the
targets you have installed. The default output is `dist/theme-previews/`.
To compare builds, keep the first capture in a separate directory.

```sh
PREVIEW_DIR=dist/before bun run preview:themes ghostty mermaid
```

### Compare color vision variants

```sh
for vision in standard protanopia deuteranopia tritanopia achromatopsia; do
  THEME_VARIANT="$vision" bun run preview:themes ghostty mermaid
done
```

Open `dist/theme-previews/index.html` in a browser. The standalone page embeds
all the matching pairs in the directory. Switch the color vision setting or
mode, select an image to enlarge it, use the arrow keys to move between
captures and press Escape to close. These are the real color values sent to
each application. Use the token tests to check the simulated differences.

Run `bun scripts/themes/gallery.ts dist/theme-previews` to rebuild just the page.
The optional `bun run preview:themes numbers` target captures the inline and
card stories from a local `bun run build-storybook` build in the standard modes.

## Mermaid

Use Playwright Chromium and `unzip`. The command renders a flowchart and a
sequence diagram offline with the release JSON, its flowchart status classes, the bundled Inter WOFF2 and
the Mermaid version installed by the API docs workspace. It verifies the
status borders, label color and font and writes `mermaid-light.png` and `mermaid-dark.png`.

```sh
bun packages/apidocs/node_modules/playwright/cli.js install chromium --only-shell
node scripts/themes/capture-mermaid.mjs
```

## VS Code

Use a desktop Linux build of VS Code. The script uses Playwright from the
Storybook workspace to drive Electron. Set `VSCODE_BIN` to the executable
with a sibling `bin/code` launcher. The default is `/usr/share/code/code`.

```sh
VSCODE_BIN=/opt/VSCode-linux-x64/code bash scripts/themes/capture-vscode.sh
```

The script installs the generated VSIX in a temporary extensions directory,
opens [a TypeScript file with one intentional type error](vscode/summary.ts.fixture), checks the active colors and font,
then selects a line for `vscode-light.png` and `vscode-dark.png`.

## Ghostty and Oh My Zsh

Use the Linux GTK build of Ghostty with X11 and software OpenGL support.
Install Zsh, `xwininfo` and ImageMagick 7 with both `import` and `magick`
on `PATH`.

```sh
bash scripts/themes/capture-ghostty.sh
```

The two `ghostty-*.png` images show the packaged Oh My Zsh prompt running
in Zsh with sample build output and a nonzero exit code. The fixture sources
`elide.zsh-theme` directly, so it works without an Oh My Zsh installation.

## Terminal applications

Install the CLI for each preview you need. These fixtures use `unshare`
from util-linux and require permission to create user and network namespaces.
Codex also needs `tmux`. Each CLI starts offline in a temporary home directory.
The fixtures use local data, with no sign-in or model request.

```sh
bun run preview:themes pi omp agy claude codex
```

| PNG prefix | What to check |
| --- | --- |
| `pi`, `omp` | Pi and Oh My Pi open a copy of the same [example session](fixtures/example.jsonl). Check the prose, edit diff and prompt in each application. |
| `agy` | Antigravity CLI shows its signed-out welcome screen. The application controls its logo and branding. |
| `claude` | Claude Code shows its onboarding theme picker. Colors without an override come from the built-in light or dark preset. |
| `codex` | Codex opens its syntax theme picker. The TextMate theme controls code and diff highlighting. The surrounding interface also uses Codex and terminal colors. |

The terminal script checks the Ghostty configuration, font, background and
presence of rendered content. Inspect each image to confirm the intended CLI
screen appeared. Newer versions may change a picker, startup timing or text
wrapping. Adjust `PREVIEW_COLUMNS` and `PREVIEW_ROWS` to fit the output within
the 2100 × 1200 virtual display.
