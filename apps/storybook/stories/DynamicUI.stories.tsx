import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { discordMessage, discordModal, type Surface } from "../../../packages/ui/src/dynamic-ui";
import { Button } from "../../../packages/ui/src/components/button";

const periods = ["Today", "Yesterday", "Last 3 days", "This week", "Last week"];
const host = { actions: new Map(["refresh", "adjust", "proposal", "pool", "reason", ...periods]
  .map((key, i) => [key, i < 5 ? "demo:" + key : "recap:v1:" + (i - 5)])) };

function capacity(updated: boolean): Surface {
  return { message: { blocks: [{ card: {
    accent: updated ? 0x31a36b : 0xe7a13f,
    items: [
      { heading: "Runner capacity" },
      { text: updated ? "All pools have spare capacity." : "Linux is full. 8 jobs are waiting for a runner." },
      { table: { columns: ["Pool", "Busy", "Total", "Queue"], rows: [
        { cells: ["Linux", "24", updated ? "32" : "24", updated ? "0" : "8"] },
        { cells: ["Arm64", "5", "8", "0"] }, { cells: ["Windows", "3", "8", "0"] },
      ] } },
      { progress: { label: "Utilization", percent: updated ? 67 : 80 } },
      { divider: {} },
      { actions: { buttons: [
        { label: "Refresh", action: "refresh" },
        { label: "Propose change", action: "adjust", tone: "DYNAMIC_TONE_PRIMARY" },
      ] } },
    ],
  } }] } };
}

function trends(updated: boolean): Surface {
  const values = updated ? [3, 5, 4, 7, 8, 10, 9, 8, 6, 5, 3, 2] : [1, 2, 1, 1, 3, 5, 4, 7, 8, 10, 9, 8];
  const start = updated ? 4 : 0;
  return { message: { blocks: [{ card: {
    accent: updated ? 0x31a36b : 0xe7a13f,
    items: [
      { heading: "Runner trends" },
      { text: updated ? "The queue is draining. Two Linux jobs are waiting." : "Linux accounts for six of the eight waiting jobs." },
      { chart: {
        title: "Queue depth", unit: "jobs", values,
        labels: values.map((_, i) => "10:" + String((start + i) * 2).padStart(2, "0")),
      } },
      { chart: {
        title: "Queue by pool", unit: "jobs", style: "DYNAMIC_CHART_STYLE_BAR",
        labels: ["Linux", "Arm64", "Windows"], values: updated ? [2, 0, 0] : [6, 2, 0],
      } },
      { text: "Two-minute samples · UTC" },
      { actions: { buttons: [{ label: updated ? "Previous sample" : "Refresh", action: "refresh" }] } },
    ],
  } }] } };
}

function recap(period: string): Surface {
  return { message: { blocks: [{ card: { accent: 0x8054e8, items: [
    { heading: "Channel highlights · " + period },
    { text: period === "Today" ? "The release candidate passed on all three runner pools." :
      "The team reviewed build queue delays and scheduled a capacity check." },
    { divider: {} },
    { text: "Partial sample · UTC · Only visible to you" },
    { actions: { buttons: periods.map(label => ({ label, action: label, disabled: period === label })) } },
  ] } }] } };
}

const proposal: Surface = { form: {
  title: "Propose a capacity change", submit: "proposal", fields: [
    { label: "Runner pool", select: { action: "pool", choices: { options: ["Linux", "Arm64", "Windows"]
      .map(label => ({ label, value: label.toLowerCase() })) } } },
    { label: "Reason", description: "Explain the expected load and duration.",
      input: { name: "reason", multiline: true, placeholder: "Release builds until midnight", maximum: 500 } },
  ],
} };

type Scenario = "Capacity" | "Highlights" | "Proposal" | "Charts";
type Row = Extract<ReturnType<typeof discordMessage>["components"][number], { type: 17 }>["components"][number];

// A visual fixture for the wire components used below. No requests or real action handlers.
/** Keys a list by its items' content, counting repeats such as two separators, so no key rests on position. */
function keyed<T>(items: readonly T[]): [string, T][] {
  const seen = new Map<string, number>();
  return items.map(item => {
    const content = JSON.stringify(item);
    const nth = seen.get(content) ?? 0;
    seen.set(content, nth + 1);
    return [content + "#" + nth, item];
  });
}

function PreviewRow({ row, click }: { row: Row; click: (id: string) => void }) {
  if (row.type === 14) return <hr className="border-border" />;
  if (row.type === 10) {
    if (row.content.startsWith("## ")) return <h2 className="text-xl font-semibold">{row.content.slice(3)}</h2>;
    if (row.content.startsWith("\u0060\u0060\u0060")) return <pre tabIndex={0} className="overflow-x-auto rounded-md border border-border bg-background p-3 font-mono text-[13px] leading-6">{row.content.slice(4, -4)}</pre>;
    return <p className="text-sm leading-relaxed">{row.content}</p>;
  }
  if (row.type === 1) return <div className="flex flex-wrap gap-2">{row.components.map(c =>
    c.type === 2 && "custom_id" in c && <Button key={c.custom_id} size="sm" variant={c.style === 1 ? "primary" : "outline"}
      disabled={c.disabled} onClick={() => click(c.custom_id)}>{c.label}</Button>)}</div>;
  throw new Error("Missing fixture for " + row.type);
}

function Lab({ scenario }: { scenario: Scenario }) {
  const [view, setView] = useState("Preview");
  const [period, setPeriod] = useState("Today");
  const [updated, setUpdated] = useState(false);
  const [editing, setEditing] = useState(scenario === "Proposal");
  const [notice, setNotice] = useState("");
  const plan = editing ? proposal : scenario === "Highlights" ? recap(period) :
    scenario === "Charts" ? trends(updated) : capacity(updated);
  const wire = plan.message ? discordMessage(plan.message, host) : discordModal(plan.form, host);
  function click(id: string) {
    if (id === "demo:refresh") setUpdated(scenario === "Charts" ? !updated : true);
    if (id === "demo:adjust") setEditing(true);
    if (id.startsWith("recap:v1:")) setPeriod(periods[Number(id.slice(-1))]!);
    setNotice("");
  }
  return <section className="mx-auto grid w-full max-w-xl gap-4 text-foreground">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-medium text-muted-foreground">Discord · Local preview</span>
      <div className="flex rounded-lg border border-border p-1">{["Preview", "Model", "Payload"].map(name =>
        <Button key={name} variant={view === name ? "outline" : "ghost"} size="sm" aria-pressed={view === name}
          onClick={() => setView(name)}>{name}</Button>)}</div>
    </div>
    {view !== "Preview" ? <pre className="max-h-96 min-w-0 overflow-auto rounded-lg border border-border bg-muted p-4 text-xs">{JSON.stringify(view === "Model" ? plan : wire, null, 2)}</pre> :
      "title" in wire ? <form className="grid gap-5 rounded-xl border border-border bg-card p-5" onSubmit={event => {
        event.preventDefault();
        setNotice("Draft ready for review. No changes applied.");
        if (scenario === "Capacity") setEditing(false);
      }}>
        <h2 className="text-xl font-semibold">{wire.title}</h2>
        {wire.components.map(({ label, component: c, description }) => <label key={label} className="grid gap-2 text-sm">
          <strong>{label}</strong>{description && <span className="text-muted-foreground">{description}</span>}
          {c.type === 3 ? <select className="rounded-md border border-border bg-background p-2" name={c.custom_id} required={c.required}>
            {c.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select> :
            c.type === 4 && <textarea className="rounded-md border border-border bg-background p-2" rows={3} required={c.required}
              name={c.custom_id} maxLength={c.max_length} placeholder={c.placeholder} />}
        </label>)}
        <div className="flex justify-end gap-2">{scenario === "Capacity" && <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>}
          <Button type="submit">Review draft</Button></div>
      </form> : keyed(wire.components).map(([key, card]) => card.type === 17 &&
        <article key={key} className="grid min-w-0 gap-3 rounded-xl border border-l-4 border-border bg-card p-4"
          style={{ borderLeftColor: "#" + card.accent_color?.toString(16).padStart(6, "0") }}>
          {keyed(card.components).map(([rowKey, row]) => <PreviewRow key={rowKey} row={row} click={click} />)}
        </article>)}
    <output className="text-sm text-muted-foreground">{notice}</output>
  </section>;
}

const meta = { title: "Dynamic UI/Discord", component: Lab, parameters: { layout: "padded" } } satisfies Meta<typeof Lab>;
export default meta;
type Story = StoryObj<typeof meta>;

export const RunnerCapacity: Story = { args: { scenario: "Capacity" } };
export const Charts: Story = { args: { scenario: "Charts" }, play: async ({ canvasElement }) => {
  const c = within(canvasElement);
  await c.findByText(/Last 8 · Min 1 · Max 10/);
  await userEvent.click(c.getByText("Model"));
  await c.findByText(/DYNAMIC_CHART_STYLE_BAR/);
  await userEvent.click(c.getByText("Preview"));
  await userEvent.click(c.getByRole("button", { name: "Refresh" }));
  await c.findByText(/Last 2 · Min 2 · Max 10/);
  await c.findByText(/Scale 0 – 2/);
  await userEvent.click(c.getByRole("button", { name: "Previous sample" }));
} };
export const ChannelHighlights: Story = { args: { scenario: "Highlights" }, play: async ({ canvasElement }) => {
  const c = within(canvasElement);
  await userEvent.click(c.getByRole("button", { name: "Yesterday" }));
  await expect(c.getByRole("heading")).toHaveTextContent("Yesterday");
  await userEvent.click(c.getByText("Payload"));
  await c.findByText(/recap:v1:1/);
  await userEvent.click(c.getByText("Preview"));
} };
export const Proposal: Story = { args: { scenario: "Proposal" } };
export const Interactions: Story = { args: { scenario: "Capacity" }, play: async ({ canvasElement }) => {
  const c = within(canvasElement);
  await userEvent.click(c.getByText("Refresh"));
  await c.findByText("All pools have spare capacity.");
  await userEvent.click(c.getByText("Propose change"));
  await userEvent.type(c.getByRole("textbox"), "Release window");
  await userEvent.click(c.getByText("Review draft"));
  await c.findByText(/Draft ready/);
} };
