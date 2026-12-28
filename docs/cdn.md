# Versioned browser distributions

Use a published version from [GitHub Releases](https://github.com/elide-dev/components/releases).
For example, for version `1.2.3` you would load the components with

```html
<link rel="stylesheet" href="https://js.elide.dev/components/1.2.3/tokens.css">
<script type="module" src="https://js.elide.dev/components/1.2.3/all-components.mjs"></script>
<eld-copy-command command="npm install @elide-dev/components"></eld-copy-command>
```

Each version has its own immutable directory. Use the numeric version without the tag's `v`.

| File | Contents |
| --- | --- |
| `all-components.mjs` | All native Web Components with Lit bundled |
| `copy-command.mjs`, `code-block.mjs`, `terminal.mjs`, `playback.mjs`, `select.mjs` | Standalone registration for one element |
| `summary-number.mjs`, `number-card.mjs` | Inline and card views of a localized numeric quantity |
| `api-member.mjs`, `docs-catalog-search.mjs` and [other Doclet modules](../packages/elements/README.md#doclet-elements) | Individual registrations using the tag name without `eld-` |
| `tokens.mjs`, `tokens.css` | Token exports and CSS custom properties |
| `components.json`, `custom-elements.json` | UI and Web Component catalogs |
| `ui.tgz`, `elements.tgz`, `code-core.tgz` | Bun package archives with compiled outputs and declarations |
| [`elide-themes.zip`](../README.md#developer-themes) | All developer themes, including four color vision settings and installation instructions |
| `elide-fonts.zip` | Offline TTF installers, variable WOFF2 subsets, CSS and font licenses |
| `elide-themes.vsix` | VS Code extension with all ten light and dark themes |
| `elide-light.ghostty`, `elide-dark.ghostty` | Ghostty theme files |
| `elide-light.mermaid.json`, `elide-dark.mermaid.json` | Mermaid diagram themes |
| `elide-light.mermaid.mmd`, `elide-dark.mermaid.mmd` | Optional Mermaid flowchart status classes |
| `elide-light.omp.json`, `elide-dark.omp.json` | Oh My Pi themes |
| `elide-light.pi.json`, `elide-dark.pi.json` | Pi themes |
| `elide-light.agy.json`, `elide-dark.agy.json` | Antigravity CLI themes |
| `elide-light.claude.json`, `elide-dark.claude.json` | Claude Code themes |
| `elide-light.tmTheme`, `elide-dark.tmTheme` | Codex CLI syntax themes |
| `elide.zsh-theme` | Oh My Zsh prompt for either terminal mode |
| `SHA256SUMS` | SHA-256 checksums for all distributions |

React and Preact consumers still need a bundler and the package dependencies.
Starting with the first stable npm release, the three supported packages share the CDN version.
The earlier 0.3.0 CDN archives predate the npm naming change.

## Release process

Use Conventional Commits in squash titles. A `fix:` triggers a patch and a `feat:`
triggers a minor release. Release Please updates one root release PR on pushes to
`main`. The initial version baseline is `0.2.0`. Merging the PR signs the tag and
creates a draft. CI builds that commit, tests the browser modules and uses the
default build-infra signer for OpenPGP and Sigstore signatures.
A separate job creates Sigstore-backed GitHub build attestations for every asset.
The publish job checks the tag and OpenPGP signatures, verifies each Sigstore
bundle against the pinned signer workflow, repository and release commit,
writes the assets to R2, compares every
download and checks the public module before publishing the GitHub release.
The GitHub release includes the files, detached signatures and public key.

For a local build run `bun install --frozen-lockfile`, `bun run build:cdn` and
`node apps/elements/check-cdn.mjs` with Playwright Chromium installed.
The outputs are in `dist/cdn/`.

To build the developer themes and fonts, run `bun run build:themes` from
the repository root. The standalone build writes to `dist/themes/`. Edit
[the shared mappings](../scripts/themes/themes.ts) and rerun the build to
preview a change in each tool. The release build uses the same generator,
adds the files to `SHA256SUMS` and signs them alongside the browser modules.
The theme ZIP includes instructions from the [README](../README.md#developer-themes)
with links pinned to that release. Only the standard themes have separate
downloads. The ZIP includes all four color vision variants for each mode. For an offline rebuild, extract a previous
`elide-fonts.zip` and set `ELIDE_FONT_SOURCE_DIR` to the extracted directory.
The generator verifies the same pinned desktop hashes in either mode and
reads the web fonts from the installed workspace dependencies.

If publication fails, fix the cause and **re-run failed jobs** on the original
release run to reuse the same artifacts. An identical object can be reused.
A byte mismatch stops the upload. Never replace an existing version's bytes.

## npm publishing

Release Please updates all four package manifests in the same PR as the CDN
version. After the CDN and GitHub release succeed, the `npm` job publishes the
same signed archives with provenance, in dependency order.

| Archive | Public npm name |
| --- | --- |
| `code-core.tgz` | `@elide-dev/code-core` |
| `elements.tgz` | `@elide-dev/elements` |
| `ui.tgz` | `@elide-dev/components` |

The release also signs and publishes `internal.tgz` as `@elide-dev/internal` for
first-party builds only. It includes selected brand and token outputs. Keep it
out of public package dependencies, browser bundles and preview installs.
Brand and tokens remain private workspaces, as do apps, API docs, graphics and islands.
Run `bun run release:dry` and `bash scripts/check-npm.sh` to lint the packed
archives with publint, check for private imports and test an isolated npm installation before release.

Merging the release PR authorizes direct publication. There is no staged
approval. The GitHub `npm` environment only permits deployments from `main`.
In each package's
[npm trusted publisher settings](https://docs.npmjs.com/trusted-publishers/),
choose GitHub Actions and configure the following values.

| Field | Value |
| --- | --- |
| Organization | `elide-dev` |
| Repository | `components` |
| Workflow filename | `release.yml` |
| Environment | `npm` |
| Allowed action | `npm publish` |

The GitHub-hosted npm job uses OIDC without a stored npm token. The shared
signer has no npm credentials. Validate new trusted publisher mappings with
a successful publish within two days of setup.
If publication fails, rerun the failed job. It skips existing versions only
when their SHA-512 integrity matches and waits up to ten minutes for npm to
report provenance for all four packages.

## Verify a release

Starting with 0.4.0, download a GitHub release asset and verify its build
attestation against the expected release commit. For example, set
`RELEASE_SHA` to the full commit SHA from the signed tag and run

```sh
gh attestation verify ui.tgz --repo elide-dev/components \
  --signer-workflow elide-dev/components/.github/workflows/release.yml \
  --source-digest "$RELEASE_SHA"
```

After installing the packages, run [`npm audit signatures`](https://docs.npmjs.com/generating-provenance-statements/)
in the consuming project to verify registry signatures and available provenance.
The manually published `0.4.0-rc.0` packages lack CI provenance.

## Infrastructure and credential rotation

The Elide account's `elide-static-js` bucket serves `js.elide.dev` with public
GET and HEAD CORS for all origins. The GitHub environment `components-cdn` permits
only the `main` branch. Keep the signer's `release` and `release-signing`
environments separate. Coordinate changes to the pinned shared workflow commit
with the cloud identity trust policy.

To issue new credentials, use Node 26, Cloudflare CLI 1.1+, GitHub CLI with
repository admin access, jq and sha256sum. Authorize the dedicated CLI profile
in the Elide account, then run the helper from the repository root.

```sh
cf auth create components-cdn --device --scopes user:read account:read account_api_tokens:create workers-r2-bucket-item.read workers-r2-bucket-item.write
bash scripts/configure-cdn.sh
```

The helper creates an account token scoped to object reads and writes in
`elide-static-js` and sets `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in
the environment. Revoke the previous token after checking the replacement.
