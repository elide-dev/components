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
