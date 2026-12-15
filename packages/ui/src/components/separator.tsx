import { separatorClasses as css } from "../lib/styles/separator";
import { Separator as SeparatorPrimitive } from "@base-ui/react/separator"
import { mergeProps } from "@base-ui/react/merge-props"

import { mergeClassName } from "../lib/utils"

function Separator({
  className,
  orientation = "horizontal",
  render,
  style,
  ...props
}: SeparatorPrimitive.Props) {
  const classes = mergeClassName(
    css.classes,
    className
  )

  if (render) {
    return (
      <SeparatorPrimitive
        data-slot="separator"
        orientation={orientation}
        className={classes}
        render={render}
        style={style}
        {...props}
      />
    )
  }

  // A plain divider only needs the orientation attributes and DOM props.
  // Keep Base UI's event contract for consumers with custom handlers.
  return (
    <div
      data-orientation={orientation}
      role="separator"
      aria-orientation={orientation}
      data-slot="separator"
      {...mergeProps<"div">(undefined, props)}
      className={classes}
      style={typeof style === "function" ? style({ orientation }) : style}
    />
  )
}

export { Separator }
