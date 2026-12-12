import { useState } from "react";
import { FlaskConical } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Badge } from "../../components/badge";
import { Switch } from "../../components/switch";
import { releaseFocus } from "../fixtures/focus";
import { Report } from "./Report";

const cases = [
  { name: "resolves relative imports", ms: 14 },
  { name: "prefers local modules", ms: 28, error: 'Expected "./math.ts"\nReceived "./math.js"' },
  { name: "ignores comments", ms: 6 },
  { name: "reuses cached results", ms: 9 },
];

function TestRun() {
  const [failuresOnly, setFailuresOnly] = useState(false);
  const failed = cases.filter(test => test.error);
  return (
    <Report icon={FlaskConical} title="Test results" subtitle="Compiler · resolve.test.ts">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p>{cases.length - failed.length} passed · {failed.length} failed</p>
        <label className="flex items-center gap-3">
          Failures only
          <Switch checked={failuresOnly} onCheckedChange={setFailuresOnly} aria-label="Failures only" />
        </label>
      </div>
      <ul className="@container divide-y divide-border">
        {(failuresOnly ? failed : cases).map(test => (
          <li key={test.name} className="py-3">
            <div className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm @sm:grid-cols-[auto_1fr_auto]">
              <Badge className="justify-self-start" variant={test.error ? "partial" : "supported"} dot>
                {test.error ? "Failed" : "Passed"}
              </Badge>
              <span className="col-span-2 row-start-2 @sm:col-auto @sm:row-auto">{test.name}</span>
              <span className="font-mono text-xs text-muted-foreground">{test.ms} ms</span>
            </div>
            {test.error && (
              <pre className="mt-3 rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap">{test.error}</pre>
            )}
          </li>
        ))}
      </ul>
    </Report>
  );
}

export default {
  title: "Software Engineering/Testing/Test run",
  tags: ["experimental"],
  component: TestRun,
} satisfies Meta<typeof TestRun>;

export const MixedResults: StoryObj<typeof TestRun> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("switch", { name: "Failures only" });
    await userEvent.click(toggle);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await expect(canvas.getByText("prefers local modules")).toBeVisible();
    await userEvent.keyboard(" ");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4);
    releaseFocus();
  },
};
