import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { InstallInstructions, type InstallRecipe } from "../components/install-instructions";
import { releaseFocus } from "./fixtures/focus";

const importStep = { label: "Import in your app", command: "import { clsx } from '{{name}}'", prompt: "", lang: "typescript" };

/** Each manager gets its own advice: what it needs first, how it pins, and which lockfile to commit. */
const recipes: InstallRecipe[] = [
  {
    manager: "elide",
    prerequisites: "Elide reads dependencies from elide.pkl, not package.json. Add the package there, then install the npm ecosystem.",
    steps: [
      { label: "Add to elide.pkl", command: '"npm:{{name}}@{{version}}"', prompt: "", lang: "pkl", before: "dependencies {", after: "}" },
      { label: "Install", command: "elide install --ecosystems=npm" },
      importStep,
    ],
    removal: { label: "Uninstall: delete the entry from elide.pkl, then install again", command: "elide install --ecosystems=npm" },
    lockfile: "Commit aube-lock.yaml alongside elide.pkl.",
  },
  {
    manager: "npm",
    prerequisites: "Run in the directory that holds package.json. --save-exact pins the version instead of a ^ range.",
    steps: [
      { label: "Install", command: "npm install --save-exact '{{name}}@{{version}}'" },
      importStep,
      { label: "Verify the installed version", command: "npm ls '{{name}}' --depth=0" },
    ],
    removal: { label: "Uninstall package", command: "npm uninstall '{{name}}'" },
    lockfile: "Commit package-lock.json alongside package.json.",
  },
  {
    manager: "pnpm",
    prerequisites: "In a workspace, run from the package directory, or add --filter from the root.",
    steps: [
      { label: "Install", command: "pnpm add --save-exact '{{name}}@{{version}}'" },
      importStep,
      { label: "Verify the installed version", command: "pnpm list '{{name}}' --depth=0" },
    ],
    removal: { label: "Uninstall package", command: "pnpm remove '{{name}}'" },
    lockfile: "Commit pnpm-lock.yaml. CI installs fail when it is out of date, by design.",
  },
  {
    manager: "bun",
    prerequisites: "Bun reads package.json and installs into node_modules, so tools that expect npm keep working.",
    steps: [
      { label: "Install", command: "bun add --exact '{{name}}@{{version}}'" },
      importStep,
      { label: "Verify the installed version", command: "bun pm ls" },
    ],
    removal: { label: "Uninstall package", command: "bun remove '{{name}}'" },
    lockfile: "Commit bun.lock, the text lockfile, alongside package.json.",
  },
];

/** Highlighting splits a command into tokens, so match the whole code element by its text. */
const code = (text: string) => (_: string, element: Element | null) => element?.tagName === "CODE" && element.textContent === text;

const meta = {
  title: "Software Engineering/Docs/Install instructions",
  component: InstallInstructions,
  args: { name: "clsx", version: "2.1.1", directory: "apps/docs", recipes },
  decorators: [Story => <div className="mx-auto max-w-xl"><Story /></div>],
} satisfies Meta<typeof InstallInstructions>;
export default meta;
type Story = StoryObj<typeof meta>;

export const PackageManagers: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const npm = canvas.getByRole("tab", { name: "npm" });
    npm.focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    const panel = within(canvas.getByRole("tabpanel", { name: "pnpm" }));
    await expect(panel.getByText(code("pnpm add --save-exact 'clsx@2.1.1'"))).toBeVisible();
    await expect(panel.getByText(/pnpm-lock.yaml/)).toBeVisible();
    const removal = panel.getByText("Uninstall package");
    await userEvent.click(removal);
    await expect(panel.getByText(code("pnpm remove 'clsx'"))).toBeVisible();
    await userEvent.click(removal);
    await userEvent.click(canvas.getByRole("tab", { name: "bun" }));
    await expect(canvas.getByText(code("bun pm ls"))).toBeVisible();
    await userEvent.click(canvas.getByRole("tab", { name: "elide" }));
    releaseFocus();
  },
};

export const IndependentProjects: Story = {
  render: args => (
    <div className="grid gap-6">
      <InstallInstructions {...args} />
      <InstallInstructions {...args} directory="apps/console" recipes={recipes.slice(1)} />
    </div>
  ),
};
