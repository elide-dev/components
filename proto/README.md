# Elide component contracts

The Buf module is [elide-cloud/components](https://buf.build/elide-cloud/components). The source of truth for chart payloads is `elide.components.v1`. Chart rendering accepts plain props. Only consumers of `@elide/ui/chart-proto` need the optional `@bufbuild/protobuf` peer.

Run `bun install --frozen-lockfile` at the repository root. After editing a contract, run `bun run proto:generate` and commit the generated bindings with the schema change. Run `bun run proto:check` to check formatting, lint, schema compilation and generation drift. Reserve retired field names and numbers.

For the first reviewed revision on main, an authorized maintainer can run `packages/ui/node_modules/.bin/buf push` from the repository root. Record the BSR commit in the release notes. Set `BUF_BASELINE=buf.build/elide-cloud/components:<commit>` for subsequent compatibility checks with `bun run proto:check`. Keep publication credentials outside PR builds.

## Reading a saved report

```ts
import { fromBinary, toBinary } from "@bufbuild/protobuf";
import { chartSchemas, expandProps, contractProps } from "@elide/ui/chart-proto";

const bindings = { inspectDay: (id: string) => console.log(id) };
const message = fromBinary(chartSchemas.Chart, bytes);
const props = expandProps("Chart", message, bindings);
const saved = toBinary(chartSchemas.Chart, contractProps("Chart", props, bindings));
```

The schema index maps component names to generated descriptors. A slot with no value is a gap. A slot containing zero is measured. Use stable category IDs, a common unit and one slot per category. Optional callbacks carry a name resolved against explicit local bindings. Unresolved names, unknown props and invalid series raise a field-specific error. React refs, inherited DOM props and render functions stay on the host. Apply them after expansion.

## Working directly with JSON

Protobuf-ES generates both the binary message and its ProtoJSON type from each `.proto` file. Pass a JSON object or JSON text to `fromChartJson`. Use `toChartJson` to get a plain object suitable for a response body or storage. These helpers use the generated descriptor, including enum names, lower camel case fields and explicit presence.

```ts
import { fromChartJson, toChartJson, type BarChartPropsJson } from "@elide/ui/chart-proto";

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
