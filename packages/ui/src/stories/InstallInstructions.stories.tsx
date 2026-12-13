import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { InstallInstructions, type InstallRecipe } from "../components/install-instructions";
import { releaseFocus } from "./fixtures/focus";

function recipe(manager: string, install: string, verify: string, remove: string, lock: string): InstallRecipe {
  return {
    manager,
    prerequisites: `Use ${manager} in the project directory with an existing package.json.`,
    steps: [
      { label: "Install", command: `${install} '{{name}}@{{version}}'` },
      { label: "Import in your app", command: "import { clsx } from '{{name}}';", prompt: "" },
      { label: "Verify the installed version", command: verify },
    ],
    removal: { label: "Uninstall package", command: `${remove} '{{name}}'` },
    lockfile: `Commit ${lock} alongside package.json when dependencies change.`,
  };
}

const recipes = [
  recipe("npm", "npm install --save-exact", "npm ls '{{name}}' --depth=0", "npm uninstall", "package-lock.json"),
  recipe("pnpm", "pnpm add --save-exact", "pnpm list '{{name}}' --depth=0", "pnpm remove", "pnpm-lock.yaml"),
  recipe("Bun", "bun add --exact", "bun pm ls", "bun remove", "bun.lock"),
];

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
    await expect(panel.getByText("pnpm add --save-exact 'clsx@2.1.1'")).toBeVisible();
    await expect(panel.getByText(/pnpm-lock.yaml/)).toBeVisible();
    const removal = panel.getByText("Uninstall package");
    await userEvent.click(removal);
    await expect(panel.getByText("pnpm remove 'clsx'")).toBeVisible();
    await userEvent.click(removal);
    await userEvent.click(canvas.getByRole("tab", { name: "Bun" }));
    await expect(canvas.getByText("bun pm ls")).toBeVisible();
    await userEvent.click(npm);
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
