---
name: elide-components
description: Discover Elide React, Preact and Web Component APIs, find examples, and verify component changes through the repository's Storybook MCP and browser fixtures.
---

# Elide component discovery

From the repository root, run `bun run build --filter=@elide-dev/components` if the catalog
is missing or stale. Search packages/ui/dist/components.json by name, then read
only the matching packages/ui/dist/catalog/NAME.json. The story field is relative
to packages/ui. Optional inherited DOM attributes are abbreviated. Consult the
declaration file for overloads and union-specific props.

For HTML consumers check packages/elements/dist/custom-elements.json and the
elements README for registration and SSR. A matching element name in the React
catalog does not imply identical props. Use the scoped entry when embedding.

When Storybook is running, use docs-list with withStoryIds, docs-show-story
and stories-preview to retrieve a concrete example. Use test-run with a11y
enabled on affected stories. For shared style changes, check representative
consumers even when stories-changed returns no matches. See apps/storybook/MCP.md
for server startup and tool arguments. For portable elements run
`bun run test:elements` to exercise production browser fixtures.

For requested UI reviews, run the affected stories first and use review-create
to assemble the relevant states. For pinned feedback use the local CoLab
workflow in apps/storybook/MCP.md. Keep review threads out of source control.
