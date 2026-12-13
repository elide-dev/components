import { ChevronRight, Folder, Package, FileLock2 } from "lucide-react";
import { cn } from "../lib/utils";
import { CodeGroup } from "./code-group";
import { CopyCommand } from "./copy-command";

export interface InstallStep {
  label: string;
  /** Single line, already quoted for its target shell or language. Use {{name}} and {{version}} for substitution. */
  command: string;
  /** Empty for source snippets. Defaults to the shell prompt. Never copied. */
  prompt?: string;
}

export interface InstallRecipe {
  /** Unique tab label and synchronization key within the recipe set. */
  manager: string;
  prerequisites: string;
  steps: readonly InstallStep[];
  lockfile?: string;
  /** Reversal is separate from the steps to follow in order. */
  removal?: InstallStep;
}

export interface InstallInstructionsProps {
  name: string;
  version: string;
  /** Exact working directory, displayed separately from copied commands. */
  directory: string;
  /** Pass only supported managers. The first is the static default. */
  recipes: readonly InstallRecipe[];
  /** Opt into sharing a choice with other CodeGroups. Omit for independent recipes. */
  syncKey?: string;
  className?: string;
}

/** Present trusted documentation recipes. The host owns quoting, supported versions and execution. */
export function InstallInstructions({ name, version, directory, recipes, syncKey, className }: InstallInstructionsProps) {
  if (!recipes.length) return null;
  const managers = recipes.map(recipe => recipe.manager);
  const expand = (text: string) => text.replace(/\{\{(name|version)\}\}/g, (_, field) => field === "name" ? name : version);
  const command = (step: InstallStep) => (
    <CopyCommand className="rounded-lg px-3 py-2.5 [&_code]:whitespace-pre-wrap [&_code]:wrap-anywhere"
      prompt={step.prompt} command={expand(step.command)} />
  );
  return (
    <section aria-label={`${name} ${version} · ${directory}`}
      className={cn("grid min-w-0 grid-cols-1 gap-4 rounded-xl border border-border bg-card p-4 text-sm shadow-xs sm:p-5", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Package aria-hidden size={20} />
        <bdi className="font-mono text-lg font-semibold wrap-anywhere">{name}</bdi>
        <bdi className="rounded-md bg-muted px-2 py-1 font-mono text-xs wrap-anywhere">{version}</bdi>
        <code dir="ltr" className="ms-auto inline-flex min-w-0 items-center gap-1.5 text-xs wrap-anywhere text-muted-foreground">
          <Folder aria-hidden size={14} className="shrink-0" />{directory}
        </code>
      </div>
      <CodeGroup className="[&_[role=tab]]:px-3 [&_[role=tablist]]:max-w-full [&_[role=tablist]]:flex-wrap [&_[role=tablist]]:h-auto" key={JSON.stringify(managers)} labels={managers} syncKey={syncKey}>
        {recipes.map(recipe => (
          <div key={recipe.manager} className="grid min-w-0 grid-cols-1 gap-4 pt-2">
            <p className="text-muted-foreground">{expand(recipe.prerequisites)}</p>
            <ol className="grid min-w-0 grid-cols-1">
              {recipe.steps.map((step, i) => (
                <li key={i} className="relative min-w-0 pb-5 ps-9 last:pb-0 before:absolute before:inset-y-0 before:start-3 before:border-s before:border-border last:before:hidden">
                  <div role="group" aria-label={step.label}>
                    <div className="mb-2 flex min-h-6 items-center font-medium">
                      <span aria-hidden className="absolute start-0 grid size-6 place-items-center rounded-full border border-border bg-card font-mono text-xs">{i + 1}</span>
                      {step.label}
                    </div>
                    {command(step)}
                  </div>
                </li>
              ))}
            </ol>
            {recipe.lockfile && <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
              <FileLock2 aria-hidden size={15} className="mt-0.5 shrink-0" />
              {expand(recipe.lockfile)}
            </p>}
            {recipe.removal && (
              <details className="group border-t border-border pt-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-muted-foreground hover:text-foreground">
                  <ChevronRight aria-hidden size={15} className="group-open:rotate-90 rtl:-scale-x-100" />
                  {recipe.removal.label}
                </summary>
                <div role="group" aria-label={recipe.removal.label} className="pt-3">{command(recipe.removal)}</div>
              </details>
            )}
          </div>
        ))}
      </CodeGroup>
    </section>
  );
}
