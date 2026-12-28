# Social cards

Code and guide cards, on the same flat ground as the data cards in `@elide-dev/apidocs`.
Run at build time with Playwright Chromium installed. Serve the output directory
at the supplied public URL. Pass the resulting map to the static or Astro apidocs
theme. Missing entries use the theme default. No browser dependencies ship to readers.

```ts
import { renderCards } from '@elide-dev/graphics';

const socialImages = await renderCards({
  index: { kind: 'Guide', title: 'Getting started' },
  'guides/run': { kind: 'Code', title: 'Run TypeScript anywhere.',
    language: 'shell', source: 'elide run server.ts' },
  'org/example/Shapes': { kind: 'API', title: 'Shapes', language: 'java',
    source: 'public class Shapes {}' },
}, 'public/cards', new URL('https://example.org/cards/'));
const theme = { extends: 'elide', socialImages };
```

Use short excerpts. The renderer limits code to three lines and truncates long titles.
Latin fonts are embedded. Other scripts depend on the build machine's fallback fonts.
Use the same OS and browser build for repeatable output. The cache key includes
the rendered markup, Chromium version, fonts, token CSS and syntax styles.
