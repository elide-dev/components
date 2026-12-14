# Integrating Elide UI

Start with the [React example](../README.md#react) or the
[Web Components guide](../packages/elements/README.md). This guide covers
custom stylesheets, Preact aliases, browser behavior, and production checks.

## Production integration

Import individual components to make the dependencies of an entry point explicit.

```tsx
import { Button } from "@elide-dev/components/components/button";
import { CopyCommand } from "@elide-dev/components/components/copy-command";
import "@elide-dev/components/styles.css";
```

The stylesheet requires Tailwind CSS 4. It includes light and dark defaults
with system font fallbacks. Your app controls which fonts it loads.

If your app owns the Tailwind entry point, use the following imports in place
of `@elide-dev/components/styles.css`. Adjust `@source` relative to your stylesheet and
include the component files your app uses. See the
[default stylesheet](../packages/ui/src/styles.css) for base styles and forced colors.

```css
@import "tailwindcss";
@import "@elide-dev/components/theme.css";
@import "tw-animate-css";
@import "@elide-dev/components/platform.css";
@source "./node_modules/@elide-dev/components/src/components";
@custom-variant dark (&:where(.dark, .dark *));
```

The UI targets Tailwind 4’s browser baseline. Bundle ES modules or provide
an import map and compiled CSS for direct browser use. The application owns
the import map. Gradients use sRGB fallbacks, OKLCH stops, and Oklab interpolation.
Controls respect reduced motion and forced colors. Prose, inputs, and code
remain selectable.

Give icon-only buttons accessible names with `aria-label`. Supply dialog titles,
descriptions, and tab-list labels. Prefer native controls and avoid redundant
roles on buttons and links.

## Custom branding

To change the accent for the whole app, put `data-eld-accent` on `<html>`.
For a single area, put it on a containing element. Define your colors on
that same element. The button fill, hover state, switch and focus ring follow
the accent. Check the contrast of your chosen foreground and background.

```css
@import "@elide-dev/components/styles.css";

[data-eld-accent] {
  --eld-accent: #00695c;
  --eld-on-accent: white;
  --eld-font-sans: system-ui, sans-serif;
  --eld-font-mono: ui-monospace, monospace;
}
```

```tsx
<section data-eld-accent="">
  <AppNav links={links} logo={<img src="/logo.svg" alt="Acme" />} />
  <Button>Get started</Button>
</section>
```

`MobileNav` accepts the same `logo` prop. Apply the accent at the document
level if overlays use a portal outside the themed subtree. Override individual
semantic properties such as `--background`, `--foreground` and `--ring`
after the stylesheet import. For plain Web Components, load
`@elide-dev/elements/tokens.css` without Tailwind and supply your own logo.

## Preact

`@elide-dev/components` supports Preact 11 through `preact/compat`. Its types and peer
dependencies use the React API. The [Preact fixture](../apps/preact) checks
type resolution, production bundling, SSR, hydration, and representative
keyboard and overlay focus behavior in Chromium. React remains the primary
full-catalog test environment.

Keep the React peer packages installed for dependency resolution. The aliases
replace their runtime code in the application bundles. Use
[`@preact/preset-vite`](../apps/preact/vite.config.mjs) to configure JSX and
runtime aliases. Bundle dependencies that import React during server rendering
so those imports also pass through the aliases.

```ts
// vite.config.ts
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [preact()],
  resolve: { dedupe: ["preact"] },
  ssr: { noExternal: true },
});
```

`noExternal: true` is the simple configuration used by our fixture. Applications
can narrow it to their React-using dependency graph. Leaving a dependency external
can bypass the bundler aliases and load React on the server. Render the server
tree with `preact-render-to-string`, then hydrate it with Preact.

For other bundlers, apply these exact aliases in both client and server builds.

| Import | Replacement |
| --- | --- |
| `react`, `react-dom` | `preact/compat` |
| `react-dom/client` | `preact/compat/client` |
| `react/jsx-runtime` | `preact/jsx-runtime` |
| `react/jsx-dev-runtime` | `preact/jsx-dev-runtime` |

TypeScript needs matching resolution independently of the bundler. `skipLibCheck`
accommodates Base UI's React-specific declarations. Application code can retain
strict typechecking.

```jsonc
// tsconfig.json — paths are relative to this file
{
  "compilerOptions": {
    "jsx": "react-jsx",
    "jsxImportSource": "preact",
    "skipLibCheck": true,
    "paths": {
      "react": ["./node_modules/preact/compat"],
      "react-dom": ["./node_modules/preact/compat"],
      "react-dom/*": ["./node_modules/preact/compat/*"],
      "react/jsx-runtime": ["./node_modules/preact/jsx-runtime"],
      "react/jsx-dev-runtime": ["./node_modules/preact/jsx-runtime"]
    }
  }
}
```

The existing CSS setup applies unchanged. Run the maintained consumer locally
with `bun run test:preact`. It also rejects React runtime modules in the generated
bundles. Validate the components and framework integration used by your app.

## Progressive platform features

The theme sets `color-scheme` so native browser controls match the selected mode.
Supported browsers use `light-dark()` for paired colors and `alpha()` to adjust
opacity without converting wide-gamut overrides. Filled button borders use
`background-clip: border-area`. Each enhancement retains its existing CSS fallback
and preserves the approved palette.

`CardGrid` and `StatStrip` wrap to fit their parent, with `columns` setting a maximum.
Named container queries refine cell spacing. Set `--eld-density: compact` on their
container or an ancestor for tighter spacing where style queries are supported.
Dialog footers respond to dialog width. The intrinsic grid layout works without
container queries. Overlays use interruptible opacity/scale transitions,
`@starting-style`, and discrete transitions where supported. Base UI's lifecycle
attributes supply the fallback. Reduced motion disables overlay animation.

`AnchoredPopover` opts into CSS anchor positioning with Base UI focus management,
Escape/outside dismissal, and accessible naming. Unsupported browsers use the
existing floating positioner. `positioning="floating"` explicitly selects it.
An already open or focused instance retains its floating renderer during
hydration to preserve focus and child state.
Use the existing `Popover` for virtual anchors or custom clipping boundaries.

```tsx
import { AnchoredPopover, Button, DeferredContent, ReadingProgress } from "@elide-dev/components";

<>
  <AnchoredPopover trigger={<Button>Project details</Button>} title="Project details">
    <p>Details and actions for this project.</p>
  </AnchoredPopover>
  <ReadingProgress />
  <section>
    {/* Keep headings outside containment and estimate the body's real height. */}
    <h2 id="configuration">Configuration</h2>
    <DeferredContent intrinsicBlockSize="42rem">{/* Expensive body */}</DeferredContent>
  </section>
</>
```

`DeferredContent` skips offscreen layout and paint. React rendering and
network requests continue. Avoid wrapping sticky/fixed content or non-portaled overlays. Printing
restores full rendering. `ReadingProgress` follows the root document scroll
timeline without JavaScript scroll listeners. It is decorative and hidden for
reduced motion, printing, or unsupported browsers. Pair it with headings and a
table of contents for accessible navigation.

## Performance example

Run `bun run perf` to measure standalone production JS and CSS, frame timing,
CPU, retired instructions where supported, and post-GC heap. See the
[consumer profiles and CI results](../apps/benchmark/profiling/README.md).

`apps/benchmark` is a prerendered production consumer covering buttons, tabs,
dialogs, switches, cards, accordions, and copy controls. Its initial content is
available before JavaScript executes. `/platform.html` exercises container
layouts, native/floating overlays, reduced motion, and long-document rendering.
`/performance.html` exercises an 80-section document and 250-command palette.
Its [Chrome DevTools MCP profiling workflow](../apps/benchmark/profiling/README.md)
records repeatable scrolling and keyboard navigation traces. Browser checks
guard stable text geometry, dynamic document layout, selection, and focus.
Run these checks from the repository root.

```sh
bun run build
bun run test
bun run --filter @elide-dev/benchmark preview
# Run the audit in another terminal with Chrome installed.
bun run --filter @elide-dev/benchmark audit
# Run a local cross-browser sweep. CI runs Chromium.
bun apps/benchmark/node_modules/playwright/cli.js install firefox webkit
BROWSERS=chromium,firefox,webkit bun --cwd apps/benchmark platform-check.mjs
BROWSERS=chromium,firefox,webkit bun --cwd apps/benchmark performance-check.mjs
```

The test starts its own preview server and checks mobile layout, both themes,
keyboard interaction, dialog focus return, selection, reduced motion, and forced
colors. The [bundle checks](../apps/benchmark/bundle-check.ts) enforce separate gzip
budgets for Button, CopyCommand, and the larger code components. The platform
checks compare enhanced and fallback colors, verify overlay placement and
focus, and exercise responsive containers, scroll progress, print, and reduced
motion. Automated accessibility checks supplement visual and assistive
technology review.

The example includes `robots.txt` and `llms.txt`. Unknown paths return 404.
Production hosting should compress responses and cache hashed assets with
`Cache-Control: public, max-age=31536000, immutable` while allowing HTML to
revalidate.

## Updating shadcn components

The shadcn CLI is pinned in [the UI workspace](../packages/ui/package.json).
Inspect registry changes before applying them.

```sh
bun --bun run --cwd packages/ui shadcn info
bun --bun run --cwd packages/ui shadcn add dialog select --dry-run
bun --bun run --cwd packages/ui shadcn add dialog --diff src/components/dialog.tsx
```

Our `base-nova` components preserve Base UI composition and customize tokens,
animation, and accessibility. Merge changes selectively to preserve those
choices. The docs `Sidebar` has a different API from shadcn’s application
sidebar. See the [CLI documentation](https://ui.shadcn.com/docs/cli) and
[component priorities](../COMPONENTS.md#cloud-component-priorities).

The workspace uses TypeScript 7. The [tsup patch](../patches/tsup@9.0.0.patch)
loads `@typescript/typescript6` for declaration generation. Check declaration
output and [bundle budgets](../apps/benchmark/bundle-check.ts) when changing
the build tools or class merging utilities.
