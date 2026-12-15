import { tooltipClasses as css } from "../lib/styles/tooltip";
import * as React from "react";
import { IslandContext } from "./island-context";
import { useLocale } from "../i18n/locale-context";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"

import { mergeClassName } from "../lib/utils"

function TooltipProvider({
  delay = 0,
  ...props
}: TooltipPrimitive.Provider.Props) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delay={delay}
      {...props}
    />
  )
}

function Tooltip(props: TooltipPrimitive.Root.Props) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger(props: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

type TooltipContentProps = TooltipPrimitive.Popup.Props &
  Pick<TooltipPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">

function TooltipContent(props: TooltipContentProps) {
  return (
    <TooltipPrimitive.Portal container={React.useContext(IslandContext)?.portal}>
      <MountedTooltipContent {...props} />
    </TooltipPrimitive.Portal>
  )
}

function MountedTooltipContent({
  className,
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ...props
}: TooltipContentProps) {
  const { locale: language, direction } = useLocale();
  return (
    <TooltipPrimitive.Positioner
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      className={css.positioner}
    >
      <TooltipPrimitive.Popup
        data-slot="tooltip-content"
        lang={language} dir={direction}
        data-eld-motion="popup"
        className={mergeClassName(
          css.content,
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className={css.arrow} />
      </TooltipPrimitive.Popup>
    </TooltipPrimitive.Positioner>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
