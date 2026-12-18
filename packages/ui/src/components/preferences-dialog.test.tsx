import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import type { ColorVision } from "../lib/color-vision";
import { PreferencesDialog } from "./preferences-dialog";
import { ThemeProvider } from "./theme-provider";
import { ThemeSwitch } from "./theme-switch";
import type { ThemePreference } from "./theme-context";

function Host({ reset }: { reset: () => void }) {
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [vision, setVision] = useState<ColorVision>("default");
  return (
    <ThemeProvider preference={theme} onPreferenceChange={setTheme} defaultTheme="light">
      <ThemeSwitch />
      <PreferencesDialog colorVision={vision} onColorVisionChange={setVision}
        onReset={() => { setTheme("system"); setVision("default"); reset(); }} />
      <output data-testid="vision">{vision}</output>
    </ThemeProvider>
  );
}

it("opens a native dialog whose choices apply at once and follow the theme switch", async () => {
  const user = userEvent.setup();
  const reset = vi.fn();
  render(<Host reset={reset} />);
  const open = screen.getByRole("button", { name: "Preferences" });
  expect(open).toHaveAttribute("title", "Preferences");
  await user.click(open);
  const dialog = screen.getByRole("dialog", { name: "Preferences" });
  expect(dialog.tagName).toBe("DIALOG");
  expect(dialog).toHaveAttribute("open");
  await user.click(screen.getByRole("radio", { name: /Green-weak/ }));
  expect(screen.getByTestId("vision")).toHaveTextContent("deuteranopia");
  await user.click(screen.getByRole("radio", { name: "Dark" }));
  expect(screen.getByRole("button", { name: "Theme: dark. Switch to system" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Theme: dark. Switch to system" }));
  expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Reset to defaults" }));
  expect(reset).toHaveBeenCalledOnce();
  expect(screen.getByRole("radio", { name: /^Default/ })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Done" }));
  expect(dialog).not.toHaveAttribute("open");
  await user.click(open);
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(dialog).not.toHaveAttribute("open");
});
