import { switchClasses as css } from "../lib/styles/switch";
import { Switch as SwitchPrimitive } from "@base-ui/react/switch"

import { mergeClassName } from "../lib/utils"

function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={mergeClassName(
        css.root,
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={css.thumb}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
