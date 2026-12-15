import { copyButtonClasses as css } from "../lib/styles/copy-button";
import { useCopy } from "../lib/use-copy";
import { Check, Copy } from "lucide-react";
import { cn } from "../lib/utils";
import { useCodeMessages } from "../i18n/context";

export type CopyAction = "attempt" | "success" | "denied" | "unavailable";

export interface CopyButtonProps {
  value: string;
  className?: string;
  /** Visible label; omit or pass "" for an icon-only button. Defaults to the localized "Copy". */
  label?: string;
  /** Accessible copy action and success text overrides for composed controls. */
  copyLabel?: string | undefined;
  copiedLabel?: string;
  /** Reports the initiating control and outcome without passing clipboard contents or raw errors. */
  onCopyAction?: ((action: CopyAction, button: HTMLButtonElement) => void) | undefined;
  [attribute: `data-${string}`]: string | boolean | undefined;
}

/**
 * CopyButton — copies `value` to the clipboard, flips to a check for 1.5s.
 * Used by CodeBlock and CopyCommand.
 */
export function CopyButton({
  value,
  className,
  label,
  copyLabel,
  copiedLabel,
  onCopyAction,
  ...attributes
}: CopyButtonProps) {
  const m = useCodeMessages();
  const { copied, copy } = useCopy(onCopyAction);
  return (
    <button
      {...attributes}
      type="button"
      aria-label={copied ? copiedLabel ?? m.codeBlock.copied : label || copyLabel || m.codeBlock.copy}
      onClick={event => copy(event.currentTarget, value)}
      className={cn(
        css.base,
        css.padding,
        css.tone,
        className,
      )}
    >
      {copied ? <Check className={css.icon} /> : <Copy className={css.icon} />}
      {label ? <span>{copied ? copiedLabel ?? m.codeBlock.copied : label}</span> : null}
    </button>
  );
}

