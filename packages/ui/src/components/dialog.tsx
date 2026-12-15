import { dialogClasses as css } from "../lib/styles/dialog";
import { IslandContext } from "./island-context";
import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";
import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { mergeClassName } from "../lib/utils"
import { Button } from "./button"
import { XIcon } from "lucide-react"

function Dialog(props: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal(props: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal container={React.useContext(IslandContext)?.portal} data-slot="dialog-portal" {...props} />
}

function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      data-eld-motion="backdrop"
      className={mergeClassName(css.overlay, className)}
      {...props}
    />
  )
}

type DialogContentProps = DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean | undefined
}

function DialogContent(props: DialogContentProps) {
  return (
    <DialogPortal>
      <MountedDialogContent {...props} />
    </DialogPortal>
  )
}

function MountedDialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogContentProps) {
  const m = useMessages();
  const { locale: language, direction } = useLocale();
  return (
    <>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        lang={language} dir={direction}
        data-eld-motion="popup"
        className={mergeClassName(css.content, className)}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className={css.button}
                size="icon-sm"
              />
            }
          >
            <XIcon />
            <span className={css.srOnly}>{m.common.close}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={mergeClassName(css.header, className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean | undefined
}) {
  const m = useMessages();
  return (
    <div
      data-slot="dialog-footer"
      className={mergeClassName(css.footer, className)}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          {m.common.close}
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={mergeClassName(css.title, className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={mergeClassName(css.description, className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
