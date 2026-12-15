"use client"
import { sheetClasses as css } from "../lib/styles/sheet";
import { IslandContext } from "./island-context";

import { useLocale } from "../i18n/locale-context";
import { useMessages } from "../i18n/context";

import * as React from "react"
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog"

import { mergeClassName } from "../lib/utils"
import { Button } from "./button"
import { XIcon } from "lucide-react"

function Sheet(props: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger(props: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose(props: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal(props: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal container={React.useContext(IslandContext)?.portal} data-slot="sheet-portal" {...props} />
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={mergeClassName(css.overlay, className)}
      {...props}
    />
  )
}

type SheetContentProps = SheetPrimitive.Popup.Props & {
  side?: "top" | "right" | "bottom" | "left" | "start" | "end" | undefined
  showCloseButton?: boolean | undefined
}

function SheetContent(props: SheetContentProps) {
  return (
    <SheetPortal>
      <MountedSheetContent {...props} />
    </SheetPortal>
  )
}

function MountedSheetContent({
  className,
  children,
  side = "end",
  showCloseButton = true,
  ...props
}: SheetContentProps) {
  const m = useMessages();
  const { locale: language, direction } = useLocale();
  const physicalSide = side === "start" ? (direction === "rtl" ? "right" : "left")
    : side === "end" ? (direction === "rtl" ? "left" : "right") : side;
  return (
    <>
      <SheetOverlay />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        lang={language} dir={direction}
        data-side={physicalSide}
        className={mergeClassName(css.content, className)}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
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
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Popup>
    </>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={mergeClassName(css.header, className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={mergeClassName(css.footer, className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={mergeClassName(css.title, className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={mergeClassName(css.description, className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
