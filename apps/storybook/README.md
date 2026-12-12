# Elide Storybook

[Start the catalog](../../README.md#quick-start). The manager follows your OS
appearance. Use the **Theme** toolbar to compare light and dark components
without changing the sidebar. The viewport menu includes 320 and 390 px phones,
a 768 px tablet, and a 1280 px desktop. Measure and Outline help diagnose
spacing at those sizes.

## Inspect a component

- Open [Button Docs](http://localhost:6006/?path=/docs/primitives-button--docs)
  for props, editable controls, and source. Add `tags: ["autodocs"]` to a
  component’s story metadata for a reference page. CopyCommand and NativeSelect
  also have examples. Keep stories that require full-page portals or global
  setup in the standalone canvas.
- In [Button Primary](http://localhost:6006/?path=/story/primitives-button--primary),
  use **Pseudo States** to inspect hover, active, or focus-visible styling.
  Clear the overrides before checking interactions. The addon simulates CSS
  selectors. Use real keyboard input to check focus order and native behavior.
- Use **Accessibility** for automated checks and **Interactions** to replay
  a story’s `play` steps. The [MCP guide](./MCP.md) explains how to run
  focused checks from an agent. See [visual CI](./CI.md) for snapshot review.
