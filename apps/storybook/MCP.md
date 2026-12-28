# Storybook MCP

The catalog exposes Storybook's official MCP server at
`http://localhost:6006/mcp` while the development server is running. The
repository's [`.mcp.json`](../../.mcp.json) already registers that HTTP endpoint.
Clients that do not read this file can register the same URL in their project
configuration.

From the repository root, with Bun and a supported Node version on `PATH`
(Node 24 was used for the MCP checks):

```sh
bun install --frozen-lockfile
bun run build --filter=@elide-dev/storybook^...
bun run storybook
```

Open `/mcp` in a browser to inspect the enabled toolsets and
`/manifests/components.html` to inspect the generated component documentation.
An HTTP server serving `storybook-static` does not run MCP. If `/mcp` returns
404, check that port 6006 belongs to the Storybook development server. When
using a different port, update the MCP client's URL to match.

## Tools

| Tool | Use |
| --- | --- |
| `docs-list` | Discover component IDs; set `withStoryIds: true` to include variants. |
| `docs-show` | Read a component's extracted props and example stories. |
| `docs-show-story` | Read a specific story's example code. |
| `review-create` | Build a local UI review from a curated set of changed stories. |
| `stories-find-by-component` | Find consumers through the live module graph. |
| `stories-changed` | Find stories related to working-tree changes. |
| `stories-preview` | Generate preview URLs from discovered story IDs. |
| `test-run` | Run selected stories with interaction and accessibility checks. |

Start with `docs-list`, then use the returned IDs for documentation, previews,
and focused tests. `test-run` accepts, for example:

```json
{
  "stories": [{ "storyId": "primitives-button--interaction" }],
  "a11y": true
}
```

Shared configuration and styles may be outside the live import graph. Check
`stories-changed` warnings and use `stories-find-by-component` with the affected
components when necessary. Chromatic's TurboSnap is a separate CI mechanism;
the MCP tools do not upload or approve visual baselines.

## Component metadata

`componentsManifest` is enabled explicitly. `react-docgen-typescript` resolves
inherited types such as Button's CVA `variant` and `size` unions. The Storybook
TypeScript project includes the UI sources so the manifest extractor can see
components outside this app; unit tests are excluded.

Some Base UI root re-exports currently have example stories but no extracted
prop list. An omitted prop is a metadata limitation, not proof that a component
rejects it. Check the component's exported TypeScript API when the manifest is
incomplete. Avoid relying on the preview manifest's JSON schema as a stable
published API.


See the official [MCP overview](https://storybook.js.org/docs/ai/mcp/overview),
[toolset API](https://storybook.js.org/docs/ai/mcp/api), and
[manifest documentation](https://storybook.js.org/docs/ai/manifests).

## Offline component discovery

The UI build generates `@elide-dev/components/components.json` (index version 1) and
`@elide-dev/components/catalog/Button.json` etc. Read one record at a time. These records
cover uppercase public callable exports, including Base UI re-exports. They
describe the first TypeScript signature, omit inherited optional DOM attributes
and may shorten long types. Story paths point into the workspace. The declaration
files remain authoritative for overloads, unions and native attributes.

```sh
bun run build --filter=@elide-dev/components
node -p "require('./packages/ui/dist/catalog/Dialog.json').props.open"
```

The repository skill in .agents/skills/elide-components combines this index with
live Storybook discovery. Chrome DevTools MCP is already configured in .mcp.json
for inspecting the resulting page and investigating performance regressions.

## Composed documentation

When [additional catalogs](./README.md#compose-another-storybook) are configured,
use `docs-list` with `withStoryIds: true` to discover the available sources.
Pass the returned `storybookId` and component or story ID to `docs-show` or
`docs-show-story` to distinguish identically named entries. The local source is
`local`. A remote catalog needs compatible manifests for documentation discovery.
If a source requires its own authenticated MCP endpoint, connect to it directly.

## Agent-assisted visual review

For a focused review, use Storybook 11’s `stories-changed`, run `test-run` on
the affected stories with accessibility enabled, then use `review-create`
to share the local review URL. Include story IDs and a short note on what
needs human judgment.

For a persistent canvas, start `bun run storybook:review` in place of the
regular server. The project registers **storybook-colab** at
`http://127.0.0.1:6006/colab/mcp`. It runs alongside the official `/mcp`
tools. Keep this mode on loopback. Its endpoint can write review files.

1. Use `find_stories` to locate the relevant Elide states. For example,
   find the Terminal stories for narrow recordings and window chrome.
2. Call `create_collection` with a name and a list of stories, each with
   a `storyId` and optional `viewport` in pixels. Open the returned URL.
3. Pin feedback to an element. Use `list_threads` and `get_collection`
   to read the context, then verify fixes in the original story.

Collections and comments stay in the ignored `.storybook/collections/` folder.
The standard catalog and static builds exclude CoLab and its review threads.

### Review in Windows Chrome from WSL

The `chrome-devtools` entry in .mcp.json starts its own Linux Chrome. Under WSL
that browser renders text with FreeType and often lacks the fonts a reader has,
so judge typography and color in Windows Chrome. Check which browser you are
driving before you trust a screenshot. `navigator.userAgent` should name Windows.

[scripts/win-chrome-cdp.sh](../../scripts/win-chrome-cdp.sh) starts a second
Windows Chrome with a DevTools port and its own profile directory, or does
nothing when one is already listening. It needs WSL mirrored networking.
A dedicated profile is required. Chrome ignores the port on a default profile
and hands the tab to the browser already running, with no error.

Install a copy on your `PATH`, then override the server for your own checkout.
A local entry takes precedence over the project one and leaves .mcp.json alone.

```sh
install -m 755 scripts/win-chrome-cdp.sh ~/.local/bin/win-chrome-cdp
claude mcp add -s local chrome-devtools -- ~/.local/bin/win-chrome-cdp \
  bunx chrome-devtools-mcp@latest --browser-url=http://127.0.0.1:9333
```

Reconnect the server with `/mcp`. An agent cannot reattach a server from inside
its own session, so ask for the reconnect and confirm it with `list_pages`.
Run `claude mcp remove chrome-devtools -s local` to return to Linux Chrome.

The same port accepts several clients. A script can attach while the MCP
tools are in use, for example with Playwright:

```js
const browser = await chromium.connectOverCDP("http://127.0.0.1:9333");
// browser.close() only disconnects. The window stays open.
```

Serve local files over loopback HTTP. A WSL path in a `file:` URL means
nothing to Windows. Leave the reader’s everyday Chrome profile alone, and do not
bind the DevTools port to anything but loopback. It grants full control of
the browser.
