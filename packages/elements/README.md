# Elide elements

The first portable component is `<eld-logo>`, built with Lit and the exact
geometry bundled at build time. It requires neither React nor Tailwind. The existing
React logo, legacy mark, and standalone wordmark remain available unchanged.

The included stylesheet is optional. To use your colors, set `data-eld-accent`
and `--eld-accent` on a containing element. Custom properties inherit into the
shadow roots. Use your own image or SVG in place of `<eld-logo>` for a custom mark.

## Browser usage

```ts
import '@elide-dev/elements/tokens.css'; // theme variables; no Tailwind compilation
import '@elide-dev/elements/define/logo';
```

```html
<eld-logo form="full" variant="blend" height="40" accessible-label="Elide"></eld-logo>
<eld-logo form="square" variant="mono" decorative></eld-logo>
```

The definition entry registers the tag; `@elide-dev/elements/logo` exports
`ElideLogoElement` and `defineLogo()` without registering it. Use one version per
document. Incompatible duplicate registrations throw rather than silently using
the wrong constructor. Inputs can be set before upgrade through ordinary HTML
attributes or updated afterward as typed properties.

| Property | Attribute | Default |
| --- | --- | --- |
| `form` | `form` | `full` (`full`, `square`) |
| `variant` | `variant` | `gradient` (`gradient`, `mono`, `blend`) |
| `format` | `format` | `svg` (`svg`, `png`, `webp`, `avif`) |
| `linked` | `linked` | false; use an external SVG image |
| `height` | `height` | 24 px; width follows artwork aspect |
| `accessibleLabel` | `accessible-label` | `Elide` |
| `decorative` | `decorative` | false; hide the artwork from assistive technology |
| `assetBase` | `asset-base` | `/brand` |

Boolean attributes use HTML presence semantics: omit `decorative` for false;
`decorative="false"` still means true. Invalid form/variant/format values fall
back to defaults, as do nonpositive/nonfinite heights. Properties do not reflect
back to attributes. Await `element.updateComplete` to observe an update.

SVG is inline by default. For linked SVG or raster formats, serve
the optional Elide artwork beneath `assetBase`. Raster images include 2x/3x source sets.
Both theme cuts may download; CSS chooses the visible image, independently of OS
preference. Theme selection uses inherited `--eld-brand-light-display` and
`--eld-brand-dark-display` variables from tokens. Explicit light subtrees reset
these asset selectors; this does not add a complete nested light palette to the
existing token system.

## Styling and semantics

Classes/styles target the custom-element host. Use `--eld-logo-height` to resize
the artwork through CSS, and `--eld-logo-color` or `color` for mono/blend fills.
The default color is `--foreground` when tokens are present. `::part(artwork)`
exposes the named visual frame. Internal SVG selectors do not cross the shadow
boundary. The host is inline-block with a middle baseline alignment.

The internal frame owns the accessible image name, including in no-JavaScript
SSR and when raster theme cuts swap. Do not add a second image role/name to the
host; use `accessible-label` and `decorative`. Native `title` retains its usual
HTML meaning. Put the logo inside an ordinary link for navigation.

## React and Preact

```tsx
import { ElideLogo } from '@elide-dev/components/elements/logo';

<ElideLogo variant="blend" height={40} title="Elide" />
```

This additive adapter accepts the existing logo props, maps `title` to the
accessible label and `markOnly` to square form, and forwards a ref to
`ElideLogoElement`. It does not replace `@elide-dev/components/components/elide-logo`.
Changing native SVG/image refs or descendant CSS is a consumer migration.
Existing React HTML event props are attached to the host. Preact uses the same
`preact/compat` [setup in the integration guide](../../docs/integration.md#preact).

The adapter is for client rendering. Ordinary React SSR emits a host without
its shadow content. Use the existing React logo for React SSR, or the explicit
server renderer below for a static website. No general React/Lit SSR integration
is claimed by this pilot.

## Server rendering

```ts
// Node/server entry, deliberately unavailable through browser export conditions.
import { renderLogo } from '@elide-dev/elements/ssr';
const markup = renderLogo({ variant: 'blend', height: 40 });
```

Insert this trusted rendered markup through the site's HTML output mechanism.
The helper escapes input strings and emits declarative shadow DOM, SVG/images,
accessible semantics, and critical styles. The page still loads token CSS once.
Static use requires **no client JavaScript** in browsers supporting declarative
shadow DOM. Plain brand SVG assets remain an alternative for other contexts.

For later interactive updates, load hydration support **before any Lit import**:

```ts
import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
await import('@elide-dev/elements/define/logo');
```

Install `@lit-labs/ssr-client` in the consumer if upgrading SSR markup. The fixture
pins version 1.1.8; the server package pins `@lit-labs/ssr` 4.1.0. These Lit Labs
APIs remain experimental. The stylesheet contains dynamic size values, so a
strict CSP deployment must explicitly validate its inline-style policy.

## Validation and scope

Run `bun run test:elements` from the root. The production consumer verifies:
no React/server runtime in the plain bundle; a 14 KB gzip JS ceiling including
Lit; no-JavaScript SSR; retained SVG identity/geometry through hydration; theme
selection; accessible/decorative modes; property updates; and 60 comparisons
against the existing React rendering per browser. Pixel comparisons permit at
most 0.1 mean absolute error per 8-bit channel for antialiasing differences.

Run `BROWSERS=firefox,webkit node check.mjs` in `apps/elements` after building to
exercise the other installed Playwright engines. `bun run test:preact` verifies
adapter property updates in the existing Preact client/hydration fixture.
Storybook's `Brand/ElideLogoElement` stories provide the visual review surface.

The [performance harness](../../apps/elements/perf/README.md) independently builds
static SVG, React, Lit, and React-adapter consumers. It measures startup, local
and bulk updates, CSS theme changes, idle activity, sampled allocations, and
retained memory. Run its timed measurements separately from correctness tests.

These measurements cover the logo. See the
[Web Components architecture](../../docs/web-components-architecture.md)
for the design and evaluation criteria.

## Copy command

Import `@elide-dev/elements/define/copy-command` or pass a local registry to
`defineCopyCommand` from `@elide-dev/elements/copy-command`.

```html
<eld-copy-command command="bun add @elide-dev/components" label="Copy install command"></eld-copy-command>
```

Set prompt, label, success and failure to localize the UI. The prompt is excluded
from clipboard text. On the server renderCopyCommand(command, label) emits readable
markup with a disabled button until hydration. Follow the logo hydration order.
The build emits custom-elements.json with public Lit properties and CSS parts.

## Portable code and recordings

```html
<eld-code-block label="Install">bun add @elide-dev/components</eld-code-block>
<eld-terminal label="Build output">Build succeeded</eld-terminal>
<eld-playback label="Build recording">Static transcript</eld-playback>
```

Import the corresponding define/code-block, define/terminal and define/playback
entries or call defineCodeBlock, defineTerminal and definePlayback with a registry.
Use renderCodeBlock(source, label) for declarative SSR with escaped slot text.
The CSS uses shared tokens. Localize label, play-label, pause-label and restart-label.

```ts
// Build time
import { highlightCode } from '@elide-dev/components/components/shiki';
import { parseAsciicast } from '@elide-dev/code-core/asciicast';
const lines = (await highlightCode(source, 'typescript')).lines;
const cast = parseAsciicast(recording);

// Client, after upgrade, using the serialized model
codeBlock.lines = lines;
terminal.source = ansiText;
player.cast = cast;
```

The portable viewer displays text and token styles. It leaves editing, annotations,
cursor geometry and interactive insights to the full UI. Playback starts on
explicit input, restarts at the first frame on reconnection and cancels on removal.
Pass trusted, size-bounded recordings. No remote scripts or cast files are fetched.

## Form-associated select pilot

Import `@elide-dev/elements/define/select` or pass defineSelect to the island.
Use direct option children for single selection. Supply a localized label even
when an external label is present, for engines without ShadowRoot.referenceTarget.

```html
<form>
  <label for="runtime">Runtime</label>
  <eld-select id="runtime" label="Runtime" name="runtime" required>
    <option value="">Choose a runtime</option>
    <option value="bun">Bun</option>
    <option value="node">Node.js</option>
  </eld-select>
</form>
```

The value attribute sets the reset value. Change the value property to update
the current selection. ElementInternals handles form data and required validity.
This client-side pilot requires form-associated custom elements. For no-JS forms,
multiple selection and option groups, use HTML select or @elide-dev/components NativeSelect.
Base-select styling activates only when the browser supports the picker.

## Doclet elements

Import just the definitions you use. Each tag without the `eld-` prefix is also the npm subpath
after `@elide-dev/elements/define/` and the CDN filename without `.mjs`.
The corresponding subpath without `define/` exports the class and registration
function for use with a scoped registry, for example `defineApiMember(registry)`.

| Tag | Typed inputs |
| --- | --- |
| `eld-api-kind-glyph` | `kind` |
| `eld-annotation-badge` | `label`, `origin`, `color` |
| `eld-nullness-badge` | `nullness`, `source` |
| `eld-api-signature` | `tokens`, `compact` |
| `eld-api-member` | `anchor`, `tokens`, `description`, `annotations`, `facts`, `notes`, `source`, `defaultOpen` |
| `eld-jvm-module-descriptor` | `name`, `version`, `release`, `open`, `mainClass`, `requires`, `exports`, `opens`, `uses`, `provides` |
| `eld-jvm-artifact-details` | `name`, `format`, `modules`, `nativeSources`, `labels`, `releases`, `multiRelease`, `bytecode` |
| `eld-native-image-metadata` | `name`, `entries`, `artifact`, `properties` |
| `eld-build-report-preview` | `title`, `src`, `openLabel`, `previewLabel`, `subtitle`, `metrics` |
| `eld-build-attachments` | `attachments` |
| `eld-docs-catalog-switcher` | `label`, `versions`, `modules` |
| `eld-docs-catalog-search` | `label`, `empty`, `placeholder`, `entries`, `shortcut` |

Use kebab-case attributes for scalars. Set arrays and objects as properties,
including before registration. Replace arrays to update them. Each tag shares
the matching React component's Protobuf message and portable inputs.

```html
<eld-api-member id="read(String)">
  <span slot="summary">read</span>
  <code>read(<a href="./String.html">String</a>)</code>
</eld-api-member>
<eld-docs-catalog-search label="Search" shortcut empty="No matches"></eld-docs-catalog-search>
<script type="module">
  import '@elide-dev/elements/define/api-member';
  import '@elide-dev/elements/define/docs-catalog-search';
  document.querySelector('eld-docs-catalog-search').entries = [
    { label: 'read(String)', href: '#read(String)', module: 'sdk', kind: 'method' }
  ];
</script>
```

Bundle the imports for standalone pages or use the CDN scripts. Keep meaningful
text, links and unique overload IDs in the HTML for no-script reading, copying,
find-in-page and fragment navigation. A member's default slot replaces its
generated signature and description. The summary slot replaces the compact
signature. The host ID is the fragment target and `anchor` sets it on upgrade.
Search supports arrow keys and Enter. Escape returns focus after the optional
slash shortcut. The switcher returns focus to its summary on Escape.

Style the open shadow roots with `--eld-doc-link`, `--border`, `--font-mono`
and `::part(frame)`. See the manifest for more parts. Tools that traverse
shadow roots can still read the internal controls.

- `eld-navigate` bubbles across shadow roots with `detail.href`. Cancel it to
  handle a link in the host.
- `eld-preview` bubbles across shadow roots with `detail.src` when the reader
  first expands a report. The frame allows scripts in an isolated origin and
  sends no referrer. Attachment links retain the download attribute.

## Typed shadow parts

Use the same part names as the published custom elements manifest.

```ts
import { elementParts, type ElementPart } from "@elide-dev/elements/styles";

const part: ElementPart<"eld-code-block"> = "body";
const allParts = elementParts["eld-code-block"];
```

Style the exposed part with `eld-code-block::part(body)`.
