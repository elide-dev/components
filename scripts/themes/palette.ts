import assert from "node:assert/strict";
import { colorVision, controlRoom, controlRoomStatus } from "../../packages/tokens/src/tokens";

export const modes = ["light", "dark"] as const;
export const variants = ["standard", ...colorVision] as const;
type Mode = typeof modes[number];
type Variant = typeof variants[number];

/** Only status inks change. All hosts share the same rounded sRGB values. */
export function palette(mode: Mode, variant: Variant = "standard") {
  const base = controlRoom[mode];
  const tokens = variant === "standard" ? base : { ...base, ...controlRoomStatus[variant][mode] };
  const entries = Object.entries(tokens).map(([role, token]) => {
    const value = Bun.color(token, "hex");
    assert(value && /^#[\da-f]{6}$/i.test(value), `Invalid ${mode} color for ${role}`);
    return [role, value];
  });
  return Object.fromEntries(entries) as Record<keyof typeof controlRoom.light, string>;
}

export const profiles = variants.flatMap(variant => modes.map(mode => {
  const id = variant === "standard" ? `elide-${mode}` : `elide-${mode}-${variant}`;
  const label = id.split("-").map(word => word[0]!.toUpperCase() + word.slice(1)).join(" ");
  return { mode, variant, id, label, colors: palette(mode, variant) };
}));
export type Profile = typeof profiles[number];
