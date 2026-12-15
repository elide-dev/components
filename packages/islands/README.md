# Isolated mounts

Build with `bun run build --filter=@elide-dev/islands`. Use the core from any renderer.

```ts
import { createIsland, supportsScopedRegistry } from '@elide-dev/islands';
import { defineCopyCommand } from '@elide-dev/elements/copy-command';

if (supportsScopedRegistry()) {
  const app = createIsland(host, { define: [defineCopyCommand], theme: 'dark' });
  app.mount.append(app.create('eld-copy-command'));
  // Call app.dispose() when the host is removed.
}
```

Pass third-party definitions as functions taking a registry. Libraries that
self-register at import time need an alternate entry. Use a static fallback on
older browsers or opt into permanent document definitions with registry 'global'.
Supply same-document constructed stylesheets in sheets. Include token CSS for
the local theme and any compiled utilities the renderer uses.

```tsx
import { createReactIsland, ScopedElement } from '@elide-dev/islands/react';
import { IslandContext } from '@elide-dev/components';

const app = createReactIsland(host, { define: [defineCopyCommand] });
app.render(
  <IslandContext.Provider value={app}>
    <ScopedElement island={app} tag="eld-copy-command"
      bind={node => { node.setAttribute('command', 'npm install'); }} />
  </IslandContext.Provider>
);
```

Use ScopedElement for local tags. Ordinary JSX uses the document registry. Bind can return a cleanup function. The UI context
routes Base UI portals locally, scopes ThemeProvider to the surface and keeps
CodeGroup synchronization in memory within the island. Configure locale messages
through the existing UI provider. For other libraries supply app.portal to their
portal API and bind listeners with app.signal. Dispose before removing the host.

This is client-side composition. Shadow DOM shares the page's JS realm.
Page scrolling, modal focus management and arbitrary third-party side effects
may still affect the document. Use sandboxed frames for untrusted content.
