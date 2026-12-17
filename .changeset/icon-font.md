---
"@elide-dev/components": minor
"@elide-dev/website": patch
---

Icons draw from a bundled icon font instead of rendering Lucide's SVG components.

- Each icon is one `<span>` whose glyph comes from "Elide Icons", a 7.5 kB WOFF2 built from the Lucide SVGs the components use (`scripts/icons.mjs`, with Google's nanoemoji). Lucide rebuilt every icon's SVG tree on every render; the catalog now allocates 14% less overall, and icon-heavy views up to 79% less.
- `lucide-react` is no longer a dependency. Icons keep their Lucide names and props (`className`, `size`, `strokeWidth` above 2, `aria-*`) and import from `@elide-dev/components/icons`. Props typed as icons take `IconComponent`, which a Lucide icon still satisfies.
- The font loads from `styles.css` and `platform.css`, so icons need no setup. Glyphs follow `color` and forced colors like text. A two-tone icon stacks a second glyph tinted by `--eld-icon-tone`; drop an `icons/<name>.tone.svg` beside our own glyphs in `icons/` and regenerate.
- Styles that sized or colored icons through `svg` selectors now also match `[data-glyph]`.
