import { copyButtonClasses as css } from "../lib/styles/copy-button";
import * as React from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "../lib/utils";
import { useCodeMessages } from "../i18n/context";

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
}: {
  value: string;
  className?: string;
  /** Visible label; omit or pass "" for an icon-only button. Defaults to the localized "Copy". */
  label?: string;
  /** Accessible copy action and success text overrides for composed controls. */
  copyLabel?: string;
  copiedLabel?: string;
}) {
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
      type="button"
      aria-label={copied ? copiedLabel ?? m.codeBlock.copied : label || copyLabel || m.codeBlock.copy}
      onClick={async () => {
        if (!navigator.clipboard) return;
        try {
          await navigator.clipboard.writeText(value);
          if (!mounted.current) return;
          clearTimeout(resetTimer.current);
          setCopied(true);
          resetTimer.current = setTimeout(() => setCopied(false), 1500);
        } catch {
          // Preserve the retry affordance; never announce an unsuccessful copy.
          if (mounted.current) setCopied(false);
        }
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

