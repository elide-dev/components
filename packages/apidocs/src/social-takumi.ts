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
  /** The fonts the card is set in, each its family name and its file's bytes. */
  fonts: { family: string; data: Uint8Array }[];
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
    const fresh = card.fonts.filter(font => !families.has(font.family));
    for (const font of fresh) families.add(font.family);
    await Promise.all(fresh.map(font => active.registerFont({ name: font.family, data: font.data })));
    out.push(await active.render(card.card, { width: card.width, height: card.height }));
  });
  return out;
}
