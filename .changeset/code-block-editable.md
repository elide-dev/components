---
"@elide-dev/components": minor
---

`CodeBlock` can be editable: with `editable`, a textarea lies over the highlighted rows, so highlighting, the gutter
and line decorations (a compiler's errors, say) stay while the reader types. `onCodeChange` reports each edit,
`onRun` fires on Mod+Enter, Tab indents, and Escape then Tab moves focus on. `CodeLines` gains an `overlay` slot.
