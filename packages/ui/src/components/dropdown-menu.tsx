"use client"
import { dropdownMenuClasses as css } from "../lib/styles/dropdown-menu";
import { IslandContext } from "./island-context";

import { useLocale } from "../i18n/locale-context";

import * as React from "react"
import { Menu as MenuPrimitive } from "@base-ui/react/menu"

import { mergeClassName } from "../lib/utils"
import { ChevronRightIcon, CheckIcon } from "lucide-react"

function DropdownMenu({ ...props }: MenuPrimitive.Root.Props) {
  return <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />
}

function DropdownMenuPortal({ ...props }: MenuPrimitive.Portal.Props) {
  return <MenuPrimitive.Portal container={React.useContext(IslandContext)?.portal} data-slot="dropdown-menu-portal" {...props} />
}

function DropdownMenuTrigger({ ...props }: MenuPrimitive.Trigger.Props) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  className,
  ...props
}: MenuPrimitive.Popup.Props &
  Pick<
    MenuPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset"
  >) {
  const { locale: language, direction } = useLocale();
  return (
    <MenuPrimitive.Portal container={React.useContext(IslandContext)?.portal}>
      <MenuPrimitive.Positioner
        className={css.positioner}
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          lang={language} dir={direction}
          data-eld-motion="popup"
          className={mergeClassName(css.content, className )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  )
}

function DropdownMenuGroup({ ...props }: MenuPrimitive.Group.Props) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: MenuPrimitive.GroupLabel.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={mergeClassName(
        css.label,
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  ...props
}: MenuPrimitive.Item.Props & {
  inset?: boolean
  variant?: "default" | "destructive"
}) {
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      className={mergeClassName(
        css.item,
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuSub({ ...props }: MenuPrimitive.SubmenuRoot.Props) {
  return <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: MenuPrimitive.SubmenuTrigger.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={mergeClassName(
        css.subTrigger,
        className
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className={css.chevronRightIcon} />
    </MenuPrimitive.SubmenuTrigger>
  )
}

function DropdownMenuSubContent({
  align = "start",
  alignOffset = -3,
  side = "inline-end",
  sideOffset = 0,
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      data-slot="dropdown-menu-sub-content"
      className={mergeClassName(css.subContent, className )}
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  )
}

// Checked state comes from the item itself. Only custom renderers need
// the separate Base UI indicator and its transition lifecycle.
const check = <CheckIcon />
const renderCheckbox: MenuPrimitive.CheckboxItem.Props["render"] = (props, state) => (
  <div {...props}>
    <span aria-hidden className={css.checkboxItemIndicator} data-slot="dropdown-menu-checkbox-item-indicator">
      {state.checked && check}
    </span>
    {props.children}
  </div>
)
const renderRadio: MenuPrimitive.RadioItem.Props["render"] = (props, state) => (
  <div {...props}>
    <span aria-hidden className={css.checkboxItemIndicator} data-slot="dropdown-menu-radio-item-indicator">
      {state.checked && check}
    </span>
    {props.children}
  </div>
)

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  inset,
  render,
  ...props
}: MenuPrimitive.CheckboxItem.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      render={render ?? renderCheckbox}
      data-inset={inset}
      className={mergeClassName(
        css.checkboxItem,
        className
      )}
      checked={checked}
      {...props}
    >
      {render && (
        <span className={css.checkboxItemIndicator} data-slot="dropdown-menu-checkbox-item-indicator">
          <MenuPrimitive.CheckboxItemIndicator>{check}</MenuPrimitive.CheckboxItemIndicator>
        </span>
      )}
      {children}
    </MenuPrimitive.CheckboxItem>
  )
}

function DropdownMenuRadioGroup({ ...props }: MenuPrimitive.RadioGroup.Props) {
  return (
    <MenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      {...props}
    />
  )
}

function DropdownMenuRadioItem({
  className,
  children,
  inset,
  render,
  ...props
}: MenuPrimitive.RadioItem.Props & {
  inset?: boolean
}) {
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      render={render ?? renderRadio}
      data-inset={inset}
      className={mergeClassName(
        css.checkboxItem,
        className
      )}
      {...props}
    >
      {render && (
        <span className={css.checkboxItemIndicator} data-slot="dropdown-menu-radio-item-indicator">
          <MenuPrimitive.RadioItemIndicator>{check}</MenuPrimitive.RadioItemIndicator>
        </span>
      )}
      {children}
    </MenuPrimitive.RadioItem>
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={mergeClassName(css.separator, className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={mergeClassName(
        css.shortcut,
        className
      )}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
}
