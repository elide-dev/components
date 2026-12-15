import { popoverClasses as css } from "../lib/styles/popover";
import { IslandContext } from "./island-context";
import { useLocale } from "../i18n/locale-context";
import * as React from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"

import { mergeClassName } from "../lib/utils"

function Popover(props: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

type PopoverContentProps = PopoverPrimitive.Popup.Props &
  Pick<PopoverPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">

function PopoverContent(props: PopoverContentProps) {
  return (
    <PopoverPrimitive.Portal container={React.useContext(IslandContext)?.portal}>
      <MountedPopoverContent {...props} />
    </PopoverPrimitive.Portal>
  )
}

function MountedPopoverContent({
  className,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  ...props
}: PopoverContentProps) {
  const { locale: language, direction } = useLocale();
  return (
    <PopoverPrimitive.Positioner
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      className={css.positioner}
    >
      <PopoverPrimitive.Popup
        data-slot="popover-content"
        lang={language} dir={direction}
        data-eld-motion="popup"
        className={mergeClassName(
          css.content,
          className
        )}
        {...props}
      />
    </PopoverPrimitive.Positioner>
  )
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={mergeClassName(css.header, className)}
      {...props}
    />
  )
}

function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={mergeClassName(css.fontMedium, className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: PopoverPrimitive.Description.Props) {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={mergeClassName(css.textMutedForeground, className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
