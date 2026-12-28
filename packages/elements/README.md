# Elide elements

Native Web Components built with Lit. Registration is opt-in per element.
The optional tokens stylesheet supplies colors. Set `data-eld-accent` and
`--eld-accent` on an ancestor to customize them across shadow roots.

## Server rendering

Import `renderCopyCommand` or `renderCodeBlock` from `@elide-dev/elements/ssr`
in the server build. For interactive updates load hydration support before
importing any Lit modules in the browser.

```ts
import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
await import('@elide-dev/elements/define/copy-command');
```

## Summary numbers and cards

Register just the elements you need, or pass a scoped registry to
`defineSummaryNumber` or `defineNumberCard` from the matching package subpath.

```html
<script type="module">
  import '@elide-dev/elements/define/summary-number';
  import '@elide-dev/elements/define/number-card';
</script>

<p lang="en">Ran <eld-summary-number value="24101"></eld-summary-number> tests.</p>
<eld-number-card lang="en" label="Time" value="24101.25" unit="ms"></eld-number-card>
```

Pass the original number. In English, the inline example shows **24k**. Hover,
focus or tap for **24,101**. Escape dismisses the hint. The element uses the
nearest `lang` and defaults to English. A missing value displays an em dash.
Set `exact` to keep all digits visible for close comparisons. Use `embedded`
on an inline number when its surrounding control already owns keyboard focus.

The elements expose the `frame` and `body` shadow parts and share the React
`SummaryNumber` and `NumberCard` Protobuf contracts. Disclosure runs inside
the shadow root without a page-level hint layer.

## Copy command

Import `@elide-dev/elements/define/copy-command` or pass a local registry to
`defineCopyCommand` from `@elide-dev/elements/copy-command`.

```html
<eld-copy-command command="bun add @elide-dev/components" label="Copy install command"></eld-copy-command>
```

Set prompt, label, success and failure to localize the UI. The prompt is excluded
from clipboard text. On the server renderCopyCommand(command, label) emits readable
markup with a disabled button until hydration. Use the hydration order above.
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
