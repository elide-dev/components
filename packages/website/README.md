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

Copy the resulting `dist/private/website-<commit>.tgz` into the consuming
application's vendor directory. Install it with npm or Bun as a local file.
Keep the Git revision in the filename and commit the lockfile. For example,
with the release SHA in `REVISION` run the following in the application.

```sh
npm install "./vendor/website-${REVISION}.tgz"
```

The archive pins its public components peer to the checkout's version.
It contains built JavaScript, declarations and CSS. It requires no install
scripts or workspace links. Rebuild it when updating the Git pin.

## Entry points

```tsx
import "@elide-dev/components/styles.css";
import "@elide-dev/website/styles.css";
import { AppNav } from "@elide-dev/components";
import { ElideLogo } from "@elide-dev/website/logo";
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

| Previous import | New import under @elide-dev/website |
| --- | --- |
| ElideLogo, ElideMark, ElideWordmark from the components root or components/elide-logo | `/logo` |
| components/elements/logo | `/react-element` |
| elements/logo | `/element` |
| elements/define/logo | `/define/logo` |
| renderLogo from elements/ssr | `/ssr` |

AppNav now leaves its logo slot empty by default. Lit-only consumers can
import `/brand.css` for theme switching. The full website stylesheet includes
these rules. Linked and raster formats still need a host-provided asset URL.
