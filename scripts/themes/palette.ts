import assert from "node:assert/strict";
import { controlRoom } from "../../packages/tokens/src/tokens";

export const modes = ["light", "dark"] as const;
export type Mode = typeof modes[number];

/** Convert Elide’s source colors once per host to six-digit sRGB. */
export function palette(mode: Mode) {
  const entries = Object.entries(controlRoom[mode]).map(([role, token]) => {
    const value = Bun.color(token, "hex");
    assert(value && /^#[\da-f]{6}$/i.test(value), `Invalid ${mode} color for ${role}`);
    return [role, value];
  });
  return Object.fromEntries(entries) as Record<keyof typeof controlRoom.light, string>;
}
