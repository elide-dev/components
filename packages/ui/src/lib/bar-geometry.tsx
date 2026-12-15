import { barGeometryClasses as css } from "./styles/bar-geometry";
import { cn } from "./utils";

interface BarMarkProps {
  /** Coordinates in percent of the track. Ordering determines which end is rounded. */
  start?: number;
  end: number;
  color: string;
  vertical?: boolean | undefined;
  stacked?: boolean;
  as?: "span" | "div";
}

/** The same interval renders a standalone bar, one part of a stack or a comparison. */
export function BarMark({ start = 0, end, color, vertical, stacked, as: Tag = "span" }: BarMarkProps) {
  const offset = `${Math.min(start, end)}%`;
  const size = `${Math.abs(end - start)}%`;
  return (
    <Tag data-bar="" className={cn(css.tag,
      !stacked && (vertical ? end < start ? css.roundedTXs : css.roundedBXs
        : end < start ? css.roundedSXs : css.roundedEXs))}
      style={{
        backgroundColor: color,
        ...(vertical ? { top: offset, height: size, width: "100%" }
          : { insetInlineStart: offset, width: size, height: "100%" }),
      }}>
      {stacked && <span className={cn(css.barMarkLabel,
        vertical ? css.barMarkLabelHPxMaxH13 : css.barMarkLabelHFullWPx)} />}
    </Tag>
  );
}
