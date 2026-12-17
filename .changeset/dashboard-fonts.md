---
"@elide-dev/components": minor
"@elide-dev/tokens": minor
---

Add type slots for developer evidence views: `--eld-font-headline` (Geist) for headline numbers and `--eld-font-value` (Google Sans Flex) for table values, with `--eld-font-symbol` reserved for the planned symbol font. Labels stay in `--eld-font-sans` and identifiers in `--eld-font-mono`. Tailwind exposes `font-headline`, `font-value`, the `text-headline` to `text-detail` sizes, `font-data` and `rounded-dense`. `data-eld-text="system"` moves labels and identifiers to the operating system's fonts, and `data-eld-zero` switches the value font's zero through `--eld-value-features`. The tokens package's `fonts.css` self-hosts Geist and Google Sans Flex. `@elide-dev/components` ships the stacks in `tokens.css`; load the fonts yourself, or they fall back to Inter.
