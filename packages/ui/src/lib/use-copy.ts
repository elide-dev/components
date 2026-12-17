import { CodeCopyReportContext } from "./code-panel";
import * as React from "react";
import type { CopyButtonProps } from "../components/copy-button";

export function useCopy(own?: CopyButtonProps["onCopyAction"]) {
  // A surrounding CodeGroup hears every copy made inside it.
  const group = React.useContext(CodeCopyReportContext);
  const onCopyAction: CopyButtonProps["onCopyAction"] = (action, button) => { own?.(action, button); group?.(action, button); };
  const [copied, setCopied] = React.useState(false);
  const resetTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = React.useRef(false);
  React.useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; clearTimeout(resetTimer.current); };
  }, []);

  async function copy(button: HTMLButtonElement, value: string) {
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
  }
  return { copied, copy };
}
