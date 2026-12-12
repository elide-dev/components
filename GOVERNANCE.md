# Governance

## Maintainers

[Elide](https://github.com/elide-dev) maintains Elide Components.
The repository administrators are [Sam Gammon](https://github.com/sgammon)
and [Dario Valdespino](https://github.com/darvld). They manage repository
access and resolve decisions that remain open after review.

## How decisions are made

Use an [issue](https://github.com/elide-dev/components/issues/new/choose)
to describe a problem or a proposal. Small fixes can go straight to a pull
request. For changes to public props, HTML tags, or design tokens, show how
an existing consumer would migrate. Include the trade-offs for keyboard
users, server rendering, and other frameworks where relevant.

Maintainers weigh the proposed behavior against existing consumers, test
results, and the [architecture](./ARCHITECTURE.md). Record decisions in the
issue or pull request so that a future contributor can find the reasoning.
If a disagreement remains, ask an administrator to review the alternatives.
New evidence or a concrete reproduction can reopen a decision.

## Changes and releases

Maintainers review code, documentation, and visual changes. Administrators
can also authorize direct commits to `main`. Changesets record intended
version bumps. Workspace packages are marked private, and merging a change
does not publish a package.

Handle [security reports](./SECURITY.md) and [conduct concerns](./CODE_OF_CONDUCT.md)
privately through their respective reporting channels.
