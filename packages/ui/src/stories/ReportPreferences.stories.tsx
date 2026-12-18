import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";
import { LanguageMark } from "../components/language-mark";
import { ByteSize, Duration } from "../components/measure";
import { PreferencesDialog } from "../components/preferences-dialog";
import { ThemeProvider } from "../components/theme-provider";
import { ThemeSwitch } from "../components/theme-switch";
import type { ColorVision } from "../lib/color-vision";
import { releaseFocus } from "./fixtures/focus";
import { resolveTheme } from "./fixtures/theme";

/** A report's header: what ran, how long it took, how big it is, and the reader's own settings. */
function ReportHeader({ onReset }: { onReset: () => void }) {
  const [colorVision, setColorVision] = useState<ColorVision>("default");
  return (
    <header className="flex items-center gap-3 border-b border-border px-4 py-2 text-sm">
      <LanguageMark language="kotlin" />
      <span className="font-medium">elide-runtime · jvmTest</span>
      <span className="text-muted-foreground"><Duration ms={184_220} /></span>
      <span className="text-muted-foreground"><ByteSize bytes={18_874_368} /></span>
      <span className="ms-auto flex items-center gap-1">
        <ThemeSwitch />
        <PreferencesDialog colorVision={colorVision} onColorVisionChange={setColorVision} onReset={onReset} />
      </span>
    </header>
  );
}

const meta = {
  title: "Software Engineering/Reports/Preferences",
  component: PreferencesDialog,
  args: { colorVision: "default", onColorVisionChange: fn(), onReset: fn() },
  // Held to the story's theme, so the switch and the dialog never change the snapshot's mode or a stored preference.
  render: ({ onReset }, { globals }) => (
    <ThemeProvider preference={resolveTheme(globals["theme"])} onPreferenceChange={() => {}}>
      <ReportHeader onReset={onReset} />
    </ThemeProvider>
  ),
} satisfies Meta<typeof PreferencesDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The header at rest: the dialog is closed until its button is pressed. */
export const Header: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: /Kotlin/ })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Preferences" })).toHaveAttribute("aria-expanded", "false");
  },
};

/** Open, with a colour-vision mode picked and the settings reset. */
export const Open: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Preferences" }));
    const dialog = canvas.getByRole("dialog", { name: "Preferences" });
    await expect(dialog).toBeVisible();
    const tritanopia = canvas.getByRole("radio", { name: /Blue-weak/ });
    await userEvent.click(tritanopia);
    await expect(tritanopia).toBeChecked();
    await expect(canvas.getByRole("status", { name: "Run failed" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Reset to defaults" }));
    await expect(args.onReset).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(dialog).not.toBeVisible();
    releaseFocus();
  },
};
