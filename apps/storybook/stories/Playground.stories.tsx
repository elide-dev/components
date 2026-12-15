import { useResolvedTheme } from "../../../packages/ui/src/stories/fixtures/theme";
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Button } from "../../../packages/ui/src/components/button";
import Example from "../playground/Example";
import source from "../playground/Example.tsx?raw";

const meta = { title: "Software Engineering/Docs/Playground" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const LiveEditor: Story = {
  render: function Workshop(_, { globals }) {
    const theme = useResolvedTheme(globals["theme"]);
    const [open, setOpen] = useState(false);
    return (
      <main className="mx-auto grid max-w-4xl gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-semibold">Component playground</h1>
          <Button variant="outline" onClick={() => setOpen(!open)}>{open ? "Close and reset" : "Open live editor"}</Button>
        </header>
        <p className="text-sm text-muted-foreground">
          Try Badge, Button, Callout and Switch from @elide-dev/components. Closing the editor or switching themes resets your edits.
        </p>
        {open ? (
          <iframe
            title="Elide TSX playground"
            className="h-[36rem] w-full rounded-xl border border-border"
            sandbox="allow-scripts"
            srcDoc={`<!doctype html><html class="${theme === "dark" ? "dark" : ""}">
              <head><meta charset="utf-8">
                <meta http-equiv="Content-Security-Policy" content="connect-src 'none'; frame-src 'none'; img-src data: blob:; form-action 'none'">
                <link rel="stylesheet" href="./playground/client.css"></head>
              <body><div id="root"></div><script src="./playground/client.js"></script></body></html>`}
          />
        ) : (
          <section className="overflow-hidden rounded-xl border border-border">
            <div className="grid min-h-36 place-items-center bg-card p-5"><Example /></div>
            <pre className="overflow-auto border-t border-border bg-code p-4 font-mono text-sm text-[var(--code-syntax-default)]">{source}</pre>
          </section>
        )}
      </main>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Open live editor" })).toBeVisible();
    await expect(canvas.getByText("Runs · 0")).toBeVisible();
  },
};
