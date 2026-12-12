import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { http, HttpResponse } from "msw";
import { setupWorker } from "msw/browser";
import { mswLoader } from "msw-storybook-addon/csf3";
import { Badge } from "../../../packages/ui/src/components/badge";
import { Button } from "../../../packages/ui/src/components/button";

const endpoint = "/__examples__/test-runs/184";
const passed = () => HttpResponse.json({ passed: 118, failed: 0 });
const unavailable = () => new HttpResponse(null, { status: 503 });

// Scope the worker to this fixture. Ordinary stories don't need to boot MSW.
const mocks = mswLoader(async () => {
  const worker = setupWorker();
  await worker.start({ quiet: true, onUnhandledRequest: "bypass" });
  return worker;
});

function RunStatus() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ passed: number; failed: number } | "error" | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${endpoint}?attempt=${attempt}`, { signal: controller.signal })
      .then(response => {
        if (response.status === 202) return null;
        if (!response.ok) throw new Error("Report unavailable");
        return response.json();
      })
      .then(setResult)
      .catch(() => { if (!controller.signal.aborted) setResult("error"); });
    return () => controller.abort();
  }, [attempt]);

  return (
    <section className="mx-auto grid max-w-md gap-4 rounded-xl border border-border bg-card p-6">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-xl font-semibold">Unit tests</h1>
        <Badge>Run #184</Badge>
      </header>
      <p role="status">
        {result === null ? "Loading test results…" : result === "error" ? "Report unavailable" :
          `${result.passed} passed · ${result.failed} failed`}
      </p>
      {result === "error" && (
        <Button className="justify-self-start" onClick={() => { setResult(null); setAttempt(n => n + 1); }}>
          Retry
        </Button>
      )}
    </section>
  );
}

const meta = {
  title: "Software Engineering/Testing/Run status",
  tags: ["experimental"],
  component: RunStatus,
  loaders: [mocks],
  beforeEach: ({ msw }) => () => msw.resetHandlers(),
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Complete: Story = {
  parameters: { msw: [http.get(endpoint, passed)] },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText("118 passed · 0 failed");
  },
};

export const Loading: Story = {
  parameters: { msw: [http.get(endpoint, () => new HttpResponse(null, { status: 202 }))] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent("Loading test results");
  },
};

export const Unavailable: Story = {
  parameters: { msw: [http.get(endpoint, unavailable)] },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole("button", { name: "Retry" });
  },
};

export const Retry: Story = {
  parameters: {
    msw: [http.get(endpoint, ({ request }) =>
      new URL(request.url).searchParams.get("attempt") === "0" ? unavailable() : passed())],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: "Retry" }));
    await canvas.findByText("118 passed · 0 failed");
  },
};
