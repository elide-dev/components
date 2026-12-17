import { copyCommandClasses as css } from "../lib/styles/copy-command";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { cn, keyed } from "../lib/utils";
import { CopyButton, type CopyButtonProps } from "./copy-button";
import { useRegisteredHighlight } from "./use-registered-highlight";

/**
 * CopyCommand — the single-line install command (`$ curl elide.sh | bash`):
 * a prompt glyph, the command in monospace, and a copy affordance. Shares the
 * dark code surface with `CodeBlock` and reuses its `CopyButton`.
 */
export interface CopyCommandProps extends React.HTMLAttributes<HTMLDivElement> {
  command: string;
  /** Prompt glyph shown before the command. */
  prompt?: string | undefined;
  /** Visible label next to the copy icon. Defaults to the localized "Copy": copying is what this control is for. Pass "" for the icon alone. */
  label?: string;
  onCopyAction?: CopyButtonProps["onCopyAction"];
  /**
   * Language to highlight the text as. Defaults to shell when there is a prompt and to plain text when there is not;
   * set it for a source line, such as `"typescript"` for an import. Languages other than shell are highlighted once
   * the page has loaded Shiki, such as for a code block; CopyCommand never loads it itself.
   */
  lang?: string | undefined;
  /** A line shown above the command for context, such as `dependencies {`. Highlighted with it and left out of Copy; selecting the block by hand takes it too. */
  before?: string | undefined;
  /** A line shown below the command for context, such as `}`. Highlighted with it and left out of Copy; selecting the block by hand takes it too. */
  after?: string | undefined;
}

export function CopyCommand({ command, prompt = "$", label, onCopyAction, lang, before, after, className, ...props }: CopyCommandProps) {
  const m = useMessages();
  // Context lines are highlighted together with the command, so a block opener colors the line inside it correctly.
  const framed = before !== undefined || after !== undefined;
  const rows = framed ? [before, `${before !== undefined ? "  " : ""}${command}`, after].filter((row): row is string => row !== undefined) : [command];
  const target = before !== undefined ? 1 : 0;
  const lines = useRegisteredHighlight(rows.join("\n"), lang ?? (prompt ? "sh" : undefined));
  const tokens = (i: number) => lines[i]?.tokens.length
    ? lines[i]!.tokens.map((token, j) => <span key={j} className={token.style?.className}>{token.text}</span>)
    : rows[i];
  return (
    <div
      className={cn(css.layout, className)}
      style={{ background: "var(--code-background)", borderColor: "var(--code-border)" }}
      {...props}
    >
      <div dir="ltr" className={css.layoutFlexMinW0}>
        <span
          aria-hidden
          className={css.label}
          style={{ color: "var(--eld-syntax-comment)" }}
        >
          {prompt}
        </span>
        {/* eld-lines scopes the shared token colors; the line is one row, so no row layout applies. */}
        <code
          dir="ltr"
          data-wrap=""
          className={css.code}
          style={{ color: "var(--code-syntax-default)" }}
        >
          {framed
            ? keyed(rows, row => row).map(({ key }, i) => <span key={key} className={i === target ? css.line : css.context}>{tokens(i)}</span>)
            : tokens(0)}
        </code>
      </div>
      <CopyButton onCopyAction={onCopyAction} value={command} label={label ?? m.copyCommand.copy} copyLabel={m.copyCommand.copy} copiedLabel={m.copyCommand.copied} className={css.copyButton} />
    </div>
  );
}
