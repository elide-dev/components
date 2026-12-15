import { useEffect } from "react";
import { resolveTheme, useResolvedTheme } from "./fixtures/theme";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { ThemeProvider } from "../components/theme-provider";
import { useTheme } from "../components/theme-context";
import { Button } from "../components/button";

function ThemeToggleDemo({ choice }: { choice: unknown }) {
  const selected = useResolvedTheme(choice);
  const { theme, toggle, setTheme } = useTheme();
  useEffect(() => setTheme(selected), [selected, setTheme]);
  return (
    <Button variant="outline" onClick={toggle}>
      Theme: {theme}
    </Button>
  );
}

const meta = {
  title: "Composites/ThemeProvider",
  parameters: { layout: "centered" },
} satisfies Meta;

export default meta;

const storageKey = "storybook:theme-provider";

export const Toggle: StoryObj = {
  beforeEach({ globals }) {
    const root = document.documentElement;
    const previous = root.dataset["theme"];
    const saved = localStorage.getItem(storageKey);
    localStorage.setItem(storageKey, resolveTheme(globals["theme"]));
    return () => {
      if (saved === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, saved);
      if (previous === undefined) delete root.dataset["theme"];
      else root.dataset["theme"] = previous;
    };
  },
  render: (_, { globals }) => (
    <ThemeProvider storageKey={storageKey}>
      <ThemeToggleDemo choice={globals["theme"]} />
    </ThemeProvider>
  ),
  play: async ({ canvasElement, globals }) => {
    const button = within(canvasElement).getByRole("button");
    const initial = resolveTheme(globals["theme"]);
    // Exercise both directions and leave the snapshot in its requested mode.
    for (const theme of [initial === "dark" ? "light" : "dark", initial]) {
      await userEvent.click(button);
      await waitFor(() => {
        expect(button.textContent).toBe(`Theme: ${theme}`);
        expect(document.documentElement.dataset["theme"]).toBe(theme);
        expect(document.documentElement.classList.contains("dark")).toBe(theme === "dark");
      });
    }
  },
};
