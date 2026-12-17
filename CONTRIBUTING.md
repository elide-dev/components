# Contributing to Elide Components

Start with a [question or bug report](./SUPPORT.md), a small fix, or a story
that demonstrates a missing state. For a new component, describe the page
that needs it and why the existing components are hard to compose there.
Follow the [code of conduct](./CODE_OF_CONDUCT.md) and report
[vulnerabilities privately](./SECURITY.md).

## Setup

Run these commands from the checkout root with mise active in your shell.
[`mise.toml`](./mise.toml) pins Node.js and Bun.

```sh
mise install
bun install --frozen-lockfile
bun apps/storybook/node_modules/playwright/cli.js install chromium
bun run build
bun run storybook
```

Every Turbo build runs React Doctor across the workspace before building packages.
Run `bun run doctor` to check it separately. Any warning or error fails the build.

Open [Storybook](http://localhost:6006) and leave it running while you work.
Use a second terminal for checks. The [component discovery skill](./.agents/skills/elide-components/SKILL.md)
and [Storybook MCP](./apps/storybook/MCP.md) can help you find a consumer
and run a focused interaction test.

## Where to make a change

| Change | Source | How to exercise it |
| --- | --- | --- |
| React UI | [Components](./packages/ui/src/components) and [stories](./packages/ui/src/stories) | Add a story for the state and a `play` test for keyboard or pointer behavior. |
| Colors, type, or artwork | [Tokens](./packages/tokens/README.md) and [brand](./packages/brand/README.md) | Compare light and dark themes across representative components. |
| Web Components and isolated mounts | [Elements](./packages/elements/README.md) and [islands](./packages/islands/README.md) | Check the [plain browser app](./apps/elements), registration, and cleanup. |
| Docs and link previews | [API docs](./packages/apidocs/README.md) and [graphics](./packages/graphics/README.md) | Check generated pages, Markdown, and image metadata. |
| Translated labels | [Locale data](./packages/ui/src/i18n) | Follow the [internationalization guide](./docs/internationalization.md) and verify a right-to-left layout. |

Use shared tokens for
colors and spacing. Check [integration guidance](./docs/integration.md) before
changing framework aliases or refreshing shadcn components.

## Typed styles

Add a slot to the matching [style module](./packages/ui/styles) for each
component-owned class list. Use a semantic name such as `trigger` or
`activeLink`. A JSON module holds Tailwind utility lists. A `.module.css`
file holds authored rules with local class selectors. Give each module a
unique kebab-case filename.

```json
{ "trigger": "inline-flex items-center gap-2", "icon": "size-4" }
```

Run `bun run styles:generate` at the repo root. In a component, import
`{ exampleClasses as css }` from `../lib/styles/example` and use
`className={cn(css.trigger, className)}`. Commit the inputs and generated
files together. Run `bun run styles:check` to check for stale output,
unknown utilities and untyped literal classes.

Select conflicting variants explicitly. When one component styles another,
`override:absolute` gives a slot priority over the child's default within
the components layer. Use `global(h-6)` only for utilities that must remain
visible to runtime Tailwind merging. Public `eld-*` hooks, group and peer
anchors, and animation utilities keep their names automatically.

The generator also reads API docs, Astro, benchmark and Lit stylesheets.
Keep stable selectors in their generated maps. Web Component shadow parts
live in [elements/src/styles.ts](./packages/elements/src/styles.ts) and
supply both the templates and the custom elements manifest. Storybook
examples can use consumer utilities directly. The workspace check validates
literal utilities without shipping the examples in the library stylesheet.

## Verification

Run checks that cover your change. These commands start at the repository root.

```sh
bun run lint
bun run test
```

For a shorter feedback loop, use `bun run test:elements`, `bun run test:preact`,
or `bun run --cwd packages/ui test`. After building the static catalog, run
`node apps/storybook/check-snapshots.mjs` to check capture stability.

For visible changes, compare wide and narrow containers in both themes.
Use the keyboard to check focus order, dismissal, and focus return. For
animation changes, check reduced motion and repeat the capture from a fresh
page load. Explain intentional differences so reviewers can distinguish
a design change from an unfinished animation. See [visual CI](./apps/storybook/CI.md)
and [performance checks](./docs/performance-gates.md).

## Continuous integration

A pull request runs only the jobs its changes can affect. The Triage job matches changed paths against
[.github/triage.yml](./.github/triage.yml), and the expensive areas skip once they have passed on an earlier push. A
docs-only change runs nothing. Label a PR `ci:full` and re-run to run every job. The **Gate** job is the one required
check: it passes when every job that ran passed. Pushes to main always run everything.

Labels arrive on their own: `area:*` from changed paths ([labeler.yml](./.github/labeler.yml)), and subject labels such
as `bug` or `accessibility` from [triage-policy.yml](./.github/triage-policy.yml), suggested in the Labels job summary
until maintainers switch them to apply.

## Sending a change

Describe the problem, implementation, and checks in the pull request.
Link the issue and include a story or screenshots for a visual change.
Call out compatibility risks and any checks you could not run.
Use Conventional Commit titles for the [Release Please workflow](./docs/cdn.md#release-process).
A single release PR updates all three public packages together.

See [governance](./GOVERNANCE.md) for how decisions are made and
[LICENSE](./LICENSE) for the project’s dual licensing terms.

## Turborepo cache

For remote reads, provide a short-lived Elide Cloud `BUILD_LEASE_TOKEN` for the
`elide-dev-components` project and run `scripts/with-turbo-cache bun run build`.
Trusted builders with a writable lease can opt in with `BUILD_CACHE_PUSH=true`.
Without a lease, the command uses the existing Turbo configuration.

For pushes to main, each Turbo job exchanges a fresh GitHub OIDC assertion
for a five-minute lease immediately before invoking Turbo. Register one policy
per reusable workflow with the [Cloud registration guide](https://github.com/elide-dev/cloud/blob/main/docs/operations/github-turbo-cache.md).
Use the `on.push.yml` caller, `refs/heads/main`, and project `elide-dev-components`.

| Workflow | Actions repository variable |
| --- | --- |
| `job.build.yml` | `ELIDE_CACHE_POLICY_ID` |
| `check.lint.yml` | `ELIDE_CACHE_LINT_POLICY_ID` |
| `check.test.yml` | `ELIDE_CACHE_TEST_POLICY_ID` |
| `job.storybook.yml` | `ELIDE_CACHE_STORYBOOK_POLICY_ID` |

Pull requests and manual runs skip the exchange. A missing policy or failed
exchange leaves the local cache available. Release packaging runs separately.

To check restoration, temporarily set the `ELIDE_CACHE_VERIFY` repository
variable to `true` before a main push. Rerun the Packages job after five
minutes. The extra renderer build uses the same run ID as a cache input and
skips local cache reads. Compare the remote hits and output digest in the two
logs, then remove the variable.
