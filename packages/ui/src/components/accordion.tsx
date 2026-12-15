import { accordionClasses as css } from "../lib/styles/accordion";
import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion"

import { memo } from "react"
import { mergeClassName } from "../lib/utils"
import { ChevronDownIcon } from "lucide-react"

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={mergeClassName(css.root, className)}
      {...props}
    />
  )
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={mergeClassName(css.item, className)}
      {...props}
    />
  )
}

const chevron = <ChevronDownIcon data-slot="accordion-trigger-icon" className={css.triggerIcon} />

const AccordionTrigger = memo(function AccordionTrigger({
  className,
  children,
  ...props
}: AccordionPrimitive.Trigger.Props) {
  return (
    <AccordionPrimitive.Header className={css.flex}>
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={mergeClassName(
          css.trigger,
          className
        )}
        {...props}
      >
        {children}
        {chevron}
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
})

const AccordionContent = memo(function AccordionContent({
  className,
  children,
  ...props
}: AccordionPrimitive.Panel.Props) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className={css.content}
      {...props}
    >
      <div
        className={mergeClassName(
          css.accordionContentLayout,
          className
        )}
      >
        {children}
      </div>
    </AccordionPrimitive.Panel>
  )
})

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
