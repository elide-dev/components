/** A rectangle in viewport coordinates, as `getBoundingClientRect` gives it. */
export interface PlacementBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type PlacementSide = "top" | "bottom" | "left" | "right";

export interface PlacementInput {
  anchor: PlacementBox;
  card: { width: number; height: number };
  viewport: { width: number; height: number };
  /** The graphic the anchor is part of. The card leaves it through its nearer edge. */
  within?: PlacementBox | undefined;
  /** `block` sets the card above or below the anchor, as for a grid's row; `inline` beside it, as for a map's tile. */
  prefer?: "block" | "inline" | undefined;
  /** Space between the anchor and the card. */
  gap?: number | undefined;
  /** Space kept between the card and the viewport's edge. */
  margin?: number | undefined;
}

export interface Placement {
  left: number;
  top: number;
  side: PlacementSide;
  /** False when no side had room, so the card may lie over its anchor. */
  clear: boolean;
  /**
   * On a narrow viewport with no side free, the card spans the viewport at the edge farther from the anchor, as a
   * sheet: `top` and `left` then hold that edge's position for the card's measured height.
   */
  sheet?: "top" | "bottom";
}

/** Viewports this narrow show a card that fits no side as a sheet. */
export const SHEET_BELOW = 480;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(low, value), Math.max(low, high));

/**
 * Where a hover card goes: on the preferred axis, at the side that leaves the anchor's graphic soonest, on the other
 * side when that one has no room, and on the other axis when neither has. It never lies over its anchor while any
 * side has room, and it stays inside the viewport.
 */
export function placeHoverCard({ anchor, card, viewport, within, prefer = "block", gap = 6, margin = 8 }: PlacementInput): Placement {
  const midX = (anchor.left + anchor.right) / 2, midY = (anchor.top + anchor.bottom) / 2;
  const room: Record<PlacementSide, number> = {
    top: anchor.top - gap - margin,
    bottom: viewport.height - margin - anchor.bottom - gap,
    left: anchor.left - gap - margin,
    right: viewport.width - margin - anchor.right - gap,
  };
  // Toward the nearer edge of the graphic; without one, above the anchor, and at the wider side of it.
  const block: PlacementSide[] = within && midY > (within.top + within.bottom) / 2 ? ["bottom", "top"] : ["top", "bottom"];
  const nearLeft = within ? midX <= (within.left + within.right) / 2 : room.left > room.right;
  const inline: PlacementSide[] = nearLeft ? ["left", "right"] : ["right", "left"];
  const order = prefer === "inline" ? [...inline, ...block] : [...block, ...inline];
  const need = (side: PlacementSide) => side === "top" || side === "bottom" ? card.height : card.width;
  const at = (side: PlacementSide) => {
    const left = side === "left" ? anchor.left - gap - card.width : side === "right" ? anchor.right + gap : midX - card.width / 2;
    const top = side === "top" ? anchor.top - gap - card.height : side === "bottom" ? anchor.bottom + gap
      : anchor.top;
    return {
      left: clamp(left, margin, viewport.width - margin - card.width),
      top: clamp(top, margin, viewport.height - margin - card.height),
    };
  };
  // A side has room when the card fits between the anchor and the viewport's edge, and fits the viewport across.
  const fits = (side: PlacementSide) => room[side] >= need(side)
    && (side === "top" || side === "bottom" ? card.width <= viewport.width - 2 * margin : card.height <= viewport.height - 2 * margin);
  const side = order.find(fits);
  if (side) return { ...at(side), side, clear: true };
  const widest = order.reduce((best, next) => room[next] - need(next) > room[best] - need(best) ? next : best);
  if (viewport.width < SHEET_BELOW) {
    const sheet = anchor.top + anchor.bottom > viewport.height ? "top" : "bottom";
    return { left: margin, top: sheet === "top" ? margin : viewport.height - margin - card.height, side: sheet === "top" ? "top" : "bottom", clear: false, sheet };
  }
  return { ...at(widest), side: widest, clear: false };
}
