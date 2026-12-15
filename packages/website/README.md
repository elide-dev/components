# @elide-dev/website

Private Elide application components. This workspace is excluded from public
npm, preview archives and CDN distributions. The source is in the components
repository. The private flag prevents npm publication and does not restrict
source visibility.

## Install from a release commit

Use a clean checkout pinned to the same release as the public components.
From the repository root run the following commands.

```sh
bun install --frozen-lockfile
bun run pack:website
```

This also builds the separate [Brand package](../brand/README.md). Website
depends on its exact Git-derived version. Copy both archives from
`dist/private/` into the consuming application's vendor directory. With
`REVISION` set to the source commit, run

```sh
npm install "./vendor/brand-${REVISION}.tgz" "./vendor/website-${REVISION}.tgz"
```

You can also install the matching Brand Git URL first and then install the
Website archive. Commit the lockfile. The website archive pins the public
components peer to the checkout's version and contains built JavaScript,
declarations and CSS. It requires no install scripts or workspace links.

## Entry points

```tsx
import "@elide-dev/components/styles.css";
import "@elide-dev/brand/styles.css";
import "@elide-dev/website/styles.css";
import { AppNav } from "@elide-dev/components";
import { ElideLogo } from "@elide-dev/brand/logo";
import { MarketingHero } from "@elide-dev/website/layout";

export function Home() {
  return <>
    <AppNav links={[]} logo={<ElideLogo height={24} variant="blend" />} />
    <MarketingHero heading="Elide" />
  </>;
}
```

Use `/layout`, `/demos`, `/forms`, `/editorial` and `/evidence` for focused
imports. The root exports the React and Preact components. Portable data
contracts are available from `@elide-dev/website/proto`.

AppNav leaves its logo slot empty by default. Import logos directly from
Brand. See its [migration table](../brand/README.md#usage) for the React, Lit
and server rendering paths.
