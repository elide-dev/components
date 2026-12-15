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
