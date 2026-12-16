# Elide component contracts

The [elide-cloud/components](https://buf.build/elide-cloud/components) Buf module defines `elide.components.v1`. Protobuf-ES generates binary messages and ProtoJSON types from the same files. Components still take ordinary props. Install the optional `@bufbuild/protobuf` peer to use `@elide-dev/components/proto` or the smaller chart entry point, `@elide-dev/components/chart-proto`.

## Load a component from JSON or binary

Look up a React export or custom element tag in `componentSchemas`. For example, the same button can be stored as JSON text or bytes. Its callback stays in the application.

```ts
import { fromBinary, toBinary } from "@bufbuild/protobuf";
import {
  componentSchemas, contractProps, expandProps, fromComponentJson, toComponentJson,
  type ComponentJson, type ButtonPropsJson,
} from "@elide-dev/components/proto";

const record = {
  variant: "BUTTON_VARIANT_OUTLINE",
  children: { text: "Inspect" },
  disabled: false,
  onClick: { name: "inspect" },
} satisfies ComponentJson<"Button">;

const bindings = { inspect: () => console.log("Open details") };
const props = fromComponentJson("Button", record, bindings);
const saved: ButtonPropsJson = toComponentJson("Button", props, bindings);
const restored = fromComponentJson("Button", JSON.stringify(saved), bindings);

const schema = componentSchemas.Button;
const bytes = toBinary(schema, contractProps("Button", props, bindings));
const decoded = expandProps("Button", fromBinary(schema, bytes), bindings);
```

Render `<Button {...decoded} />` in the host. `PortableProps<"Button">` describes the supported React inputs, `ComponentMessage<"Button">` the binary message shape and `ComponentJson<"Button">` the generated JSON record. JSON uses lower camel case keys and full enum names. Unknown keys and unrecognized enum values fail during conversion.

For custom elements use JavaScript properties, including those without an HTML attribute. Register the element in the host before assigning its properties.

```ts
import "@elide-dev/elements/define/code-block";
import { fromComponentJson, type ComponentJson } from "@elide-dev/components/proto";

const code = {
  label: "Greeting",
  lines: { items: [{ tokens: [{ text: "print(42)" }] }] },
} satisfies ComponentJson<"eld-code-block">;

const element = document.createElement("eld-code-block");
Object.assign(element, fromComponentJson("eld-code-block", code));
```

## Choosing the wire representation

- Omit optional fields to preserve host defaults. Explicit `false`, `0` and `""` are retained. A collection wrapper such as `{ "items": [] }` represents an explicit empty list. ProtoJSON may emit `{}` for that same wrapper.
- A `Slot` carries `text`, `number`, `flag` or a local `binding`. An empty slot represents explicit null. Supply JSX or opaque content by identity in the bindings object. A callback field uses `{ "name": "inspect" }`. The adapter rejects missing names and non-callable callbacks. Only expose bindings and URLs appropriate for the source of the record.
- Use `toComponentJson` to convert existing props, including code scene actions, selection values and benchmark intervals. For terminal recordings pass the original file text or a parsed cast. Parse legacy v1 objects with `parseAsciicast` first.
- Keep refs, DOM containers, live handles, styles and undeclared HTML attributes on the host. Apply them after expansion. For props that can take either a scalar or a function, such as a placement offset, send the scalar form. The catalog's `hostOnly` array covers listed props without a wire field.

## Extending the catalog

The build checks the public UI exports and Custom Elements Manifest against [the registry](../packages/ui/src/contracts/registry.ts). Each UI entry in `@elide-dev/components/components.json` includes its Protobuf `typeName`. Its `elements` index maps HTML tags to message names. Use `componentRegistry.getMessage(typeName)` to retrieve any descriptor, including nested records. Each `@elide-dev/components/catalog/<Name>.json` entry maps props to Protobuf field paths. Tag records such as `@elide-dev/components/catalog/eld-copy-command.json` include the matching HTML attribute, or null for property-only inputs. Components with the same portable inputs may share a descriptor.

Add fields to the relevant file in `proto/elide/components/v1`. Use `optional` for scalar props with host defaults and `(required_prop) = true` for required nested messages. For a required prop whose missing message means null, use `(null_if_absent) = true`. Add a registry entry and exercise both encodings with [roundTrip](../packages/ui/src/contracts/test-helpers.ts).

Run `bun install --frozen-lockfile` at the repository root. After editing a contract, run `bun run proto:generate` and commit the generated bindings with the schema change. Run `bun run proto:check` to check formatting, lint, schema compilation and generation drift. Reserve retired field names and numbers.

For the first reviewed revision on main, an authorized maintainer can run `packages/ui/node_modules/.bin/buf push` from the repository root. Record the BSR commit in the release notes. Set `BUF_BASELINE=buf.build/elide-cloud/components:<commit>` for subsequent compatibility checks with `bun run proto:check`. Keep publication credentials outside PR builds.

## Reading a saved chart report

```ts
import { fromBinary, toBinary } from "@bufbuild/protobuf";
import { chartSchemas, expandProps, contractProps } from "@elide-dev/components/chart-proto";

const bindings = { inspectDay: (id: string) => console.log(id) };
const message = fromBinary(chartSchemas.Chart, bytes);
const props = expandProps("Chart", message, bindings);
const saved = toBinary(chartSchemas.Chart, contractProps("Chart", props, bindings));
```

The schema index maps component names to generated descriptors. An empty `ChartValue` is a gap. A zero is measured. Use stable category IDs, a common unit and one slot per category. Optional callbacks carry a name resolved against explicit local bindings. Unresolved names, unknown props and invalid series raise a field-specific error. React refs, inherited DOM props and render functions stay on the host. Apply them after expansion.

## Working directly with chart JSON

Protobuf-ES generates both the binary message and its ProtoJSON type from each `.proto` file. Pass a JSON object or JSON text to `fromChartJson`. Use `toChartJson` to get a plain object suitable for a response body or storage. These helpers use the generated descriptor, including enum names, lower camel case fields and explicit presence.

```ts
import { fromChartJson, toChartJson, type BarChartPropsJson } from "@elide-dev/components/chart-proto";

const record = {
  chart: {
    label: "Cache traffic",
    labels: { empty: "No readings", table: "Daily breakdown", reference: "Target" },
    data: {
      categories: [{ id: "m", label: "Mon" }, { id: "t", label: "Tue" }],
      unit: "GiB",
      series: [{ id: "read", label: "Reads", values: [{ value: 0 }, {}] }]
    }
  },
  mode: "BAR_MODE_GROUPED"
} satisfies BarChartPropsJson;

const props = fromChartJson("BarChart", record);
const saved: BarChartPropsJson = toChartJson("BarChart", props);
const restored = fromChartJson("BarChart", JSON.stringify(saved));
```

A measured zero is `{ "value": 0 }`. A missing observation is `{}` in the same position. Use `ChartJson<"BarChart">` to look up the same type by component name. The [usage report fixture](../packages/ui/src/stories/fixtures/cache-usage.json) is a standalone JSON example that drives the [interactive story](../packages/ui/src/stories/UsageReport.stories.tsx). Its two synthetic billing windows use inclusive UTC dates.
