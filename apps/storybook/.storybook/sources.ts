import type { SourceLinkParameter } from "storybook-addon-source-link";

const ui = "packages/ui/src/";
const repo = "https://github.com/elide-dev/components/blob/";
const exceptions: Record<string, string> = {
  Theme: "components/theme-provider.tsx",
  ElideLogoElement: "elements/logo.tsx",
  Internationalization: "i18n/provider.tsx",
  DocumentTools: "components/deferred-content.tsx",
};

export function sources(importPath: string) {
  if (importPath.startsWith("./stories/")) return { story: "apps/storybook/" + importPath.slice(2) };
  const path = importPath.match(/(?:^|\/)(packages\/ui\/src\/stories\/(.+)\.stories\.tsx)$/);
  if (!path?.[1] || !path[2]) return {};
  const story = path[1], name = path[2];
  if (name.includes("/")) return { story };
  const file = name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
  return { story, component: ui + (exceptions[name] ?? `components/${file}.tsx`) };
}

const link = (label: string, file?: string) => file ? {
  label, href: repo + (import.meta.env["STORYBOOK_REVISION"] || "main") + "/" + file,
} : undefined;

export const sourceLink: SourceLinkParameter = {
  links: {
    // Storybook's default editor link assumes co-located stories.
    "component-editor": () => undefined,
    "addon-powered-by": () => undefined,
    story: ({ importPath }) => link("Story on GitHub", sources(importPath).story),
    component: ({ importPath }) => link("Component on GitHub", sources(importPath).component),
  },
};
