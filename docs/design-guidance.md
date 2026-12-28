# Design guidance for developer evidence views

This guide covers the components that show a developer evidence about their
software: coverage, test results, benchmarks, profiles, run timelines and
history. It sets the type, color, space and disclosure rules those components
share.

The test for every decision here: a professional should be able to work in the
interface for eight hours a day without fatigue, and find the one thing that
changed without reading everything else.

## Sources

The [control-room study](https://static.elideusercontent.com/samples/control-room/index.html)
and [headline examples](https://static.elideusercontent.com/samples/control-room/headline.html)
show the original comparisons. Use the `controlRoom` and `font` exports in
[`@elide-dev/tokens`](../packages/tokens/src/tokens.ts) for new renderers.
Check both modes with the [contrast and color vision tests](../packages/tokens/test/contrast.test.ts).
The [offline font bundle](../README.md#developer-themes) supplies the desktop
and web faces for reviewing these choices on another machine.

## Principles

1. **Color is information.** A saturated color always means something, and the
   same thing everywhere. The surroundings stay muted so that it stands out.
2. **High information per pixel.** Every mark, word and pixel of padding has
   to earn its place. Prefer a graphic to a sentence and a number to a label.
3. **Progressive disclosure.** This is an interactive interface. The resting
   state shows what fits; the rest appears on hover, focus or drill-down.
4. **The graphic comes first.** When space runs short, secondary numbers and
   labels go before the plot shrinks.
5. **Hierarchy comes from type and space,** not from color, boxes or capitals.

## Type

Each kind of text has one slot and one font.

| Slot | Font | Used for |
|---|---|---|
| Headline numbers | Geist | The one or two large figures at the top of a view |
| Table values | Google Sans Flex (provisional) | Numbers in rows and columns, deltas, axis ticks |
| Text | Inter, or the system font | Labels, titles, captions, hints |
| Identifiers | JetBrains Mono, or the system monospace | File, test and frame names, error messages |
| Symbols | Elide Symbols (planned) | Arrows, marks and keys inside text and numbers |

### Why each font holds its slot

**Headline numbers: Geist.** A large number needs proportional digits and a
narrow decimal point. Fixed-width digits leave visible gaps at 26 px: in a
monospace font the point takes a full digit cell, so "64.4" reads as three
separate things. Geist's point is 0.20 of the font size against a digit of
0.66, and it has both proportional and tabular figures. Its zero is round and
about 12% wider than its nine; if that reads as lopsided in a given view,
Familjen Grotesk and Funnel Display have even digits and are the fallbacks to
try.

**Table values: Google Sans Flex, for now.** In a column, fixed-width digits
are an advantage: place values line up and a longer number is visibly a bigger
number. Flex has tabular figures (0.645 of the font size) through `tnum`, a
plain zero by default and a slashed zero through the standard `zero` feature
for views where 0 and O can be confused. Its letters are proportional, so unit
suffixes stay compact, and its weight axis takes the intermediate weights the
other slots use. It has no dotted zero. Iosevka Aile held this slot first and
was set aside for its size (1.2 MB per weight) and fixed weights. The choice
is still open, so the family is named only in `packages/tokens`.

**Text: Inter, or the system font.** Labels should match the rest of the
suite, so they use the existing text font. Components must also sit well in a
host application that uses the operating system's font, so the text slot can
be switched to the system stack. Values keep their own fonts in both modes.

**Identifiers: JetBrains Mono.** Names of files, tests and stack frames are
code, and developers compare them character by character. They keep the
suite's code font.

**Symbols: a dedicated font.** The packaged subsets of our text fonts contain
few of the arrows and marks these views rely on, so the same symbol would
otherwise come from a different fallback font on each operating system. A
small symbol font, placed first in every stack and limited by `unicode-range`
to the symbols we use, makes them identical everywhere.

### Rules for setting numbers

- **Proportional figures for a number that stands alone;** tabular figures
  where numbers are compared down a column.
- **Units are quieter than the number.** Set "ms", "%" and "MB" smaller, in
  the secondary text color, in the text font, tight against the figure.
- **Words do not use the value fonts.** In "4 failed", only the 4 is a value.
- **No bold headline numbers.** Size carries the emphasis; weight stays
  regular to medium.
- **Compared numbers align for comparison.** Keep a before/after pair
  together and align every row on the arrow between them: the before value
  right-aligned to the arrow, the after value left-aligned from it. The width
  of each number is then readable at a glance.

### Sizes and weights

| Text | Size | Weight |
|---|---|---|
| Headline number, overview strip | 26 px | regular to medium |
| Headline number, in a card | 22–24 px | regular to medium |
| Card title | 13.5 px | semibold |
| Body, labels, table values | 13 px | 450 (light theme), 400 (dark theme) |
| Deepest detail | 12 px | 450 |

Nothing is set below 12 px. Do not force thin text rendering
(`-webkit-font-smoothing: antialiased`): it noticeably thins text on macOS.
System fonts often have no weight between regular and bold, so the system text
mode asks for medium and needs checking on each platform.

### Fonts considered and set aside

- **Atkinson Hyperlegible Next and Mono.** Strong at telling look-alike
  characters apart, but the zero is always slashed and cannot be switched.
- **Monospace fonts for headlines** (Iosevka, Hyperlegible Mono, B612 Mono).
  The full-width decimal point breaks large numbers apart.
- **B612.** Designed for cockpit displays, but it has no proportional figures
  and is the widest of the candidates.
- **Condensed sans fonts for values** (IBM Plex Sans Condensed, Barlow Semi
  Condensed, Archivo). Compact, but none offered a zero toggle.

## Color

### Where the approach comes from

The palette follows the human-factors tradition of industrial control rooms,
where operators watch dense displays for long shifts:

- Faber Birren's functional color work for DuPont and his *Color for
  Interiors* (chapter 16, chart 13), which coded industrial environments in
  muted greens, blues and greys.
- ANSI Z535.1, the safety color code that fixes what red, orange, yellow and
  green mean.
- NUREG-0700, the US Nuclear Regulatory Commission's human-system interface
  design review guidelines.
- ANSI/ISA-101, the standard for human-machine interfaces in process
  automation, and the *High Performance HMI Handbook* that popularized its
  grey-screen practice.

Two articles give the history and the reasoning in readable form:

- [Why so many control rooms were seafoam green](https://bethmathews.substack.com/p/why-so-many-control-rooms-were-seafoam)
- [A history of the HMI](https://docs.synnaxlabs.com/blog/history-of-the-hmi)

This is a working philosophy, not a period style. We take the reasoning and
leave the look: no retro panels, no imitation hardware.

### What is evidence and what is theory

The sources mix tested findings with historical color theory. We rely on the
first and treat the second as taste.

| Claim | Standing |
|---|---|
| A saturated item in a muted field is found fast | Supported. Operators scan for the indicator that is out of line (reported from Honeywell's 1972 study). |
| One color must keep one meaning | Supported. Inconsistent color meaning caused operator confusion (reported from EPRI's 1976 review). |
| Too many alarms destroy the value of each | Supported by alarm-flood incident analyses. |
| Text needs sufficient luminance contrast | Supported, and codified in WCAG. |
| Green is restful; seafoam reduces fatigue | Birren's theory. Not established. |
| Grey screens outperform colored ones | Weak. The studies changed several things at once, and a 2025 review found no strong evidence for any one scheme. |

So the muted green-grey environment is a choice we make because it is calm
and coordinated, not because it is proven to reduce fatigue. The rules about
reserved, consistent, sparing color are the ones with evidence behind them.

### The palette

**Environment.** Backgrounds, panels and rules are desaturated green-greys at
moderate lightness. Never pure white or pure black: both raise glare and
leave no room above or below for emphasis.

**Data at rest.** Bars, lines and cells showing a normal value are a
low-saturation grey-blue. Normal data should be visible but should not ask
for attention.

**Signals.** These are the only saturated colors, and each has one meaning.

| Color | Meaning | Never used for |
|---|---|---|
| Amber | Needs a look: a regression, a failed assertion, a missed target | Decoration, a chart series |
| Red | Error, destructive action, data loss: a crash, a delete | Ordinary failures or "worse than before" |
| Vivid green (blue for red-green color vision) | Good: improved, or a target met | Something merely present or unremarkable, which stays grey |
| Violet (brand) | Yours to act on: buttons, links, focus | Data |

Red is deliberately scarce. A view full of red teaches people to ignore it,
so a failed assertion is amber and red is kept for the crash and the
irreversible action.

**Working values** (OKLCH, light then dark theme):

| Role | Light | Dark |
|---|---|---|
| Background | `oklch(94.5% 0.008 170)` | `oklch(22% 0.012 200)` |
| Panel | `oklch(97.2% 0.006 170)` | `oklch(25.5% 0.013 200)` |
| Text | `oklch(27% 0.015 220)` | `oklch(90% 0.01 180)` |
| Secondary text | `oklch(37% 0.015 215)` | `oklch(81% 0.012 190)` |
| Tertiary text | `oklch(45% 0.014 210)` | `oklch(71% 0.012 195)` |
| Data at rest | `oklch(64% 0.032 228)` | `oklch(60% 0.03 225)` |
| Amber fill | `oklch(74% 0.15 75)` | `oklch(77% 0.14 78)` |
| Red fill | `oklch(57% 0.19 27)` | `oklch(66% 0.18 27)` |
| Green fill | `oklch(62% 0.09 165)` | `oklch(72% 0.09 165)` |
| Violet | `oklch(50% 0.2 292)` | `oklch(74% 0.14 292)` |

Each signal also has a darker "ink" variant for text and a translucent "soft"
variant for row backgrounds.

### Accessibility and color vision

**Contrast.** Against the panel, in the light and dark themes respectively:

| Color | Light | Dark |
|---|---|---|
| Text | 13.9:1 | 11.7:1 |
| Secondary text | 9.6:1 | 8.7:1 |
| Tertiary text | 6.8:1 | 6.1:1 |
| Amber and red text variants | 7.2–7.8:1 | 7.5–9.5:1 |
| Green text variant | 6.1:1 | 11.0:1 |
| Violet | 6.1:1 | 6.5:1 |
| Data at rest (fill) | 3.1:1 | 4.0:1 |
| Red fill | 4.5:1 | 4.6:1 |
| Green fill | 3.1:1 | 10.3:1 |
| Amber fill | 2.2:1 | 7.5:1 |

All text passes WCAG AA (4.5:1), and all but the violet, the light green and
the tertiary text pass AAA (7:1). One known gap: the amber fill on a light panel is 2.2:1,
below the 3:1 that WCAG asks of graphical marks. Amber cannot be both that
light and that contrasting. The rule that follows is therefore mandatory, not
optional.

**Never color alone.** Every signal carries a second cue: an arrow for
direction (↑ ↓ ≈), a mark for outcome (✓ ✕), position on an axis, or a word.
A view must remain correct in greyscale.

**Color vision.** Good news is deliberately loud: a vivid green that no other
color in a view comes near. That choice costs separation for red-green
viewers. In the default light palette the green sits 5.2 from amber and 4.0
from red in simulation (OKLab difference, against a target of 8), so there
the arrow or mark carries the meaning; the dark palette holds 8.4 or more.

A color-vision setting closes the gap. `data-eld-color-vision` on the document
or a region takes one of four values, and each has its own theme variables for
the signals and the coverage tiers:

| Value | What changes |
|---|---|
| `protanopia`, `deuteranopia` | "Improved" becomes a vivid blue, 26 or more from amber. Coverage tiers step in lightness as well as hue |
| `tritanopia` | Green and red stay; amber lightens and the low tier deepens, because amber drifts toward pink |
| `achromatopsia` | No hue: lightness alone orders the tiers, with good news the strongest ink |

Components never test for the setting. They use the variables, and the
variables change. Coverage tiers are the model: `--coverage-low`,
`--coverage-partial` and `--coverage-met` color a percentage against a host's
thresholds, and every kind of vision is tested to keep the three 8 or more
apart under its own simulation.

The [developer themes](../README.md#developer-themes) use those three text
tiers for errors, warnings and successes, including deletions and additions.
Only these status roles change. Preserve the default surfaces, code syntax,
selection and focus color. A terminal application may reuse an ANSI slot
for unrelated output, so check real captures alongside the simulated pairs.

A terminal has sixteen slots and programs use all of them, so the themes
add what the components do not need. These rules keep the additions quiet.

- **Three signals, one color each.** Red, yellow and green hold the error,
  warning and success inks in both the normal and bright rows.
- **Two quiet inks.** Blue and cyan are a grey-blue and a teal for output
  that is only different in kind, such as a directory or a string. They
  share one lightness and one chroma, below every signal.
- **One hue pattern.** Hues sit on six spokes 60° apart in OKLCH, anchored on
  the dark environment hue. Red is its complement. The action violet is the
  one hue off the wheel. The release check holds every ink to this.
- **Two text levels.** Ordinary text and one quiet tier. A third level is
  hard to tell from its neighbors.
- **A state is not an outcome.** An edited, added, deleted or untracked file
  is a kind of file. It takes a quiet ink and keeps its letter. A file with
  problems, a failed test and a merge conflict need a look, so they take
  amber. Red is for the faulty line, a run that errored and a process that a
  fault killed. A diff opened to be read keeps green and red for its lines.
- **Good never outranks bad.** The standard success ink is held to the
  chroma of the error ink.
- **A soft caret.** The caret is a large block that may blink. It keeps the
  action hue at a fraction of its chroma.
- **A softer action.** A report marks one small control with the action
  violet. An editor shows it on buttons, badges, borders and links at once,
  so the themes lower its chroma. A filled button is the largest patch of
  it and takes a quieter fill with ordinary text.
- **Source code is the exception.** Inside a source file, color directs
  attention within the text. Keywords, functions, types, strings, numbers
  and escapes each take an ink, stronger than the quiet inks. Cool hues
  mark structure and warm hues mark data. All six hold one lightness, so no
  kind of token reads heavier than another, and each clears 7:1 on the
  page. They stay on the hue wheel, comments stay quiet, and red still
  means an error.
- **A contrast floor.** A slot is both an ink and a surface. Where a program
  pairs two that do not read, the terminal moves the text toward black or
  white.
- **Seafoam in light mode.** The light themes raise the environment's chroma
  so the surface reads as seafoam. Lightness is unchanged, so contrast is
  too. This is taste, as the table above says of Birren. In an editor only
  the surface you read is seafoam. The frame around it keeps the neutral
  grey-green of the components. The page of a source file sits just above
  the terminal's seafoam, so the source inks keep their hue against it.
- **Two monospace faces.** JetBrains Mono is for source code in an editor.
  Elide Mono is for a terminal: a narrower cell, with icons in the same
  family.

**Forced colors.** Signals must survive the operating system's high-contrast
mode, where author colors are replaced. The second cue above is what carries
the meaning there.

## Information per pixel

The aim is a high ratio of information to pixels without exhausting the
reader. Density comes from removing what does not inform, not from shrinking
everything.

- **Say it with a graphic or a number.** A bar with a target tick replaces
  "coverage is below target". Words are for names and for hints that cannot
  be drawn.
- **Little text, and no capitals for structure.** No all-caps section labels
  and no explanatory captions. One short title, plus the scope it applies to,
  is enough for a card.
- **Short friendly hints are welcome** where they prevent a misreading:
  "lower is better", "newest right", "band is normal range".
- **One headline per view.** Each card leads with a single number or state.
  An overview strip holds about six gauges; more than that and none of them
  can be large enough to read at a glance.
- **Show deviation, not just value.** A gauge places the current value
  against its normal band, so the out-of-line item is found by position
  before any number is read.
- **Use symbols deliberately.** Real Unicode arrows and marks carry direction
  and outcome in one character, and they copy and read aloud correctly.
- **Make values selectable and structure not.** Numbers, names and messages
  can be selected and copied. Labels, units, hints, symbols and decorative
  marks cannot, so a selection picks up clean data. In markup, values live in
  `data`, `output`, `time`, `code` or `bdi` elements.

## Use of space

- **Tight and even.** Small radii (about 3 px in these views), compact rows,
  and modest padding. Space separates groups; it does not decorate.
- **Group by proximity before lines.** Use a rule or a box only where spacing
  alone leaves the grouping ambiguous.
- **Headlines stay on one line.** Truncate, never wrap. A wrapped headline
  pushes the graphic down and changes the card's height.
- **Columns size to their content,** and the plot takes what remains. Do not
  give a numeric column a fixed width wider than its widest value.
- **Order follows the eye.** In a comparison row, numbers sit on the left and
  the name on the right, so figures form a column and names use the
  remaining room.
- **Layout must hold when fonts change.** Switching between Elide and system
  text must not move the layout by more than a few pixels or cause overflow.

## Progressive disclosure

Rank the content of each view by importance. The top rank keeps its space;
lower ranks drop out as the container narrows and stay reachable on demand.

- **Resting state:** the headline, the graphic and the few values needed to
  read it.
- **On hover or focus:** the full text of anything truncated, and the values
  a row had to drop. Disclosure must be reachable by keyboard and must never
  cover the primary graphic.
- **On drill-down:** individual cases, long messages and history.

Size follows depth: the deeper the detail, the smaller the type, down to the
12 px floor. A long assertion message fits on one line or is truncated; it
does not get three lines of a card.

Removal follows a fixed order, driven by container width, not viewport width.
For a benchmark row: first the before/after values, then the axis labels,
then the names are truncated. The plot is last to give up space.

### Summarized numbers

A summary answers “how many?” at a glance. A run of 24,101 tests reads
**24k** in an English headline. Hover, keyboard focus or a tap reveals
**24,101**. A screen reader gets the full reading from the start. Escape
dismisses the hint. This works even when a host has no room for a wider
card or a second line.

Use `SummaryNumber` in a sentence or table cell and `NumberCard` for a
standalone labeled figure. Pass a number in its original unit. A localized
formatter chooses the magnitude and decimal separator. English uses a
lowercase k. Other locales may keep the thousands in full or group by
ten-thousands. Zero is a reading and missing data gets a dash.

- Mount one `HintLayer` per React page for focus and touch. A native title
  supplies hover detail without it. Inside a button or link use `embedded`
  and let the control take focus. A row with multiple readings should
  disclose all their exact values together. The web components provide
  their own disclosure inside their shadow roots.
- Keep the original values for sorting, bar lengths, thresholds, accessible
  ranges, exports and calculations. Summarize only at the point of display.
  Raw numbers in `StatStrip` and numeric `DataTable` cells follow this rule.
  Host-formatted strings, identifiers and version numbers stay as written.
- Preserve detail when it changes the conclusion. In a run with one failure,
  **24,100 / 24,101** must never read **24k / 24k**. Paired counts and
  before/after measurements keep both figures exact on a rounding tie.
  Use `exact` for a reconciliation table, a precise threshold or a static
  report whose readers need every digit.
- Keep percentages and durations in their domain's units. Pass the unit
  separately when a quantity needs one. Avoid appending another magnitude
  to a preformatted value.

## Checklist for a new view

- One headline, in the headline-number font, on one line.
- Normal data is grey-blue; only deviations are colored.
- Every colored signal has a second cue and reads correctly in greyscale.
- Red appears only for errors, destructive actions or data loss.
- Compared numbers are aligned and rounding preserves meaningful differences.
- Every summarized count discloses the exact reading by keyboard, hover and tap.
- Units are quieter than their numbers; words are not in a value font.
- Values are selectable; labels and symbols are not.
- Nothing wraps or overflows at narrow widths, in either text mode, in
  either theme.
- Truncated and dropped content is reachable by hover and by keyboard.
