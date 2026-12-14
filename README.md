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

[Quick start](#quick-start) · [React](#react) · [Preact](#preact) · [Web Components](#web-components) · [Shadow DOM](#shadow-dom) · [AI and agents](#ai-and-agents) · [Social cards](#social-cards)

## Quick start

Install the React components and their peers from npm once the first
[public npm release](./docs/cdn.md#npm-publishing) is available.

```sh
npm install @elide-dev/components react@19 react-dom@19 tailwindcss@4
```

For native Web Components, install `@elide-dev/elements` and `@elide-dev/tokens`.
The local workspace names now match the public packages. Update existing imports
from `@elide/ui` to `@elide-dev/components` and change the scope of `brand`,
`tokens`, `elements` and `code-core` to `@elide-dev`.

To run the interactive catalog at [localhost:6006](http://localhost:6006)
from this repository, use mise and Bun.

```sh
mise install
bun install --frozen-lockfile
bun run build --filter=@elide/storybook^...
bun run storybook
```

[Edit a file](http://localhost:6006/?path=/story/docs-codeblock--editable),
[replay a terminal session](http://localhost:6006/?path=/story/docs-terminal--recording),
or [step through TypeScript, Kotlin, and Python](http://localhost:6006/?path=/story/docs-codescene--polyglot-debugging)
in a simulated debugger.

The examples below assume a workspace app with the imported packages in its dependencies.

Explore [Software Engineering](./apps/storybook/README.md#software-engineering) for coverage reports, test results, benchmark comparisons, and documentation components.

## Browser distributions

See [versioned CDN downloads](./docs/cdn.md) for standalone Web Components, design tokens, package archives and signed releases.

## Package previews

Pull requests from this repository and pushes to `main` publish previews of
`@elide-dev/components`, `@elide-dev/elements`, `@elide-dev/brand`, `@elide-dev/tokens` and `@elide-dev/code-core`
through [pkg.pr.new](https://github.com/stackblitz-labs/pkg.pr.new). Use the
install command in the **Package previews** workflow summary or the PR comment.
For example, in a React 19 project with Tailwind CSS 4, replace `COMMIT_SHA`
with the full commit hash.

```sh
bun add https://pkg.pr.new/elide-dev/components/@elide-dev/components@COMMIT_SHA
```

The UI preview pulls in the other four packages from the same commit. These
public builds are separate from npm releases.
To enable publishing, install the [pkg.pr.new GitHub App](https://github.com/apps/pkg-pr-new)
on this repository.

## React

Import [`@elide-dev/components`](./packages/ui/src/index.ts) and process its stylesheet with
Tailwind CSS 4. It includes the design tokens, self-hosted fonts, and component styles.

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
import "@elide-dev/tokens/tokens.css";
import "@elide-dev/elements/define/copy-command";
```

```html
<eld-copy-command command="elide run hello.ts" label="Copy command"></eld-copy-command>
```

| Tag | What it brings to a page |
| --- | --- |
| [`<eld-logo>`](./packages/elements/README.md#server-rendering) | Theme-aware artwork with a static, zero-JavaScript rendering option via declarative Shadow DOM |
| [`<eld-copy-command>`](./packages/elements/README.md#copy-command) | A localized copy button that leaves the prompt behind |
| [`<eld-code-block>`](./packages/elements/README.md#portable-code-and-recordings) | Source text or precomputed Shiki tokens |
| [`<eld-terminal>` and `<eld-playback>`](./packages/elements/README.md#portable-code-and-recordings) | ANSI output and recordings using the [same playback engine](./packages/code-core) as React |
| [`<eld-select>`](./packages/elements/README.md#form-associated-select-pilot) | A single-select pilot with form submission, reset, and required validation |

### Shadow DOM

Embedding a demo in a page that already has its own component library?
The `define/` entry points register tags for the whole document. For a local
registration, give [`@elide/islands`](./packages/islands/README.md) the definition
function instead. Each island gets a shadow root, a registry, and a portal target.

```ts
import { defineCopyCommand } from "@elide-dev/elements/copy-command";
import { createIsland, supportsScopedRegistry } from "@elide/islands";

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
[`@elide/apidocs`](./packages/apidocs/README.md) generates HTML and Markdown
from the same API model, along with `llms.txt`, `llms-full.txt`, and `api.json`.

For browser agents, opt in with `webMcp: true` on the documentation theme.
[Experimental WebMCP](./packages/apidocs/README.md#experimental-webmcp) exposes
two read-only tools on supported browsers. `search_docs` searches the current
version, and `get_docs_page` returns page metadata and links. Ordinary links
and Markdown work with the feature off.

## Social cards

[`@elide/graphics`](./packages/graphics/README.md) renders 1200 × 630 Open Graph
images at build time. React lays out the card, Shiki highlights the example,
and Playwright captures it in Chromium. The static and Astro API docs renderers
use the resulting map to set each page’s preview.

<p align="center">
  <img src="./docs/images/hello-card.png" width="560" alt="Generated Elide social card for Run your first TypeScript file, highlighting elide run hello.ts">
</p>

<details>
<summary>Generate this card</summary>

Follow the [build and Chromium setup](./CONTRIBUTING.md#setup). Serve
`public/cards` at the supplied URL and pass `theme` to the docs renderer.

```ts
import { renderCards } from "@elide/graphics";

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
