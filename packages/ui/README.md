# @elide-dev/components

React components, Tailwind styles and adapters for Elide Web Components.

```sh
npm install @elide-dev/components react@19 react-dom@19 tailwindcss@4
```

```tsx
import "@elide-dev/components/styles.css";
import { Button } from "@elide-dev/components";

export function Example() {
  return <Button>Get started</Button>;
}
```

See the [integration guide](https://github.com/elide-dev/components/blob/main/docs/integration.md)
for Tailwind processing, peer dependencies, Preact and SSR.

For counts, pass the original value to `<SummaryNumber value={24_101} />` or
`<NumberCard label="Tests run" value={24_101} />`. In English both show
`24k`. Mount `<HintLayer />` once so hover, focus and touch reveal `24,101`.
Use `exact` when the last digits affect the decision. See
[progressive disclosure](https://github.com/elide-dev/components/blob/main/docs/design-guidance.md#summarized-numbers).

To use your own brand, pass a `logo` element to `AppNav` or `MobileNav`.
Set `data-eld-accent` on your app container and define `--eld-accent` and
`--eld-on-accent` on it to replace the default control colors.

```css
[data-eld-accent] {
  --eld-accent: #00695c;
  --eld-on-accent: white;
  --eld-font-sans: system-ui, sans-serif;
}
```

### Typed styles

Import a component's class map from `@elide-dev/components/styles`. The same
keys work across SSR, React and Preact. Import `styles.css` once in the app,
or include `platform.css` in your own Tailwind 4 pipeline.

```ts
import {
  buttonClasses, componentClasses, type ComponentStyle, type ComponentClass,
} from "@elide-dev/components/styles";

const slot: ComponentStyle<"button"> = "variantOutline";
const outline: ComponentClass<"button"> = buttonClasses[slot];
const dot = componentClasses.badge.dot;
```

Use a named map for a single component or `componentClasses` for lookup by
module. A slot can contain multiple class names. Pass the entire string to
`className`. Use `buttonVariants` or `badgeVariants` for complete variant
and size combinations. The original `navigationClasses`, `NavigationStyle`
and `NavigationClass` exports remain available.

Private class names can change between versions. Use the maps, public
`data-slot` attributes or semantic roles in tests. Components accept consumer
classes, and Tailwind utilities take precedence over the components layer.

### Prune unused component CSS

For a bundle that includes only part of the catalog, import the build helper
from its own subpath. Pass the final stylesheet as a PostCSS 8 root and
include every emitted client chunk, including lazy routes. Add any classes
used exclusively by server-rendered content or islands as extra strings.

```ts
import postcss from "postcss";
import { pruneComponentStyles } from "@elide-dev/components/style-filter";
import { badgeClasses } from "@elide-dev/components/styles";

const root = postcss.parse(css);
pruneComponentStyles(root, [...emittedJavaScript, ...Object.values(badgeClasses)]);
const stylesheet = root.toString();
```

The helper removes unused selectors rooted in known private classes.
It preserves other selectors and public hooks. Skip this step if class names
are assembled at runtime or the complete set of consumers is unknown.
Keep the aggregate style map and PostCSS in the build process.

### Server-backed inventories

Use `CommandPalette` with `query`, `onQueryChange` and `filter={false}`
to preserve server ranking. Supply `href` on navigable items, announce
progress with `status` and put additional actions in `footer`. The host
owns requests and cancellation. The `Pagination` component accepts a
zero-based offset, a positive limit, a total and localized labels and
summary. Its callback supplies the requested offset.

Inside `ThemeProvider`, `useThemePreference()` exposes `preference` and
`setPreference`. Selecting `system` follows OS changes. `useTheme().theme`
continues to resolve to `light` or `dark`. Explicit choices persist under
the provider's storage key and synchronize across tabs.

## Dynamic UI

Use `@elide-dev/components/dynamic-ui` with the `@bufbuild/protobuf` peer in a Worker or a browser.
The portable [v1 surface](../../proto/elide/components/v1/dynamic.proto) carries a message or a form.
The same schema is available as `DynamicSurfaceSchema` from `@elide-dev/components/proto` for binary transport.
Open **Dynamic UI → Discord** in Storybook to compare a local approximation, the portable plan and its exact payload.
The fixtures simulate clicks without contacting Discord or changing infrastructure.

```ts
import { discordMessage, type Message } from "@elide-dev/components/dynamic-ui";

const message: Message = { blocks: [{ card: {
  accent: 0x8054e8,
  items: [
    { heading: "Runner capacity" },
    { progress: { label: "Utilization", percent: 80 } },
    { actions: { buttons: [{ label: "Refresh", action: "refresh" }] } },
  ],
} }] };
const payload = discordMessage(message, { actions: new Map([["refresh", "pool:v1:refresh"]]) });
```

For generated plans, supply `surfaceSchema` and the permitted symbolic keys to the planner.
Parse JSON with `parseSurface` and pass the resulting message to `discordMessage` or the form to `discordModal`.
The schema describes the portable tree. Rendering also checks target limits, unique handles, select ranges,
table widths and resources. Handle rejection with a plain text response. Enforce an input byte limit before JSON parsing.

* Host maps bind action, form and field names to Discord IDs, and resource keys to approved HTTPS URLs
  or uploaded file references such as `attachment://run.txt`. The caller supplies the multipart attachments.
* Only expose actions safe for this surface. Verify permissions, audience, freshness and submitted values at interaction time.
  Text displays support Discord Markdown. Filter untrusted links and text according to the host's policy.
* Send the returned [Components V2](https://docs.discord.com/developers/components/reference) payload on its own.
  To keep an existing content or embed message, use `discordButtons` for a classic row.
  Modal output is the data object for a modal interaction response.

### Inline charts

Put a chart in a card or directly in a message. The Discord adapter renders it in a monospace
text display. No external host or image attachment is needed. See **Dynamic UI → Discord → Charts**
for a live preview with sample data.

```ts
import { discordMessage } from "@elide-dev/components/dynamic-ui";

const payload = discordMessage({ blocks: [{ card: { items: [
  { chart: {
    title: "Queue depth", unit: "jobs",
    labels: ["10:00", "10:05", "10:10", "10:15"], values: [0, 8, 12, 6],
  } },
  { chart: {
    title: "Queue by pool", unit: "jobs", style: "DYNAMIC_CHART_STYLE_BAR",
    labels: ["Linux", "Arm64", "Windows"], values: [4, 2, 0],
  } },
] } }] });
```

The default sparkline shows 2–40 finite values in sample order, scaled to the observed
minimum and maximum. Its caption includes the last reading and both limits. Supply
evenly spaced samples and state the interval in accompanying text. The first and last
labels mark the displayed window. A bar chart shows 1–10 nonnegative values relative to
zero, with a numeric value beside each bar. Labels are optional for both styles.
If supplied, provide one per value. Keep titles within 64 characters, units and labels
within 24 characters, and all three free of line breaks, backticks and control characters.
