# Security policy

## Report a vulnerability privately

Use [GitHub private vulnerability reporting](https://github.com/elide-dev/components/security/advisories/new)
or email [security@elide.dev](mailto:security@elide.dev?subject=Elide%20Components%20security%20report)
with the subject “Elide Components security report”. Keep suspected
vulnerabilities out of public issues, pull requests, and Discord.

Include the affected package, commit or version, browser or runtime, and a
minimal example using synthetic data. Describe the impact, expected behavior,
and what happened. Mention whether the issue appears during a build, server
rendering, hydration, or browser interaction. Remove credentials, personal
data, and private source from recordings and logs.

## Scope

Reports are welcome for all workspaces. In particular, tell us about unexpected
execution of rendered text, exposure of private documentation, or changes to
the host page that cross a documented isolation boundary.

- **Embedded components** share the host page’s JavaScript environment. Scoped
  registries and Shadow DOM isolate registrations and styles. Use a separate
  sandboxed frame for untrusted code.
- **Code examples and recordings** display content. Applications control any
  execution callbacks. Use trusted, size-bounded recordings and synthetic
  transcripts without secrets.
- **Agent integrations** serve different audiences. Keep the development
  Storybook MCP server local. Enable WebMCP only for public documentation
  intended for discovery. Review generated Markdown, search indexes, and
  API models before deployment.

## Fixes and disclosure

Include a revision even if you use a downstream build. Maintainers assess
the impact on `main` and affected consumers, coordinate a fix and regression
test privately when needed, and discuss disclosure with the reporter.
This repository has no fixed response deadline or published maintenance
schedule for older versions.
