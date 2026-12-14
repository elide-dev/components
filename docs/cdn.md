# Versioned browser distributions

Use a published version from [GitHub Releases](https://github.com/elide-dev/components/releases).
For example, for version `1.2.3` you would load the components with

```html
<link rel="stylesheet" href="https://js.elide.dev/components/1.2.3/tokens.css">
<script type="module" src="https://js.elide.dev/components/1.2.3/all-components.mjs"></script>
<eld-logo height="40"></eld-logo>
```

Each version has its own immutable directory. Use the numeric version without the tag's `v`.

| File | Contents |
| --- | --- |
| `all-components.mjs` | All native Web Components with Lit bundled |
| `logo.mjs`, `copy-command.mjs`, `code-block.mjs`, `terminal.mjs`, `playback.mjs`, `select.mjs` | Standalone registration for one element |
| `brand.mjs`, `tokens.mjs`, `tokens.css` | Brand geometry, token exports and CSS custom properties |
| `components.json`, `custom-elements.json` | UI and Web Component catalogs |
| `ui.tgz`, `elements.tgz`, `brand.tgz`, `tokens.tgz`, `code-core.tgz` | Bun package archives with compiled outputs and declarations |
| `SHA256SUMS` | SHA-256 checksums for all distributions |

React and Preact consumers still need a bundler and the package dependencies.
The CDN release version is independent of package versions and the Changesets npm process.

## Release process

Use Conventional Commits in squash titles. A `fix:` triggers a patch and a `feat:`
triggers a minor release. Release Please updates one root release PR on pushes to
`main`. The initial version baseline is `0.2.0`. Merging the PR signs the tag and
creates a draft. CI builds that commit, tests the browser modules and uses the
default build-infra signer for OpenPGP and Sigstore signatures. The publish job
checks the tag and OpenPGP signatures, writes the assets to R2, compares every
download and checks the public module before publishing the GitHub release.
The GitHub release includes the files, detached signatures and public key.

For a local build run `bun install --frozen-lockfile`, `bun run build:cdn` and
`node apps/elements/check-cdn.mjs` with Playwright Chromium installed.
The outputs are in `dist/cdn/`.

If publication fails, fix the cause and **re-run failed jobs** on the original
release run to reuse the same artifacts. An identical object can be reused.
A byte mismatch stops the upload. Never replace an existing version's bytes.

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
