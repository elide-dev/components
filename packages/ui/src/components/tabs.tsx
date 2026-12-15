"use client"

import { tabsClasses as css } from "../lib/styles/tabs";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { type VariantProps } from "class-variance-authority"

import { memo } from "react"
import { mergeClassName } from "../lib/utils"
import { tabsListVariants } from "./tabs-variants"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      orientation={orientation}
      className={mergeClassName(
        css.root,
        className
      )}
      {...props}
    />
  )
}

const listStyles = {
  default: tabsListVariants({ variant: "default" }),
  line: tabsListVariants({ variant: "line" }),
}

function TabsList({
  className,
  variant = "default",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={mergeClassName(variant === null ? css.base : listStyles[variant], className)}
      {...props}
    />
  )
}

const TabsTrigger = memo(function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={mergeClassName(css.trigger, className)}
      {...props}
    />
  )
})

const TabsContent = memo(function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={mergeClassName(css.content, className)}
      {...props}
    />
  )
})

export { Tabs, TabsList, TabsTrigger, TabsContent }
