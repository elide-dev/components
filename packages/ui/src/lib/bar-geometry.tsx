import { cn } from "./utils";

interface BarMarkProps {
  /** Coordinates in percent of the track. Ordering determines which end is rounded. */
  start?: number;
  end: number;
  color: string;
  vertical?: boolean;
  stacked?: boolean;
  as?: "span" | "div";
}

/** The same interval renders a standalone bar, one part of a stack or a comparison. */
export function BarMark({ start = 0, end, color, vertical, stacked, as: Tag = "span" }: BarMarkProps) {
  const offset = `${Math.min(start, end)}%`;
  const size = `${Math.abs(end - start)}%`;
  return (
    <Tag data-bar="" className={cn("absolute forced-color-adjust-none",
      !stacked && (vertical ? end < start ? "rounded-t-xs" : "rounded-b-xs"
        : end < start ? "rounded-s-xs" : "rounded-e-xs"))}
      style={{
        backgroundColor: color,
        ...(vertical ? { top: offset, height: size, width: "100%" }
          : { insetInlineStart: offset, width: size, height: "100%" }),
      }}>
      {stacked && <span className={cn("absolute start-0 top-0 bg-card",
        vertical ? "h-px max-h-1/3 w-full" : "h-full w-px max-w-1/3")} />}
    </Tag>
  );
}
