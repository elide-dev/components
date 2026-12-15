import { copyButtonClasses as css } from "../lib/styles/copy-button";
import * as React from "react";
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
  copyLabel?: string;
  copiedLabel?: string;
  /** Reports the initiating control and outcome without passing clipboard contents or raw errors. */
  onCopyAction?: (action: CopyAction, button: HTMLButtonElement) => void;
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
  const [copied, setCopied] = React.useState(false);
  const resetTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = React.useRef(false);
  React.useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; clearTimeout(resetTimer.current); };
  }, []);
  return (
    <button
      {...attributes}
      type="button"
      aria-label={copied ? copiedLabel ?? m.codeBlock.copied : label || copyLabel || m.codeBlock.copy}
      onClick={async event => {
        const button = event.currentTarget;
        onCopyAction?.("attempt", button);
        try {
          await navigator.clipboard.writeText(value);
        } catch (error) {
          if (mounted.current) setCopied(false);
          const denied = error instanceof DOMException && error.name === "NotAllowedError";
          onCopyAction?.(denied ? "denied" : "unavailable", button);
          return;
        }
        if (mounted.current) {
          clearTimeout(resetTimer.current);
          setCopied(true);
          resetTimer.current = setTimeout(() => setCopied(false), 1500);
        }
        onCopyAction?.("success", button);
      }}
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

