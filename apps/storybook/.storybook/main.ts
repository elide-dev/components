import type { StorybookConfig } from "@storybook/react-vite";
import "../../../scripts/compiler-api.mjs";
import { catalogRefs } from "./refs.ts";

// Keep profiling and authoring tools out of captures, CI tests and static sites.
const authoring = process.env["NODE_ENV"] === "development" && !process.env["VITEST"];

const config: StorybookConfig = {
  env: (env) => ({ ...env, STORYBOOK_REVISION: process.env["GITHUB_SHA"] || "main" }),
  refs: catalogRefs(process.env["ELIDE_STORYBOOK_REFS"]),
  stories: ["../stories/**/*.stories.tsx", "../../../packages/website/src/stories/**/*.stories.tsx", "../../../packages/ui/src/**/*.stories.@(ts|tsx|mdx)"],
  storySorts: [{
    method: "alphabetical",
    order: [
      "Software Engineering", ["Coverage", "Testing", "Benchmarking", "Docs"],
      "Website", "Dynamic UI", "Data visualization", "Composites", "Primitives", "Foundations",
    ],
  }],
  addons: [
    ...(authoring ? ["@github-ui/storybook-addon-performance-panel/react", "storybook-addon-test-codegen"] : []),
    ...(authoring && process.env["ELIDE_STORYBOOK_REVIEW"] === "1"
      ? [{ name: "storybook-addon-colab", options: { publishCollections: false } }]
      : []),
    "@storybook/addon-docs",
    "storybook-addon-tag-badges",
    "storybook-addon-source-link",
    "storybook-addon-cascade-disco",
    "storybook-addon-pseudo-states",
    "@storybook/addon-a11y",
    "@chromatic-com/storybook",
    "@storybook/addon-vitest",
    "@storybook/addon-mcp"
  ],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  // Expose component APIs and story examples to the local Storybook MCP server.
  features: { componentsManifest: true },
  typescript: { reactDocgen: "react-docgen-typescript" },
  // ElideLogo's raster modes read from @elide-dev/brand/assets under `assetBase`,
  // which defaults to /brand. Serving it here is what a consuming app does when
  // it copies the package's assets into its public directory.
  staticDirs: [
    "../public",
    { from: "../../../packages/brand/assets", to: "/brand" },
    ...(process.env["VITEST"] ? [] : ["../dist/workshop"]),
  ],
  core: { disableTelemetry: true },
  async viteFinal(cfg) {
    cfg.resolve = {
      ...cfg.resolve,
      dedupe: [...new Set([...(cfg.resolve?.dedupe ?? []), "react", "react-dom"])],
    };
    const { default: tailwindcss } = await import("@tailwindcss/vite");
    cfg.plugins = cfg.plugins ?? [];
    cfg.plugins.push(tailwindcss());
    // Codecov bundle analysis — uploads bundle stats when CODECOV_TOKEN is set
    // (CI build). No-op locally without a token.
    const { codecovVitePlugin } = await import("@codecov/vite-plugin");
    cfg.plugins.push(
      codecovVitePlugin({
        enableBundleAnalysis: Boolean(process.env["CODECOV_TOKEN"]),
        bundleName: "elide-storybook",
        ...(process.env["CODECOV_TOKEN"] && { uploadToken: process.env["CODECOV_TOKEN"] }),
      }),
    );
    return cfg;
  },
};

export default config;
