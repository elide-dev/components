import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import { CopyCommand } from "../components/copy-command";
import { DeferredContent } from "../components/deferred-content";
import { ReadingProgress } from "../components/reading-progress";
import { TableOfContents } from "../components/table-of-contents";
import { keyed } from "../lib/utils";

const meta = {
  title: "Software Engineering/Docs/DocumentTools",
  id: "composites-documenttools",
  component: DeferredContent,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DeferredContent>;

export default meta;
type Story = StoryObj<typeof meta>;

const sections = [
  {
    id: "document-installation", label: "Installation", command: "curl -sSL elide.sh | bash",
    lead: "Install Elide once per machine. The installer puts a single binary on your path and changes nothing else.",
    steps: ["Run the installer in a terminal.", "Open a new shell so the path change applies.", "Check the version with `elide --version`.",
      "Pin the version in CI so builds match your machine.", "Add the binary to your editor's terminal profile.",
      "Remove older runtimes from the path if they shadow it.", "Read the release notes for the version you installed.",
      "Keep the installer output with your setup notes."],
  },
  {
    id: "document-configuration", label: "Configuration", command: "elide init",
    lead: "Project settings live in `elide.pkl`, next to your source, so every environment starts from the same file.",
    steps: ["Create the project file with `elide init`.", "Name the project and its entry point.", "Declare dependencies in the `dependencies` block.",
      "Run `elide install` to write the lockfile.", "Commit `elide.pkl` and the lockfile together.", "Set per-environment values with amends, not copies.",
      "Keep secrets out of the file; read them from the environment.", "Review configuration changes like code."],
  },
  {
    id: "document-development", label: "Development", command: "elide run src/main.ts",
    lead: "Run sources directly while you work. TypeScript, Python and Kotlin run without a separate build step.",
    steps: ["Start the entry point with `elide run`.", "Edit a source file and run it again.", "Run the tests with `elide test`.",
      "Open the coverage report from the test output.", "Profile a slow path before changing it.", "Format and lint before you push.",
      "Keep generated files out of version control.", "Share the run command in the project readme."],
  },
  {
    id: "document-deployment", label: "Deployment", command: "elide build",
    lead: "Build a release artifact once and promote the same artifact through each environment.",
    steps: ["Build the artifact with `elide build`.", "Record the artifact digest with the release.", "Run the smoke tests against the artifact.",
      "Promote the same digest to staging, then production.", "Watch error rates for the first hour.", "Keep the previous artifact ready to roll back.",
      "Tag the release in version control.", "Publish the release notes."],
  },
];

/** Code named in a step reads as code. */
function step(text: string) {
  return keyed(text.split(/(`[^`]+`)/), part => part).map(({ item: part, key }) => part.startsWith("`")
    ? <code key={key} className="font-mono text-[0.92em] text-foreground">{part.slice(1, -1)}</code>
    : part);
}

/** Open this story in its own tab to try the document scroll timeline. The
 * heading is intentionally outside each contained body: the table of contents
 * can measure it without forcing the body to render. */
export const LongDocument: Story = {
  render: () => (
    <>
      <ReadingProgress />
      <div className="mx-auto grid max-w-5xl gap-12 px-6 py-10 md:grid-cols-[minmax(0,1fr)_12rem]">
        <article className="min-w-0 max-w-[68ch]">
          <header className="mb-10 space-y-2">
            <p className="text-xs text-muted-foreground">Guides</p>
            <h1 className="font-display text-3xl font-semibold tracking-tight">Project guide</h1>
            <p className="text-muted-foreground">From your first command to a production deployment.</p>
          </header>
          {sections.map(section => (
            <section key={section.id} aria-labelledby={section.id} className="mb-12">
              <h2 id={section.id} className="mb-3 scroll-mt-8 font-display text-xl font-semibold tracking-tight">
                {section.label}
              </h2>
              <DeferredContent intrinsicBlockSize="30rem" className="space-y-4">
                <p className="leading-relaxed">{step(section.lead)}</p>
                <CopyCommand command={section.command} />
                <ol className="divide-y divide-border border-y border-border">
                  {keyed(section.steps, text => text).map(({ item: text, key }, index) => (
                    <li key={key} className="grid grid-cols-[2ch_minmax(0,1fr)] gap-x-3 py-2 text-sm leading-relaxed">
                      <span className="text-muted-foreground tabular-nums">{index + 1}</span>
                      <span>{step(text)}</span>
                    </li>
                  ))}
                </ol>
              </DeferredContent>
            </section>
          ))}
        </article>
        <aside className="hidden md:block">
          <div className="sticky top-8">
            <TableOfContents items={sections} />
          </div>
        </aside>
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const section of sections) {
      const heading = canvas.getByRole("heading", { name: section.label });
      await expect(heading.closest("[data-slot='deferred-content']")).toBeNull();
      await expect(canvas.getByRole("link", { name: section.label })).toHaveAttribute("href", `#${section.id}`);
    }
    await expect(canvas.queryByRole("progressbar")).toBeNull();

    const progress = canvasElement.querySelector<HTMLElement>("[data-slot='reading-progress']")!;
    if (!CSS.supports("animation-timeline: scroll(root block)") || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await expect(getComputedStyle(progress).display).toBe("none");
      return;
    }

    // Exercise the native timeline, including document-size changes when the
    // browser starts rendering a previously skipped body. No scroll listener
    // updates the indicator; the transform must follow the actual scroll range.
    try {
      await waitFor(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        expect(new DOMMatrixReadOnly(getComputedStyle(progress).transform).a).toBeGreaterThan(0.99);
      });
    } finally {
      window.scrollTo(0, 0);
      await waitFor(() => {
        expect(new DOMMatrixReadOnly(getComputedStyle(progress).transform).a).toBeLessThan(0.01);
      });
    }
  },
};
