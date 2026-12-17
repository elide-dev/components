import { createElement, type ComponentType, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ElideLogo } from "@elide-dev/brand/logo";
import "@elide-dev/brand/styles.css";
import * as ui from "@elide-dev/components";
import { fixtures } from "./primitive-fixtures";
import selected from "./catalog-stories.json";
import "./style.css";

type Args = Record<string, unknown>;
type Context = { loaded: Args; globals: { theme: string } };
type Example = {
  args?: Args;
  component?: ComponentType<Args>;
  render?: (args: Args, context: Context) => ReactNode;
  loaders?: Array<() => Promise<Args>>;
};
type Stories = Record<string, Example> & { default: Example };
// Branded examples live in Storybook so the public UI package stays independent.
const storyModules = import.meta.glob<Stories>([
  "../../../packages/ui/src/stories/*.stories.tsx",
  "../../storybook/stories/AppNav.stories.tsx",
]);
const stories = new Map<string, () => Promise<Stories>>();
for (const [path, load] of Object.entries(storyModules)) {
  const name = path.slice(path.lastIndexOf("/") + 1, -".stories.tsx".length);
  if (stories.has(name)) throw Error("Duplicate fixture " + name);
  stories.set(name, load);
}
const definitions = {
  ...import.meta.glob("../../../packages/elements/dist/define/*.js"),
  "logo.js": () => import("@elide-dev/brand/define/logo"),
};
const container = document.getElementById("root")!;
const root = createRoot(container);
const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
const workloads = new Map<string, () => Promise<() => ReactNode>>();
// Keep both logo budgets even though Brand is outside the public catalog.
workloads.set("ElideLogo", async () => () => <ElideLogo form="full" variant="gradient" format="svg" height={48} />);
workloads.set("composition", async () => () => (
  <ui.I18nProvider locale="en">
    <ui.SidebarItem label="API" href="#api" />
    <ui.NavigationMenu>
      <ui.NavigationMenuList>
        <ui.NavigationMenuItem value="reference">
          <ui.NavigationMenuTrigger>Reference<ui.NavigationMenuIndicator /></ui.NavigationMenuTrigger>
        </ui.NavigationMenuItem>
      </ui.NavigationMenuList>
    </ui.NavigationMenu>
    <ui.DropdownMenu open>
      <ui.DropdownMenuTrigger>Project</ui.DropdownMenuTrigger>
      <ui.DropdownMenuPortal><span>Build actions</span></ui.DropdownMenuPortal>
    </ui.DropdownMenu>
  </ui.I18nProvider>
));
// Public parts that no story renders on its own: ApiMethod draws its parameters as doclet rows, and coverage
// stories show the summary beside heavier views.
workloads.set("ParamRow", async () => () => (
  <ui.ParamRow name="path" type="string" defaultValue={'"."'} description="Where to start reading." />
));
workloads.set("CoverageSummary", async () => () => (
  <ui.I18nProvider locale="en">
    <ui.CoverageSummary label="Coverage" thresholds={{ low: 0.5, high: 0.9 }} metrics={[
      { label: "Lines", covered: 192, total: 291 },
      { label: "Branches", covered: 61, total: 84 },
      { label: "Functions", covered: 17, total: 38 },
    ]} />
  </ui.I18nProvider>
));
for (const [name, render] of Object.entries(fixtures)) {
  workloads.set(name, async () => () => render(true));
}
for (const [name, example] of Object.entries(selected)) {
  const load = stories.get(name);
  if (!load) throw Error("Missing fixture " + name);
  workloads.set(name, async () => {
    const module = await load();
    const meta = module.default;
    const story = module[example];
    if (!story) throw Error("Missing story " + name + "." + example);
    const args = { ...meta.args, ...story.args };
    const loaded = Object.assign({}, ...await Promise.all([...(meta.loaders ?? []), ...(story.loaders ?? [])].map(load => load())));
    const render = story.render ?? meta.render;
    const Component = meta.component;
    if (render) {
      const context = { loaded, globals: { theme: "light" } };
      const Example = () => render(args, context);
      return () => <Example />;
    }
    if (Component) return () => createElement(Component, args);
    throw Error("No render for " + name);
  });
}

// Doclet elements share the inputs from their React stories.
const elements: Record<string, Args> = {
  "api-kind-glyph": { kind: "method" },
  "copy-command": { command: "bun run build" },
  "code-block": { label: "Install", source: "bun install" },
  terminal: { label: "Output", source: "\x1b[32mBuild complete\x1b[0m" },
  playback: { cast: { version: 2, cols: 80, rows: 12, duration: 1, markers: [], events: [{ time: 0, kind: "o", data: "Build" }] } },
  logo: { height: 40 },
  select: { label: "Version", children: <option>Stable</option> },
};
for (const [path, load] of Object.entries(definitions)) {
  const key = path.split("/").at(-1)!.slice(0, -3);
  const name = "eld-" + key;
  workloads.set(name, async () => {
    await load();
    if (!customElements.get(name)) throw Error("Unregistered " + name);
    const props = elements[key] ?? await elementArgs(key);
    return () => createElement(name, props);
  });
}

async function elementArgs(key: string) {
  const story = key.split("-").map(part => part.charAt(0).toUpperCase() + part.slice(1)).join("");
  const load = stories.get(story);
  if (!load) throw Error("Missing element fixture " + key);
  const module = await load();
  if (!module.default.args) throw Error("Missing element props " + key);
  return module.default.args;
}

type Fiber = { type: unknown; elementType: unknown; child: Fiber | null; sibling: Fiber | null };
const exportsByType = new Map<unknown, string>(Object.entries(ui).map(([name, type]) => [type, name]));
exportsByType.set(ElideLogo, "ElideLogo");
function mounted(fiber: Fiber | null, names: Set<string>) {
  for (let node = fiber; node; node = node.sibling) {
    const name = exportsByType.get(node.elementType) ?? exportsByType.get(node.type);
    if (name) names.add(name);
    mounted(node.child, names);
  }
}
let render: () => ReactNode;
let element: (HTMLElement & { requestUpdate(): void; updateComplete: Promise<boolean> }) | null;
async function update() {
  const intervals = [];
  let last = await frame();
  for (let i = 0; i < 6; i++) {
    if (element) {
      element.requestUpdate();
      await element.updateComplete;
    } else {
      root.render(render());
    }
    // Chromium can deliver two callbacks with the same frame timestamp.
    // Measure through the next refresh without issuing another update.
    const timestamp = await frame();
    const now = timestamp === last ? await frame() : timestamp;
    intervals.push(now - last);
    last = now;
  }
  return intervals;
}
async function mount(name: string) {
  const load = workloads.get(name);
  if (!load) throw Error("Unknown workload " + name);
  render = await load();
  root.render(render());
  await frame();
  await frame();
  await document.fonts.ready;
  const names = new Set<string>();
  const hook = (window as Window & { catalogRoot?: { current: Fiber } }).catalogRoot;
  if (!hook) throw Error("Missing React commit");
  mounted(hook.current, names);
  if (name.startsWith("eld-")) {
    element = container.querySelector(name);
    if (!element?.updateComplete) throw Error("Missing Lit instance " + name);
    await element.updateComplete;
    if (!element.shadowRoot?.childNodes.length) throw Error("Empty " + name);
    names.add(name);
  }
  return [...names].sort();
}
async function reset() {
  element = null;
  root.render(null);
  await frame();
  await frame();
}
Object.assign(window, { catalog: { names: [...workloads.keys()], mount, update, reset } });
