---
"@elide-dev/components": minor
"@elide-dev/tokens": minor
---

Add dashboard font stacks: `--eld-font-dashboard` (Atkinson Hyperlegible Next) for values and measurements, and `--eld-font-dashboard-mono` (Atkinson Hyperlegible Mono) for the identifiers beside them. Tailwind exposes them as `font-dashboard` and `font-dashboard-mono`, and the tokens package's `fonts.css` self-hosts both families. `@elide-dev/components` ships the stacks in `tokens.css`; load the fonts yourself, or they fall back to Inter and JetBrains Mono.
