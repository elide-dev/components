# @elide-dev/tokens

Framework-agnostic design tokens for Elide. No dependencies, no framework — safe
to consume from any repo (docs site, marketing site, a React app, a Figma
plugin, a native target).

Values originate in the Figma **Elide Design System** variable collections
(`eld/colors`, `mode`, `eld/font`, `eld/syntax`, `tw/border-radius`). The UI now
uses purple-to-muted-rose gradients for primary actions, lavender for accent
text, tighter corner radii, and top-lit filled buttons with a quiet rim. Original magenta and brand artwork colors remain
available. Treat this package as the single source of truth.

`purple` is exported for JS/TS consumers alongside the existing scales. Use
`--primary`, `--primary-hover`, `--primary-emphasis`, and `--primary-soft` for UI
colors that adapt to light and dark themes. CTA gradients use OKLCH stops and
explicit Oklab interpolation. The stops hold nearly constant lightness and keep
purple through 65% of the fill. Both filled variants share this treatment. Hover
colors use relative OKLCH lightness where supported, with `color-mix()` and
sRGB fallbacks. `brand.gradient` exports the modern gradient;
`brand.gradientFallback` provides its sRGB alternative. Read CSS variables for
the active display-aware values. The brand artwork retains its original palette.

Buttons use a 6px radius and 1px border at every size. Filled buttons are lit
from above: `--button-shadow` adds a hairline highlight on the top edge, a soft
inner sheen, a faint shade at the foot and a short lift tinted with the face.
The rim follows the gradient's direction and stops and sits one soft step from
the face, so it defines the edge without outlining it. Hover deepens both
layers. Outline and accent buttons use a quiet border with
`--button-outline-shadow`. The radius scale also tightens panels
and other controls, while explicitly circular shapes remain circular.
Where supported, `background-clip: border-area` clips the rim to the border
without painting beneath the face; other browsers retain the layered fallback.

Button hover surfaces and shadows crossfade over 180ms on a separate pseudo
element. A press scales the control to 98% over 80ms, then settles back over
240ms. Hover never moves the hit area. Motion uses scale and opacity, with no
gradient, shadow, or layout interpolation and no JavaScript animation loop.
Keyboard focus appears immediately; reduced-motion preferences disable the
scale and transitions while preserving state feedback. The `motion` export
mirrors the `--eld-motion-*` timing tokens for other consumers.

## What's inside

| Export | Use it for |
| --- | --- |
| `@elide-dev/tokens/tokens.css` | Raw CSS custom properties (primitives + semantic light/dark). Import once at the app root. |
| `@elide-dev/tokens/theme.css` | The above **plus** a Tailwind v4 `@theme` bridge. Use in Tailwind apps. |
| `@elide-dev/tokens/fonts.css` | Self-hosted variable WOFF2 fonts with Unicode subsets and swap display. |
| `@elide-dev/tokens` (JS) | Typed token object — `magenta`, `neutral`, `syntax`, `radius`, `font`, `cssVar`… |

## Consuming

**Tailwind v4 app (docs, marketing):**

```css
/* app/styles/global.css */
@import "@elide-dev/tokens/fonts.css";
@import "tailwindcss";
@import "@elide-dev/tokens/theme.css";
```

Then use `bg-background`, `text-primary`, `rounded-lg`, `font-mono`, etc.

**Plain CSS / no Tailwind:**

```css
@import "@elide-dev/tokens/tokens.css";
.button { background: var(--primary); color: var(--primary-foreground); }
```

**JS/TS:**

```ts
import { magenta, syntax } from "@elide-dev/tokens";
chart.setSeriesColor(magenta[400]);
```

## Theming

Light is the default (on `:root`). Enable dark by adding `.dark` (or
`[data-theme="dark"]`) to `<html>`. The docs app defaults to dark at the app
level; this package stays neutral so the marketing site can default to light.
The selected theme sets `color-scheme` for native controls and scrollbars.
Feature-detected `light-dark()` pairs semantic colors and `alpha()` preserves
the source color space and alpha when deriving translucent colors. Explicit
theme values and `color-mix()` remain the fallbacks.

Text and icons in an accent or status color use the theme-aware emphasis
tokens — `--primary-emphasis`, `--info-emphasis`, `--success-emphasis`,
`--warning-emphasis`, `--danger-emphasis` (Tailwind: `text-success-emphasis`) —
over their `--*-soft` tints. The base hues (`--eld-info`, `--eld-success`, …)
are fill colors and fail AA as text on light surfaces. `bun test` checks every
semantic text/surface pairing against WCAG AA in both themes.

The **code surface is intentionally dark in both themes** (matching the Figma
Code Block), so `--code-*` and `--eld-syntax-*` do not change with theme.

### Wide-gamut color

Hex values are the sRGB palette and the fallback everywhere. On displays that
cover Display P3 (`@media (color-gamut: p3)`), the accent steps, CTA gradient,
status hues and chart series switch to OKLCH values with the same lightness
and hue and more chroma. Contrast depends on lightness, so every pairing keeps
its ratio. `bun test` measures the wide-gamut values as well as the hex ones.
Neutrals, text and surfaces are the same on every display.

Status hues share one OKLCH lightness per tier (base, `-strong`, `-deep`), so a
row of statuses carries equal weight. Warm hues turn toward orange as they
deepen, which keeps dark warning text from reading as brown.

### Chart colors

`--chart-primary` to `--chart-quaternary` identify series: the brand violet,
its warm complement, a cool cyan and the brand rose. Every pair stays apart
under simulated protanopia and deuteranopia and each clears 3:1 on cards and
the page, in both themes; `bun test` checks both. `--chart-positive` and
`--chart-negative` are reserved for outcomes with a known direction and differ
in luminance as well as hue. `--chart-neutral` is the tinted grey for "other".
Set `data-chart-palette="accessible"` on a chart or region for outcome colors
that avoid red and green altogether.

`--scrim` dims the page behind dialogs and sheets (Tailwind: `bg-scrim`).

### Evidence type

Views that show a developer evidence about their software (coverage, tests,
benchmarks, profiles) give each kind of text one slot. The reasoning is in
[`docs/design-guidance.md`](../../docs/design-guidance.md).

| Slot | Token | Tailwind | Font |
| --- | --- | --- | --- |
| Headline numbers | `--eld-font-headline` | `font-headline` | Geist |
| Table values | `--eld-font-value` | `font-value` | Google Sans Flex |
| Text | `--eld-font-sans` | `font-sans` | Inter |
| Identifiers | `--eld-font-mono` | `font-mono` | JetBrains Mono |
| Symbols | `--eld-font-symbol` | leads the two stacks above | Elide Symbols (planned) |

Use proportional figures for a headline number and tabular figures where
numbers are compared down a column. Apply `font-feature-settings:
var(--eld-value-features)` with the value font: it selects the plain zero, and
`data-eld-zero="slashed"` on any ancestor switches it.

Set `data-eld-text="system"` on the document or a subtree to move labels and
identifiers to the operating system's fonts. Headline numbers and table values
keep their own fonts.

The sizes are `--eld-text-headline` (26px), `--eld-text-headline-card` (23px),
`--eld-text-title` (13.5px), `--eld-text-data` (13px) and `--eld-text-detail`
(12px, the floor), with Tailwind utilities `text-headline` to `text-detail`.
`--eld-weight-data` (`font-data`) is 450 on light surfaces and 400 on dark.
`--eld-radius-dense` (`rounded-dense`) is the 3px corner of bars, cells and rows.

`fonts.css` declares Geist and Google Sans Flex, and a browser downloads a file
only when an element uses the family. Only Flex's weight axis is loaded, about
51 kB for Latin.

The value font is provisional. Its family is named only in `tokens.css`,
`tokens.ts` and `fonts.css`; components use `font-value` and
`--eld-value-features`, so replacing it is a change to this package alone.

### Control-room palette

Color is information. The surroundings are muted so that a saturated color
stands out, and each saturated color has one meaning.

| Token | Tailwind | Meaning |
| --- | --- | --- |
| `--data-rest`, `--data-rest-quiet` | `bg-data-rest`, `bg-data-rest-quiet` | A normal value: bars, lines and cells at rest |
| `--signal-caution` | `bg-caution` | Needs a look: a regression, a failed assertion, a missed target |
| `--signal-error` | `bg-error` | A crash, a destructive action or data loss, and nothing else |
| `--signal-improved` | `bg-improved` | Good: better than before, or a target met. A vivid green on purpose |
| `--coverage-low`, `--coverage-partial`, `--coverage-met` | `text-coverage-low`, … | Text inks for a percentage judged against a host's thresholds |
| `--signal-action` | `bg-action`, `text-action` | Yours to act on: buttons, links, focus. Never data |

The base color is for fills and marks. Each signal also has an `-ink` variant
for text and icons (`text-caution-ink`), a `-soft` variant for row tints
(`bg-caution-soft`) and a `-foreground` variant for a glyph set on the fill
itself (`text-caution-foreground`). Every signal needs a second cue, such as an arrow, a
mark, a position or a word, so a view stays correct in greyscale and in forced
colors. This is required and not only good practice: the amber fill reaches
2.2:1 on a light panel, under the 3:1 that graphical marks need.

`--env-background`, `--env-panel`, `--env-sunk`, `--env-line`,
`--env-highlight` and the three `--env-foreground` tiers are the muted
green-grey environment. Set `data-eld-environment="control-room"` on the
document or a subtree to apply it: `--background`, `--card`, `--muted`,
`--border`, the text tiers, the focus ring and the status inks all move to the
environment, so existing components follow without changes. Chart series are
restepped there to keep 3:1 on the tinted surfaces.

Set `data-eld-color-vision` on the document or a region to `protanopia`,
`deuteranopia`, `tritanopia` or `achromatopsia` (exported as `colorVision`).
Each value has its own signal and coverage variables: the red-green pair moves
"improved" from green to a vivid blue, tritanopia lightens amber and deepens
the low tier, and achromatopsia orders the tiers by lightness alone.
`data-chart-palette="accessible"` implies the red-green set. Components use
the variables and never test for the setting.

For native themes and static renderers, merge
`controlRoomStatus[vision][mode]` into `controlRoom[mode]`. The overrides
supply `errorInk`, `cautionInk` and `improvedInk` from the corresponding
coverage tiers. Backgrounds, labels and actions stay unchanged.

`bun test` checks the text tiers and signal inks against WCAG AA on every
environment surface, the fills against 3:1, every existing pairing again
inside the environment, and the signal pairs under simulated protanopia and
deuteranopia.

### Arabic text in monospace labels

Import `@elide-dev/tokens/fonts.css` to self-host the variable fonts. JetBrains Mono
remains first in the mono stack. Noto Sans Arabic supplies joined Arabic glyphs
before the browser reaches generic monospace. Its Arabic WOFF2 subset loads on
demand (about 166 kB). A Unicode-limited local fallback covers the swap interval
and token-only consumers where a compatible system face is installed.
