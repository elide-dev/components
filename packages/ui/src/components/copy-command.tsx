import { copyCommandClasses as css } from "../lib/styles/copy-command";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { cn } from "../lib/utils";
import { CopyButton, type CopyButtonProps } from "./copy-button";

/**
 * CopyCommand — the single-line install command (`$ curl elide.sh | bash`):
 * a prompt glyph, the command in monospace, and a copy affordance. Shares the
 * dark code surface with `CodeBlock` and reuses its `CopyButton`.
 */
export interface CopyCommandProps extends React.HTMLAttributes<HTMLDivElement> {
  command: string;
  /** Prompt glyph shown before the command. */
  prompt?: string | undefined;
  /** Visible label next to the copy icon; icon-only (matching the mockup) when omitted. */
  label?: string;
  onCopyAction?: CopyButtonProps["onCopyAction"];
}

export function CopyCommand({ command, prompt = "$", label = "", onCopyAction, className, ...props }: CopyCommandProps) {
  const m = useMessages();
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
        <code
          dir="ltr"
          className={css.code}
          style={{ color: "var(--eld-syntax-default)" }}
        >
          {command}
        </code>
      </div>
      <CopyButton onCopyAction={onCopyAction} value={command} label={label} copyLabel={m.copyCommand.copy} copiedLabel={m.copyCommand.copied} className={css.copyButton} />
    </div>
  );
}
