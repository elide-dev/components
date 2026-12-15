import type { SourceLinkParameter } from "storybook-addon-source-link";

const repo = "https://github.com/elide-dev/components/blob/";
const exceptions: Record<string, string> = {
  DemoDeck: "components/website-demos.tsx",
  InstallChooser: "components/website-demos.tsx",
  EditorFrame: "components/website-demos.tsx",
  MediaDialog: "components/website-demos.tsx",
  StatCarousel: "components/website-demos.tsx",
  ArticleHeader: "components/website-editorial.tsx",
  BlogCard: "components/website-editorial.tsx",
  BlogGrid: "components/website-editorial.tsx",
  ReleaseTimeline: "components/website-editorial.tsx",
  BenchmarkStripPlot: "components/website-evidence.tsx",
  PassRateMeter: "components/website-evidence.tsx",
  EvidencePanel: "components/website-evidence.tsx",
  Input: "components/website-forms.tsx",
  Textarea: "components/website-forms.tsx",
  Checkbox: "components/website-forms.tsx",
  Field: "components/website-forms.tsx",
  RadioGroup: "components/website-forms.tsx",
  FormStatus: "components/website-forms.tsx",
  NewsletterSignup: "components/website-forms.tsx",
  Container: "components/website-layout.tsx",
  MarketingNav: "components/website-layout.tsx",
  AnnouncementBar: "components/website-layout.tsx",
  MarketingHero: "components/website-layout.tsx",
  FeatureSection: "components/website-layout.tsx",
  MarketingFooter: "components/website-layout.tsx",
  LogoStrip: "components/website-layout.tsx",
  IntegrationGrid: "components/website-layout.tsx",
  Faq: "components/website-layout.tsx",
  Theme: "components/theme-provider.tsx",
  Internationalization: "i18n/provider.tsx",
  DocumentTools: "components/deferred-content.tsx",
};

export function sources(importPath: string) {
  if (importPath.startsWith("./stories/")) {
    const story = "apps/storybook/" + importPath.slice(2);
    if (importPath === "./stories/ElideLogo.stories.tsx") return { story, component: "packages/brand/src/components/elide-logo.tsx" };
    if (importPath === "./stories/ElideLogoElement.stories.tsx") return { story, component: "packages/brand/src/elements/react-logo.tsx" };
    return { story };
  }
  const path = importPath.match(/(?:^|\/)(packages\/(?:ui|website)\/src\/stories\/(.+)\.stories\.tsx)$/);
  if (!path?.[1] || !path[2]) return {};
  const story = path[1], name = path[2];
  if (name === "Website" || name.includes("/")) return { story };
  const file = name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
  return { story, component: story.split("stories/")[0] + (exceptions[name] ?? `components/${file}.tsx`) };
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
