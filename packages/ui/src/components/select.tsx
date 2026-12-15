import { selectClasses as css } from "../lib/styles/select";
import { IslandContext } from "./island-context";
import { useLocale } from "../i18n/locale-context";
import * as React from "react"
import { Select as SelectPrimitive } from "@base-ui/react/select"

import { mergeClassName } from "../lib/utils"
import { ChevronDownIcon, CheckIcon } from "lucide-react"

const Select = SelectPrimitive.Root

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={mergeClassName(css.group, className)}
      {...props}
    />
  )
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={mergeClassName(css.value, className)}
      {...props}
    />
  )
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: SelectPrimitive.Trigger.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={mergeClassName(
        css.trigger,
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon
        render={
          <ChevronDownIcon className={css.chevronDownIcon} />
        }
      />
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  alignItemWithTrigger = true,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger"
  >) {
  const { locale: language, direction } = useLocale();
  return (
    <SelectPrimitive.Portal container={React.useContext(IslandContext)?.portal}>
      <SelectPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        alignItemWithTrigger={alignItemWithTrigger}
        className={css.positioner}
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          lang={language} dir={direction}
          data-eld-motion="popup"
          data-align-trigger={alignItemWithTrigger}
          className={mergeClassName(css.content, className )}
          {...props}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({
  className,
  ...props
}: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={mergeClassName(css.label, className)}
      {...props}
    />
  )
}

// A single element can read each option's selection through Base UI context.
const indicator = (
  <SelectPrimitive.ItemIndicator className={css.itemIndicator}>
    <CheckIcon />
  </SelectPrimitive.ItemIndicator>
)

function SelectItem({ children, ...props }: SelectPrimitive.Item.Props) {
  // JSX like "Project {id}" creates a fresh array every render. Normalize
  // only text parts so the memoized option sees a stable label.
  const label = Array.isArray(children) && children.every(part =>
    typeof part === "string" || typeof part === "number"
  ) ? children.join("") : children
  return <SelectOption {...props}>{label}</SelectOption>
}

const SelectOption = React.memo(function SelectOption({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={mergeClassName(
        css.item,
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText className={css.itemText}>
        {children}
      </SelectPrimitive.ItemText>
      {indicator}
    </SelectPrimitive.Item>
  )
})

function SelectSeparator({
  className,
  ...props
}: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={mergeClassName(css.separator, className)}
      {...props}
    />
  )
}

const scrollArrow = css.scrollArrow

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
  return (
    <SelectPrimitive.ScrollUpArrow
      data-slot="select-scroll-up-button"
      className={mergeClassName(css.top0 + " " + scrollArrow, className)}
      {...props}
    >
      <ChevronDownIcon className={css.rotate180} />
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
  return (
    <SelectPrimitive.ScrollDownArrow
      data-slot="select-scroll-down-button"
      className={mergeClassName(css.bottom0 + " " + scrollArrow, className)}
      {...props}
    >
      <ChevronDownIcon />
    </SelectPrimitive.ScrollDownArrow>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
