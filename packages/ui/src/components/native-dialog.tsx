import type * as React from "react";
import { useEffect, useId, useRef } from "react";
import { useMessages } from "../i18n/context";
import { X } from "../lib/icons";
import { nativeDialogClasses as css } from "../lib/styles/native-dialog";
import { cn } from "../lib/utils";
import { Button } from "./button";

export interface NativeDialogProps {
  open: boolean;
  /** Called when the reader closes it: the close button, Escape or a click on the backdrop. */
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Actions along the bottom edge. */
  footer?: React.ReactNode;
  className?: string;
}

/**
 * A modal on the browser's own `<dialog>`: `showModal` makes the rest of the page inert and traps focus, Escape
 * closes it, `::backdrop` dims what is behind, and focus returns to what opened it. It needs no portal, so it works
 * on a static page and from `file:`. On a narrow screen it is a sheet along the bottom edge.
 */
export function NativeDialog({ open, onClose, title, description, children, footer, className }: NativeDialogProps) {
  const { common } = useMessages();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [open]);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // The browser closes the dialog on Escape before the host hears of it; the host's state follows.
    const closed = () => onClose();
    // A click on the dialog itself, not its frame, lands on the backdrop.
    const backdrop = (event: MouseEvent) => { if (event.target === dialog) onClose(); };
    dialog.addEventListener("close", closed);
    dialog.addEventListener("click", backdrop);
    return () => {
      dialog.removeEventListener("close", closed);
      dialog.removeEventListener("click", backdrop);
    };
  }, [onClose]);
  return (
    <dialog ref={ref} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      className={cn(css.dialog, className)}>
      <div className={css.frame}>
        <header className={css.head}>
          <div className={css.heading}>
            <h2 id={titleId} className={css.title}>{title}</h2>
            {description && <p id={descriptionId} className={css.description}>{description}</p>}
          </div>
          <Button type="button" variant="ghost" size="icon-sm" className={css.close} aria-label={common.close}
            title={common.close} onClick={onClose}>
            <X aria-hidden />
          </Button>
        </header>
        <div className={css.body}>{children}</div>
        {footer && <footer className={css.foot}>{footer}</footer>}
      </div>
    </dialog>
  );
}
