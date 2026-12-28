import isChromatic from "chromatic/isChromatic";
import { waitFor } from "storybook/test";
import * as React from "react";
import type { Preview, Decorator } from "@storybook/react-vite";

// Pulls in Tailwind + @elide-dev/tokens (theme.css + fonts). One import themes the
// whole catalog.
import "./catalog.css";
import { GLOBALS_UPDATED } from "storybook/internal/core-events";
import { parameters as sourceParameters } from "storybook-addon-source-link/preview";
import { useResolvedTheme } from "../../../packages/ui/src/stories/fixtures/theme";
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
        { value: "system", title: "System" },
        { value: "light", title: "Light" },
        { value: "dark", title: "Dark" },
      ],
      dynamicTitle: true,
    },
  },
  // The control-room environment is the muted green-grey setting for evidence
  // views (docs/design-guidance.md). "Auto" applies it to those views only.
  environment: {
    description: "Surface environment",
    toolbar: {
      title: "Environment",
      icon: "paintbrush",
      items: [
        { value: "auto", title: "Auto" },
        { value: "brand", title: "Brand neutrals" },
        { value: "control-room", title: "Control room" },
      ],
      dynamicTitle: true,
    },
  },
  text: {
    description: "Text font",
    toolbar: {
      title: "Text",
      icon: "paragraph",
      items: [
        { value: "elide", title: "Elide text" },
        { value: "system", title: "System text" },
      ],
      dynamicTitle: true,
    },
  },
  zero: {
    description: "Zero in table values",
    toolbar: {
      title: "Zero",
      icon: "circle",
      items: [
        { value: "plain", title: "Plain zero" },
        { value: "slashed", title: "Slashed zero" },
      ],
      dynamicTitle: true,
    },
  },
  elideVision: {
    description: "Color vision",
    toolbar: {
      title: "Color vision",
      icon: "eye",
      items: [
        { value: "typical", title: "Typical vision" },
        { value: "protanopia", title: "Protanopia" },
        { value: "deuteranopia", title: "Deuteranopia" },
        { value: "tritanopia", title: "Tritanopia" },
        { value: "achromatopsia", title: "Achromatopsia" },
      ],
      dynamicTitle: true,
    },
  },
};

const VISIONS = ["protanopia", "deuteranopia", "tritanopia", "achromatopsia"];

// Evidence views and docs components share the control-room environment.
const EVIDENCE = /^(Software Engineering\/|Data visualization\/|Reports\/|Docs\/)/i;

// Portals mount on the body, so the page root carries the same attributes.
function usePageSetting(name: string, value: string | undefined, inline: boolean) {
  React.useLayoutEffect(() => {
    if (inline || !value) return;
    const root = document.documentElement;
    root.setAttribute(name, value);
    return () => root.removeAttribute(name);
  }, [name, value, inline]);
}

// Portals mount on the body. The Docs container owns its root once, so the
// individual inline examples don't fight over it when mounting or unmounting.
function usePageTheme(choice: unknown, inline = false) {
  const theme = useResolvedTheme(choice);
  React.useLayoutEffect(() => {
    if (inline) return;
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    return () => root.classList.remove("dark");
  }, [theme, inline]);
  return theme;
}

const withTheme: Decorator = (Story, context) => {
  const inline = context.viewMode === "docs";
  const theme = usePageTheme(context.globals["theme"], inline);
  const choice = context.globals["environment"];
  const environment = choice === "control-room" || (choice !== "brand" && EVIDENCE.test(context.title)) ? "control-room" : undefined;
  const text = context.globals["text"] === "system" ? "system" : undefined;
  const zero = context.globals["zero"] === "slashed" ? "slashed" : undefined;
  usePageSetting("data-eld-environment", environment, inline);
  usePageSetting("data-eld-text", text, inline);
  const vision = VISIONS.includes(context.globals["elideVision"]) ? String(context.globals["elideVision"]) : undefined;
  usePageSetting("data-eld-zero", zero, inline);
  usePageSetting("data-eld-color-vision", vision, inline);
  // Isolation fixtures exercise actual body inheritance, including the addon’s CSS.
  if (context.parameters["inheritHost"]) return <Story />;
  return (
    <div
      className={inline && theme === "dark" ? "dark" : undefined}
      data-eld-environment={environment}
      data-eld-text={text}
      data-eld-zero={zero}
      data-eld-color-vision={vision}
      style={{
        background: "var(--background)",
        color: "var(--foreground)",
        fontFamily: "var(--eld-font-sans)",
        textAlign: inline && context.parameters["layout"] === "centered" ? "center" : undefined,
        minHeight: inline ? undefined : "100vh",
        padding: 32,
      }}
    >
      <Story />
    </div>
  );
};

// Keep the source-link addon's Docs container and supply its theme live.
const SourceDocs = sourceParameters.docs.container;

function ThemedDocs({ context, ...props }: React.ComponentProps<typeof SourceDocs>) {
  const choice = React.useSyncExternalStore(
    listener => {
      context.channel.on(GLOBALS_UPDATED, listener);
      return () => context.channel.off(GLOBALS_UPDATED, listener);
    },
    () => context.getStoryContext(context.storyById())["globals"].theme,
  );
  const theme = usePageTheme(choice);
  return <SourceDocs {...props} context={context} theme={elideTheme(theme === "dark")} />;
}

const preview: Preview = {
  initialGlobals: { theme: "system", environment: "auto", text: "elide", zero: "plain", elideVision: "typical" },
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
      container: ThemedDocs,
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
