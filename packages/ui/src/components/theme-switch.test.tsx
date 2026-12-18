import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { ThemeProvider } from "./theme-provider";
import { ThemeSwitch } from "./theme-switch";

beforeEach(() => localStorage.clear());

it("cycles system, light and dark, naming the mode in force and the next", async () => {
  const user = userEvent.setup();
  render(<ThemeProvider storageKey="theme-switch-test" defaultTheme="light"><ThemeSwitch /></ThemeProvider>);
  const names: string[] = [];
  const glyphs = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const button = screen.getByRole("button");
    names.push(button.getAttribute("aria-label")!);
    expect(button).toHaveAttribute("title", button.getAttribute("aria-label"));
    glyphs.add(button.querySelector("[data-glyph]")!.getAttribute("data-glyph")!);
    await user.click(button);
  }
  expect(names).toEqual(["Theme: system. Switch to light", "Theme: light. Switch to dark", "Theme: dark. Switch to system"]);
  expect(glyphs.size).toBe(3);
});
