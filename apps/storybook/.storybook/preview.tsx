import isChromatic from "chromatic/isChromatic";
import { waitFor } from "storybook/test";
import * as React from "react";
import type { Preview, Decorator } from "@storybook/react-vite";

// Pulls in Tailwind + @elide/tokens (theme.css + fonts). One import themes the
// whole catalog.
import "./catalog.css";
import { elideTheme } from "./theme";
import { sourceLink } from "./sources";
import { preloadHighlighter } from "../../../packages/ui/src/components/shiki";

/** Global theme toggle in the toolbar. */
export const globalTypes = {
  theme: {
    description: "Color theme",
    toolbar: {
      title: "Theme",
      icon: "circlehollow",
      items: [
        { value: "light", title: "Light" },
        { value: "dark", title: "Dark" },
      ],
      dynamicTitle: true,
    },
  },
};

const withTheme: Decorator = (Story, context) => {
  const theme = context.globals.theme ?? "dark";
  const inline = context.viewMode === "docs";
  // Drive the theme from <html>, not a wrapper div: Base UI overlays (Tooltip,
  // Popover, Dialog, …) render through a Portal into <body>, so they'd escape a
  // wrapper's `.dark` class and fall back to light tokens. Toggling the class on
  // documentElement themes portaled content too — and mirrors how a consuming app
  // applies the theme.
  React.useLayoutEffect(() => {
    // Multiple inline examples share a docs page, so theme each one locally.
    if (inline) return;
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    return () => root.classList.remove("dark");
  }, [theme, inline]);
  // Isolation fixtures exercise actual body inheritance, including the addon’s CSS.
  if (context.parameters.inheritHost) return <Story />;
  return (
    <div
      className={inline && theme === "dark" ? "dark" : undefined}
      style={{
        background: "var(--background)",
        color: "var(--foreground)",
        fontFamily: "var(--eld-font-sans)",
        textAlign: inline && context.parameters.layout === "centered" ? "center" : undefined,
        minHeight: inline ? undefined : "100vh",
        padding: 32,
      }}
    >
      <Story />
    </div>
  );
};

const preview: Preview = {
  initialGlobals: { theme: "dark" },
  decorators: [withTheme],
  beforeEach() {
    if (!isChromatic()) return;
    // Set before React mounts. Base UI portals are siblings of the canvas.
    const root = document.documentElement;
    root.setAttribute("data-eld-snapshot", "");
    return () => root.removeAttribute("data-eld-snapshot");
  },
  async afterEach() {
    if (!isChromatic()) return;
    await document.fonts.ready;
    // Base UI can still be positioning an overlay or returning focus after play.
    await waitFor(() => {
      if (document.querySelector("[data-base-ui-portal] :is([data-starting-style], [data-ending-style])")) {
        throw new Error("Waiting for the overlay to finish opening or closing");
      }
    });
  },
  // Warm Shiki (as a docs site would) so code blocks highlight before first
  // paint: deterministic snapshots, no flash of plain text.
  loaders: [async () => {
    await preloadHighlighter(["typescript", "tsx", "javascript", "json", "python", "kotlin", "java", "pkl"]);
    return {};
  }],
  parameters: {
    sourceLink,
    layout: "fullscreen",
    docs: {
      theme: elideTheme(window.matchMedia("(prefers-color-scheme: dark)").matches),
      canvas: { layout: "fullscreen" },
    },
    viewport: {
      options: {
        narrow: { name: "Narrow phone", styles: { width: "320px", height: "640px" }, type: "mobile" },
        phone: { name: "Phone", styles: { width: "390px", height: "844px" }, type: "mobile" },
        tablet: { name: "Tablet", styles: { width: "768px", height: "1024px" }, type: "tablet" },
        desktop: { name: "Desktop", styles: { width: "1280px", height: "800px" }, type: "desktop" },
      },
    },
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/ } },
    a11y: { test: "error" },
    // Chromatic snapshots every story in both themes.
    chromatic: {
      modes: {
        light: { theme: "light" },
        dark: { theme: "dark" },
      },
    },
  },
};

export default preview;
