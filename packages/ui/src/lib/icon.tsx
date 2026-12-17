import type { ComponentType, CSSProperties, HTMLAttributes, Ref } from "react";

/** An icon is one span. Its glyph comes from the bundled icon font (icons.css), so it renders no SVG tree. */
export interface IconProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Width and height, in pixels for a number. Without it, size classes such as `size-4` or the 24px default apply. */
  size?: number | string;
  /**
   * Lucide's stroke width on its 24-unit grid. The font is drawn at 2; a heavier stroke thickens the glyph's edge, for
   * legibility at small sizes. A lighter one cannot be drawn and is ignored.
   */
  strokeWidth?: number;
  ref?: Ref<HTMLSpanElement>;
}

/** What an `icon` prop takes: one of these icons, or any component with the same few props, such as a Lucide icon. */
export type IconComponent = ComponentType<Pick<IconProps, "className" | "style" | "size" | "strokeWidth" | "role" | "aria-hidden" | "aria-label">>;

/**
 * An icon component for one glyph. `tone` is a second glyph drawn beneath it in `--eld-icon-tone`, for two-tone icons.
 * Icons are decorative unless given a role or label, as Lucide's are: label the control that holds one, or give the
 * icon `role="img"` and `aria-label`.
 */
export function icon(glyph: string, name: string, tone?: string) {
  function Icon({ size, strokeWidth, style, ...props }: IconProps) {
    const heavier = strokeWidth !== undefined && strokeWidth > 2;
    // Decorative unless labelled, as Lucide's icons are.
    const labelled = props["aria-label"] !== undefined || props["aria-labelledby"] !== undefined || props.role !== undefined;
    return <span aria-hidden={labelled ? undefined : true} {...props} data-glyph={glyph} data-glyph-tone={tone}
      style={size === undefined && !heavier ? style : {
        ...(size !== undefined && { inlineSize: size, blockSize: size }),
        ...(heavier && { "--eld-icon-stroke": strokeWidth - 2 }),
        ...style,
      } as CSSProperties} />;
  }
  Icon.displayName = name;
  return Icon;
}
