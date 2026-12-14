# Elide Storybook

[Start the catalog](../../README.md#quick-start). Open **Settings → Toggle light/dark theme**
beside the Elide logo or press **Alt+Shift+T**. This switches the sidebar,
toolbar, panels, Docs and preview together. Use the toolbar’s **Color theme**
menu to choose **Light**, **Dark** or **System** (the default). Explicit choices
travel with the Storybook URL. The logo opens [Elide Components](https://components.elide.help).

The viewport menu includes 320 and 390 px phones,
a 768 px tablet, and a 1280 px desktop. Measure and Outline help diagnose
spacing at those sizes.

The sidebar starts with **Software Engineering**, followed by **Composites**
and **Primitives**. Look under **Foundations** for brand assets and
internationalization.

## Inspect a component

- Open [Button Docs](http://localhost:6006/?path=/docs/primitives-button--docs)
  for props, editable controls, and source. Add `tags: ["autodocs"]` to a
  component’s story metadata for a reference page. CopyCommand and NativeSelect
  also have examples. Keep stories that require full-page portals or global
  setup in the standalone canvas.
- In [Button Primary](http://localhost:6006/?path=/story/primitives-button--primary),
  use **Pseudo States** to inspect hover, active, or focus-visible styling.
  Clear the overrides before checking interactions. The addon simulates CSS
  selectors. Use real keyboard input to check focus order and native behavior.
- Use **Accessibility** for automated checks and **Interactions** to replay
  a story’s `play` steps. The [MCP guide](./MCP.md) explains how to run
  focused checks from an agent. See [visual CI](./CI.md) for snapshot review.

## Compose another Storybook

Run a trusted library’s Storybook on port 6007, then start this catalog from
the repository root with a named [Storybook ref](https://storybook.js.org/docs/sharing/storybook-composition/).

```sh
ELIDE_STORYBOOK_REFS='{"kit":{"title":"Upstream kit","url":"http://127.0.0.1:6007"}}' bun run storybook
```

Open [the catalog](http://localhost:6006) and expand **Upstream kit** in the
sidebar. To try this with two copies of Elide, first run `bun run build-storybook`,
then serve the result from a separate terminal.

```sh
cd apps/storybook
bun run vite preview --outDir storybook-static --host 127.0.0.1 --port 6007 --strictPort
```

The JSON object accepts multiple entries. Give each a stable lowercase ID
using letters, digits, and hyphens, starting with a letter. Leave `local` for
this catalog. For a hosted library, use the HTTPS base URL, including its path
prefix. The host needs to allow this manager to read its index and embed its
preview. A URL pointing at a single story will not work.

No additional catalogs are configured by default. Restart after changing the
variable. For a static deployment set it when running `bun run build-storybook`.
The build checks each URL and embeds it in public output. Keep credentials,
private paths, and local development URLs out of published builds. Turbo keys
the output by this setting.

### From a reference to a local component

1. Inspect the upstream story, its states, and accessibility behavior. The
   upstream iframe owns its runtime, styles, and globals.
2. To customize it, add the library to the consuming workspace and import its
   public API in a local wrapper. Map appearance to [Elide tokens](../../packages/tokens/README.md).
   For custom elements that accept a registry, use [an island](../../packages/islands/README.md)
   to keep tags and portals local.
3. Add a local story with the same example inputs and compare both versions.
   Local stories participate in Vitest and Chromatic. Composed stories stay
   with the upstream project. Composition does not install dependencies or
   copy source code.

For an agent workflow see [composed documentation](./MCP.md#composed-documentation).

## Software Engineering

Coverage, Testing, and Benchmarking use fixed sample data in
[story-only examples](../../packages/ui/src/stories/software-engineering).
Docs brings together the documentation components from `@elide-dev/components`, including
API signatures, interactive code samples, and terminal recordings.

| Category | Example | What to try |
| --- | --- | --- |
| Coverage | [Line report](http://localhost:6006/?path=/story/software-engineering-coverage-line-report--by-file) | Compare the weighted total with individual files. Turn off `measured` to distinguish a missing upload from zero coverage. |
| Testing | [Test run](http://localhost:6006/?path=/story/software-engineering-testing-test-run--mixed-results) | Toggle **Failures only** with the keyboard and inspect the assertion diff. |
| Benchmarking | [Comparison](http://localhost:6006/?path=/story/software-engineering-benchmarking-comparison--build-phases) | Compare median phase times against one shared scale. Each delta also has a text label. |
| Docs | [CodeBlock](http://localhost:6006/?path=/story/docs-codeblock--editable) | Edit Main.kt and press **Ctrl+Enter** to run the example. |

Use `Software Engineering/<category>/<component>` as the story title when
adding another example. When moving a component, set its metadata `id`
to the original URL prefix so existing links keep working.

## Component metadata

The **Lab** badge marks experimental examples and **WC** marks custom elements.
Filter by `experimental`, `web-component`, or `shadow-dom` in the tag menu.
Use **Open source file** to read a story or its component on GitHub. CI links
to the revision it built. The local server also offers an editor shortcut.
For new stories without a matching kebab-case component, use a nested story
folder for examples or add a mapping in [sources.ts](.storybook/sources.ts).

## Host CSS and Shadow DOM

Open **Foundations → Isolation → Host styles** and use **Cascade Disco** to
change inherited properties on the preview body. These fixtures keep theme
tokens but skip the catalog’s font and color wrapper. Try RTL or letter spacing.
The shadow fixture injects a host rule hiding buttons. The copy action should
stay visible and its command should read left to right.

## Profile a story

Run `bun run storybook` locally and open **⚡ Performance** in Canvas.
Try editing **CodeBlock → Editable**, then replay **Terminal → Recording**.
Watch React commits, slow frames, input latency and layout shifts during the
interaction. Browser support varies by metric. Use these development readings
to locate work, then confirm timings in a production build. The profiler is
excluded from static builds, Chromatic and Vitest.

## Review with an agent

Run `bun run storybook:review` to enable CoLab on the local server. Use
**Collections** to arrange Elide stories, set viewport sizes and pin feedback
to elements. See [agent-assisted visual review](./MCP.md#agent-assisted-visual-review)
for the two MCP endpoints and the local-only review workflow.

## Record interactions and mock APIs

In local development open **Interaction Recorder**, start recording, interact
with a component and stop. Review the generated `play` steps and selectors,
then add assertions for the behavior you expect. Run `bun run --cwd apps/storybook test`.

**Software Engineering → Testing → Run status** uses the CSF 3 loader from
`msw-storybook-addon` only for those examples. Complete, Loading, Unavailable
and Retry cover success, a pending run, a server error and recovery. Refresh
the checked-in worker with `bunx msw init public --save` from `apps/storybook`
when updating MSW.

## Design tokens

Open **Foundations → Design tokens**. Select a swatch to copy a CSS reference
or a TypeScript expression for `import { tokens } from "@elide-dev/tokens"`.
Semantic Colors measures rendered text on opaque surfaces in the active theme.
The ratio covers that pair only. Typography, Shape and Space, and Motion
show the fonts, radii, Tailwind spacing, button shadows and transitions.

## Live TSX playground

Open **Software Engineering → Docs → Playground → Live Editor**. Try the
counter, then select **Open live editor**. Change the Button label or use
`variant="outline"`. The editor supports React and the Badge, Button, Callout
and Switch exports of `@elide-dev/components`. It runs TSX as you type, so use trusted
examples. Edits live only in the sandboxed frame. Close the editor or switch
themes to reset it.

The dev and static scripts build the isolated client before Storybook starts.
Restart the dev server to refresh that bundle after changing its components.
Monaco, its icons and React declarations are served locally and only loaded
when the editor opens.
