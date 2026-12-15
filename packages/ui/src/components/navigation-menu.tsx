import { navigationMenuClasses as css } from "../lib/styles/navigation-menu";
import * as React from "react";
import { IslandContext } from "./island-context";
import { useLocale } from "../i18n/locale-context";
import { NavigationMenu as NavigationMenuPrimitive } from "@base-ui/react/navigation-menu"

import { mergeClassName } from "../lib/utils"
import { navigationMenuTriggerStyle } from "./navigation-menu-variants"
import { ChevronDownIcon } from "lucide-react"

function NavigationMenu({
  align = "start",
  className,
  children,
  ...props
}: NavigationMenuPrimitive.Root.Props &
  Pick<NavigationMenuPrimitive.Positioner.Props, "align">) {
  return (
    <NavigationMenuPrimitive.Root
      data-slot="navigation-menu"
      data-eld-landmark="navigation-menu"
      className={mergeClassName(
        css.root,
        className
      )}
      {...props}
    >
      {children}
      {align === "start" ? defaultPositioner : <NavigationMenuPositioner align={align} />}
    </NavigationMenuPrimitive.Root>
  )
}

function NavigationMenuList({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuPrimitive.List>) {
  return (
    <NavigationMenuPrimitive.List
      data-slot="navigation-menu-list"
      className={mergeClassName(
        css.list,
        className
      )}
      {...props}
    />
  )
}

function NavigationMenuItem({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuPrimitive.Item>) {
  return (
    <NavigationMenuPrimitive.Item
      data-slot="navigation-menu-item"
      className={mergeClassName(css.relative, className)}
      {...props}
    />
  )
}

const triggerClasses = navigationMenuTriggerStyle() + " group"

const chevron = <ChevronDownIcon className={css.chevronDownIcon} aria-hidden="true" />

function NavigationMenuTrigger({
  className,
  children,
  ...props
}: NavigationMenuPrimitive.Trigger.Props) {
  return (
    <NavigationMenuPrimitive.Trigger
      data-slot="navigation-menu-trigger"
      className={mergeClassName(triggerClasses, className)}
      {...props}
    >
      {children}{" "}
      {chevron}
    </NavigationMenuPrimitive.Trigger>
  )
}

function NavigationMenuContent({
  className,
  ...props
}: NavigationMenuPrimitive.Content.Props) {
  return (
    <NavigationMenuPrimitive.Content
      data-slot="navigation-menu-content"
      className={mergeClassName(
        css.content,
        className
      )}
      {...props}
    />
  )
}

type NavigationMenuPositionerProps = NavigationMenuPrimitive.Positioner.Props

function NavigationMenuPositioner(props: NavigationMenuPositionerProps) {
  return (
    <NavigationMenuPrimitive.Portal container={React.useContext(IslandContext)?.portal}>
      <MountedNavigationMenuPositioner {...props} />
    </NavigationMenuPrimitive.Portal>
  )
}

function MountedNavigationMenuPositioner({
  className,
  side = "bottom",
  sideOffset = 8,
  align = "start",
  alignOffset = 0,
  ...props
}: NavigationMenuPositionerProps) {
  const { locale: language, direction } = useLocale();
  return (
    <NavigationMenuPrimitive.Positioner lang={language} dir={direction}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={mergeClassName(
        css.positioner,
        className
      )}
      {...props}
    >
      <NavigationMenuPrimitive.Popup className={css.popup}>
        <NavigationMenuPrimitive.Viewport className={css.viewport} />
      </NavigationMenuPrimitive.Popup>
    </NavigationMenuPrimitive.Positioner>
  )
}

const defaultPositioner = <NavigationMenuPositioner />

function NavigationMenuLink({
  className,
  ...props
}: NavigationMenuPrimitive.Link.Props) {
  return (
    <NavigationMenuPrimitive.Link
      data-slot="navigation-menu-link"
      className={mergeClassName(
        css.link,
        className
      )}
      {...props}
    />
  )
}

function NavigationMenuIndicator({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof NavigationMenuPrimitive.Icon>) {
  return (
    <NavigationMenuPrimitive.Icon
      data-slot="navigation-menu-indicator"
      className={mergeClassName(
        css.indicator,
        className
      )}
      {...props}
    >
      <div className={css.indicatorArrow} />
    </NavigationMenuPrimitive.Icon>
  )
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuPositioner,
}
