import { installInstructionsClasses as css } from "../lib/styles/install-instructions";
import { ChevronRight, Folder, Package, FileLock2 } from "../lib/icons";
import { cn, keyed } from "../lib/utils";
import { CodeGroup, type CodeGroupProps } from "./code-group";
import { CopyCommand } from "./copy-command";

export interface InstallStep {
  label: string;
  /** Single line, already quoted for its target shell or language. Use {{name}} and {{version}} for substitution. */
  command: string;
  /** Empty for source snippets. Defaults to the shell prompt. Never copied. */
  prompt?: string;
  /** Language to highlight a source snippet as, such as `"typescript"` or `"pkl"`. Commands with a prompt are shell. */
  lang?: string;
  /** Context shown above the command and left out of Copy, such as the `dependencies {` a manifest entry belongs in. */
  before?: string;
  /** Context shown below the command and left out of Copy, such as the closing `}`. */
  after?: string;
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
  /** Called when a reader copies a command, with the manager whose recipe is shown. Hook analytics here. */
  onCopyAction?: CodeGroupProps["onCopyAction"];
  className?: string;
}

/** Present trusted documentation recipes. The host owns quoting, supported versions and execution. */
export function InstallInstructions({ name, version, directory, recipes, syncKey, onCopyAction, className }: InstallInstructionsProps) {
  if (!recipes.length) return null;
  const managers = recipes.map(recipe => recipe.manager);
  const expand = (text: string) => text.replace(/\{\{(name|version)\}\}/g, (_, field) => field === "name" ? name : version);
  const command = (step: InstallStep) => (
    <CopyCommand className={css.copyCommand}
      prompt={step.prompt} lang={step.lang} before={step.before} after={step.after} command={expand(step.command)} />
  );
  return (
    <section aria-label={`${name} ${version} · ${directory}`}
      className={cn(css.section, className)}>
      <div className={css.layout}>
        <Package aria-hidden size={20} />
        <bdi className={css.bdi}>{name}</bdi>
        <bdi className={css.bdiRoundedMdBgMuted}>{version}</bdi>
        <code dir="ltr" className={css.code}>
          <Folder aria-hidden size={14} className={css.shrink0} />{directory}
        </code>
      </div>
      <CodeGroup className={css.codeGroup} key={JSON.stringify(managers)} labels={managers} syncKey={syncKey} onCopyAction={onCopyAction}>
        {recipes.map(recipe => (
          <div key={recipe.manager} className={css.layoutGridMinW0}>
            <p className={css.textMutedForeground}>{expand(recipe.prerequisites)}</p>
            <ol className={css.list}>
              {keyed(recipe.steps, step => `${step.label}:${step.command}`).map(({ item: step, key }, i) => (
                <li key={key} className={css.item}>
                  <div role="group" aria-label={step.label}>
                    <div className={css.layoutMb2Flex}>
                      <span aria-hidden className={css.label}>{i + 1}</span>
                      {step.label}
                    </div>
                    {command(step)}
                  </div>
                </li>
              ))}
            </ol>
            {recipe.lockfile && <p className={css.description}>
              <FileLock2 aria-hidden size={15} className={css.fileLock2} />
              {expand(recipe.lockfile)}
            </p>}
            {recipe.removal && (
              <details className={css.details}>
                <summary className={css.summary}>
                  <ChevronRight aria-hidden size={15} className={css.chevronRight} />
                  {recipe.removal.label}
                </summary>
                <div role="group" aria-label={recipe.removal.label} className={css.pt3}>{command(recipe.removal)}</div>
              </details>
            )}
          </div>
        ))}
      </CodeGroup>
    </section>
  );
}
