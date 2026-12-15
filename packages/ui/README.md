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

### Typed navigation styles

`TableOfContents` and `PageFooterNav` share compact class names across SSR,
React and Preact. Both `styles.css` and `platform.css` include their rules.
Use the public keys for styling or inspecting a rendered element. The emitted
class strings are private to the installed version.

```ts
import { navigationClasses, type NavigationStyle, type NavigationClass } from "@elide-dev/components";

const key: NavigationStyle = "tocLink";
const className: NavigationClass = navigationClasses[key];
const active = document.querySelector(`.${className}[aria-current="location"]`);
```

Edit `scripts/navigation.module.css` and run `bun run styles:generate` in
`packages/ui`. Lightning CSS rewrites the private class selectors and emits
the TypeScript map from the same pass. Commit both outputs. The build checks
for stale files. Keep consumer classes, landmark attributes and public data
slots outside the private stylesheet.
