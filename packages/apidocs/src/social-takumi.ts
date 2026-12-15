/**
 * Rasterizes the link-preview cards render() describes (src/social.tsx) with Takumi, a renderer without a browser:
 * its WebAssembly build, so the same files run on every platform. The caller passes the module's bytes, as each finds
 * them differently: the runner beside its bundle (dist/social/takumi.wasm), the CLI from the package.
 */
import { pool } from "./pool";
import { initSync, Renderer } from "@takumi-rs/wasm";

export interface Card {
  /** The card's markup, inline styles only. */
  card: string;
  /** The font file the card is set in, as bytes, and its family name. */
  font: Uint8Array;
  family: string;
  width: number;
  height: number;
}

let renderer: Renderer | undefined;
const families = new Set<string>();

/** Each card as PNG bytes, in order. */
export async function rasterize(wasm: Uint8Array, cards: Card[]): Promise<Uint8Array[]> {
  if (!renderer) {
    initSync({ module: wasm });
    renderer = new Renderer();
  }
  const out: Uint8Array[] = [];
  const active = renderer;
  await pool(cards, 1, async card => {
    if (!families.has(card.family)) {
      await active.registerFont({ name: card.family, data: card.font });
      families.add(card.family);
    }
    out.push(await active.render(card.card, { width: card.width, height: card.height }));
  });
  return out;
}
