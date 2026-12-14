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
