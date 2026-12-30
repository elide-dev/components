import type { CaseState } from "@elide-dev/code-core/test-report";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCallback, useMemo } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { HintLayer } from "../components/hint-layer";
import { HoverCardLayer } from "../components/hover-card-layer";
import {
  HoverCard, type CoverageFileCardModel, type CoverageFolderCardModel, type FindingCardModel, type HoverCardModel,
  type TaskCardModel, type TestCardModel, type TestGroupCardModel, type TestMoreCardModel,
} from "../components/hover-cards";
import { SourcePath } from "../components/source-path";
import { outcomeCell, outcomeGlyphs } from "../lib/outcome";
import { releaseFocus } from "./fixtures/focus";

const failedTest: TestCardModel = {
  kind: "test", id: "resolve-relative", name: "resolve() › keeps the extension of a relative import inside a symlinked package",
  outcome: "failed", category: "packages/cli/src/test/ts/resolve/relative.test.ts", line: 142, durationMs: 1240, slow: true,
  attempt: 2, attempts: 3, runner: "vitest", language: "TypeScript",
  message: "AssertionError: expected './math.js' to be './math.ts' // Object.is equality\n    at relative.test.ts:142:18",
  expected: "\"./math.ts\"", actual: "\"./math.js\"",
};
const erroredTest: TestCardModel = {
  kind: "test", id: "socket-reset", name: "HttpServerTest.closesIdleConnections", outcome: "errored",
  category: "dev.elide.runtime.http.HttpServerTest", line: 88, durationMs: 30_012, slow: true, runner: "JUnit 5", language: "Kotlin",
  message: "java.net.SocketException: Connection reset by peer",
};
const passedTest: TestCardModel = {
  kind: "test", id: "parse-flags", name: "parses repeated --allow-net flags", outcome: "passed",
  category: "crates/cli/src/flags.rs", line: 311, durationMs: 0.4, runner: "cargo test", language: "Rust",
};
const skippedTest: TestCardModel = {
  kind: "test", id: "wasm-gc", name: "instantiates a module with GC types", outcome: "skipped", category: "packages/wasm/test/gc.test.ts", line: 12,
};
const pendingTest: TestCardModel = { kind: "test", id: "tls-13", name: "negotiates TLS 1.3 with a session ticket", outcome: "pending", opens: false };
const group: TestGroupCardModel = {
  kind: "test-group", id: "relative", name: "packages/cli/src/test/ts/resolve/relative.test.ts",
  counts: { passed: 118, failed: 3, errored: 1, skipped: 2 }, durationMs: 9440,
  slowest: { name: "follows a symlink loop once", durationMs: 2210 },
};
const more: TestMoreCardModel = {
  kind: "test-more", id: "relative", counts: { passed: 70, failed: 2, skipped: 1 }, target: "packages/cli/src/test/ts/resolve/relative.test.ts",
};
const file: CoverageFileCardModel = {
  kind: "coverage-file", id: "resolve.ts", path: "packages/cli/src/main/ts/resolve/resolve.ts", lines: { covered: 379, total: 500 },
  branches: { covered: 61, total: 84 }, functions: { covered: 36, total: 38 }, gate: 0.8, low: 0.5, missedInReport: 968,
  uncovered: [[40, 41], [57, 57], [88, 97], [120, 131], [140, 141], [150, 150]],
};
const lowFile: CoverageFileCardModel = {
  kind: "coverage-file", id: "watch.ts", path: "packages/cli/src/main/ts/dev/watch.ts", lines: { covered: 41, total: 212 },
  functions: { covered: 3, total: 19 }, gate: 0.8, low: 0.5, missedInReport: 968, uncovered: [[18, 96], [101, 160], [171, 202]],
};
const metFile: CoverageFileCardModel = {
  kind: "coverage-file", id: "flags.ts", path: "packages/cli/src/main/ts/flags.ts", lines: { covered: 188, total: 192 },
  branches: { covered: 51, total: 54 }, gate: 0.8, low: 0.5, missedInReport: 968, uncovered: [[77, 80]],
};
const folder: CoverageFolderCardModel = {
  kind: "coverage-folder", id: "resolve", path: "packages/cli/src/main/ts/resolve", lines: { covered: 1642, total: 2104 },
  branches: { covered: 402, total: 561 }, functions: { covered: 171, total: 198 }, gate: 0.8, low: 0.5, missedInReport: 968,
  files: 14, worst: { path: "packages/cli/src/main/ts/resolve/exports.ts", covered: 96, total: 234 },
};
const warning: FindingCardModel = {
  kind: "finding", id: "f-88", severity: "warning", rule: "@typescript-eslint/no-floating-promises", tool: "eslint", status: "new", count: 12,
  message: "Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the `void` operator.",
  path: "packages/cli/src/main/ts/serve/listen.ts", line: 88, endLine: 91,
};
const error: FindingCardModel = {
  kind: "finding", id: "f-12", severity: "error", rule: "java/sql-injection", tool: "CodeQL", status: "existing",
  message: "This query depends on a user-provided value.", path: "src/main/java/dev/elide/db/Query.java", line: 214,
};
const note: FindingCardModel = {
  kind: "finding", id: "f-3", severity: "note", rule: "detekt.style.MagicNumber", tool: "detekt", status: "resolved",
  message: "This expression contains a magic number. Consider defining it to a well named constant.",
  path: "packages/engine/src/main/kotlin/dev/elide/engine/Pool.kt", line: 41,
};
const task: TaskCardModel = {
  kind: "task", id: "compileKotlin", name: ":packages:cli:compileKotlin", state: "succeeded", durationMs: 12_400, waitMs: 3100,
  after: [":packages:base:jar", ":protocol:generateProto", ":tools:shade"], cache: "miss", artifact: { name: "cli-main.jar", bytes: 4_218_000 },
};
const cachedTask: TaskCardModel = {
  kind: "task", id: "nativeImage", name: ":packages:entry:nativeCompile", state: "failed", durationMs: 318_000, waitMs: 41_200,
  after: [":packages:cli:jar"], cache: "miss",
};
const queuedTask: TaskCardModel = { kind: "task", id: "test", name: ":packages:cli:test", state: "queued", after: [":packages:cli:compileKotlin"] };

const gallery: [string, HoverCardModel[]][] = [
  ["Test", [failedTest, erroredTest, passedTest, skippedTest, pendingTest]],
  ["Test category and overflow", [group, more]],
  ["Coverage", [file, lowFile, metFile, folder]],
  ["Finding", [warning, error, note]],
  ["Benchmark", [{ kind: "generic", id: "compile", title: "Compile", tone: "var(--success-emphasis)",
    detail: "Within budget", facts: [{ label: "Median", value: "3.1 s" }, { label: "Budget", value: "4 s" }] }]],
  ["Build task", [task, cachedTask, queuedTask]],
];

function Gallery({ theme }: { theme: "light" | "dark" }) {
  return (
    <section className={theme === "dark" ? "dark" : undefined} data-theme-panel={theme}
      style={{ background: "var(--background)", color: "var(--foreground)", padding: 16 }}>
      {gallery.map(([title, cards]) => (
        <div key={title} className="mb-4 grid gap-2">
          <h2 className="text-detail text-muted-foreground select-none">{title}</h2>
          <div className="flex flex-wrap items-start gap-3">
            {cards.map(model => <div key={model.id + model.kind} data-card-crop={`${model.kind}-${model.id}`}><HoverCard model={model} /></div>)}
          </div>
        </div>
      ))}
    </section>
  );
}

const meta = {
  title: "Software Engineering/Reports/Hover cards",
  component: HoverCardLayer,
  parameters: { layout: "fullscreen" },
  args: { resolve: () => undefined },
} satisfies Meta<typeof HoverCardLayer>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every card at rest, as the layer draws it, in the light and the dark theme. */
export const EveryCard: Story = {
  render: () => <><Gallery theme="light" /><Gallery theme="dark" /></>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText("4.2 pts below 80% target")).toHaveLength(2);
    await expect(canvas.getAllByText("Click to list all of relative.test.ts")).toHaveLength(2);
  },
};

const GROUPS = ["resolve/relative.test.ts", "resolve/exports.test.ts", "serve/listen.test.ts", "serve/tls.test.ts",
  "dev/watch.test.ts", "flags.test.ts", "pkl/project.test.ts", "wasm/gc.test.ts"];
const CELLS = 400, DRAWN = 46;

/** A run of 400 tests, eight files of fifty, with a scatter of problems: fixed, so a snapshot is stable. */
function run() {
  const tests = new Map<string, TestCardModel>();
  for (let index = 0; index < CELLS; index++) {
    const file = GROUPS[index % GROUPS.length]!;
    const outcome: CaseState = index % 97 === 13 ? "errored" : index % 23 === 5 ? "failed" : index % 31 === 7 ? "skipped" : "passed";
    const durationMs = 2 + (index * 37) % 180 + (index % 23 === 5 ? 900 : 0);
    tests.set(`t${index}`, {
      kind: "test", id: `t${index}`, name: `${file.replace(/\.test\.ts$/, "").replace("/", " › ")} › case ${Math.floor(index / GROUPS.length) + 1}`,
      outcome, category: `packages/cli/src/test/ts/${file}`, line: 10 + (index * 7) % 400, durationMs, slow: durationMs > 900,
      runner: "vitest", language: "TypeScript",
      ...(outcome === "failed" ? { message: "AssertionError: expected values to be strictly equal", expected: `${index}`, actual: `${index + 1}` } : {}),
      ...(outcome === "errored" ? { message: "TypeError: Cannot read properties of undefined (reading 'path')" } : {}),
    });
  }
  return tests;
}

const tiles: CoverageFileCardModel[] = [file, lowFile, metFile];
const findings = [warning, error, note];
const tasks = [task, cachedTask, queuedTask];

function Page() {
  const tests = useMemo(run, []);
  const byGroup = useMemo(() => GROUPS.map(name => [name, [...tests.values()].filter(test => test.category!.endsWith(name))] as const), [tests]);
  const tally = (rows: readonly TestCardModel[]) => {
    const counts: Partial<Record<CaseState, number>> = {};
    for (const row of rows) counts[row.outcome!] = (counts[row.outcome!] ?? 0) + 1;
    return counts;
  };
  // The page answers for its own data: nothing a card shows is written into the grid.
  const resolve = useCallback((kind: string, id: string): HoverCardModel | undefined => {
    const rows = byGroup.find(([name]) => name === id)?.[1];
    switch (kind) {
      case "test": return tests.get(id);
      case "test-group": return rows && {
        kind, id, name: `packages/cli/src/test/ts/${id}`, counts: tally(rows), durationMs: rows.reduce((sum, row) => sum + row.durationMs!, 0),
        slowest: rows.reduce((slow, row) => row.durationMs! > slow.durationMs! ? row : slow) as { name: string; durationMs: number },
      };
      case "test-more": return rows && { kind, id, counts: tally(rows.slice(DRAWN)), target: id };
      case "coverage-file": return tiles.find(tile => tile.id === id);
      case "coverage-folder": return id === folder.id ? folder : undefined;
      case "finding": return findings.find(row => row.id === id);
      case "task": return tasks.find(row => row.id === id);
      default: return undefined;
    }
  }, [tests, byGroup]);
  return (
    <main className="mx-auto grid max-w-3xl grid-cols-1 gap-4 p-4 text-data">
      <HintLayer />
      <HoverCardLayer resolve={resolve} />
      <section aria-label="Tests" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {byGroup.map(([name, rows]) => (
          <div key={name} className="grid gap-1 rounded-dense border border-border bg-card p-1.5">
            <button type="button" data-eld-card={`test-group:${name}`} className="truncate text-start font-mono text-detail">{name.slice(name.lastIndexOf("/") + 1)}</button>
            <div data-eld-graphic="" className="flex flex-wrap gap-0.5">
              {rows.slice(0, DRAWN).map(row => (
                <button type="button" key={row.id} data-eld-card={`test:${row.id}`} aria-label={`${row.name} · ${row.outcome}`}
                  className={outcomeCell(row.outcome!)} style={{ inlineSize: 15, blockSize: 15, fontSize: 10 }}>
                  <span aria-hidden>{outcomeGlyphs[row.outcome!]}</span>
                </button>
              ))}
              <button type="button" data-eld-card={`test-more:${name}`} className="px-1 text-detail text-muted-foreground">+{rows.length - DRAWN}</button>
            </div>
          </div>
        ))}
      </section>
      <section aria-label="Coverage" data-eld-graphic="" className="flex h-24 gap-0.5">
        <button type="button" data-eld-card={`coverage-folder:${folder.id}`} title="resolve" className="w-10 rounded-dense bg-muted font-mono text-detail">…/</button>
        {tiles.map(tile => (
          <button type="button" key={tile.id} data-eld-card={`coverage-file:${tile.id}`} className="rounded-dense bg-muted px-1.5 text-start font-mono text-detail"
            style={{ flexGrow: tile.lines!.total }}>{tile.id}</button>
        ))}
        <button type="button" data-eld-card="coverage-file:unknown.ts" title="unknown.ts · no coverage data" className="w-16 rounded-dense bg-muted font-mono text-detail">?</button>
      </section>
      <ul aria-label="Findings" className="grid min-w-0 grid-cols-1 gap-px">
        {findings.map(row => (
          <li key={row.id}>
            <a href={`#${row.id}`} data-eld-card={`finding:${row.id}`} className="flex min-w-0 gap-3 border-b border-border py-1">
              <span className="min-w-0 flex-1 truncate">{row.message}</span>
              <span className="max-w-[45%] min-w-0 font-mono text-detail"><SourcePath path={row.path!} suffix={`:${row.line}`} /></span>
            </a>
          </li>
        ))}
      </ul>
      <section aria-label="Build tasks" className="flex flex-wrap gap-2">
        {tasks.map(row => (
          <button type="button" key={row.id} data-eld-card={`task:${row.id}`} className="rounded-dense border border-border px-2 py-0.5 font-mono text-detail">{row.name}</button>
        ))}
      </section>
    </main>
  );
}

/**
 * One layer and one mounted card serve 400 cells, their boxes and counts, coverage tiles, findings and build tasks.
 * A target with no model (`unknown.ts`) keeps its plain hint from `HintLayer`.
 */
export const OneLayerManyTargets: Story = {
  render: () => <Page />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvasElement.querySelectorAll("[data-eld-card^='test:']")).toHaveLength(8 * DRAWN);
    const [hint, card] = canvas.getAllByRole("tooltip", { hidden: true }) as [HTMLElement, HTMLElement];
    const cell = canvasElement.querySelector<HTMLElement>("[data-eld-card='test:t5']")!;
    await userEvent.hover(cell);
    await waitFor(() => expect(card).toBeVisible());
    await expect(card).toHaveTextContent("Failed");
    await expect(cell).toHaveAttribute("aria-describedby", card.id);
    // The card is beside its cell, never over it, and inside the viewport.
    const at = card.getBoundingClientRect(), anchor = cell.getBoundingClientRect();
    await expect(at.bottom <= anchor.top || at.top >= anchor.bottom || at.right <= anchor.left || at.left >= anchor.right).toBe(true);
    await expect(at.left >= 0 && at.top >= 0 && at.right <= window.innerWidth && at.bottom <= window.innerHeight).toBe(true);
    // The next cell takes the same card at once: still two tooltips on the page, the plain one and the rich one.
    await userEvent.hover(canvasElement.querySelector<HTMLElement>("[data-eld-card='test:t13']")!);
    await expect(card).toHaveTextContent("Errored");
    await expect(canvas.getAllByRole("tooltip", { hidden: true })).toHaveLength(2);
    await userEvent.hover(canvas.getByRole("button", { name: "?" }));
    await waitFor(() => expect(hint).toHaveTextContent("unknown.ts · no coverage data"));
    await waitFor(() => expect(card).not.toBeVisible());
    await userEvent.keyboard("{Escape}");
    await userEvent.unhover(canvas.getByRole("button", { name: "?" }));
    releaseFocus();
  },
};
