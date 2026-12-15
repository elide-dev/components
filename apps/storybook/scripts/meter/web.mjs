import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { frames, part } from "./frames.mjs";

export async function web(browser, binary) {
  const page = await browser.newPage({ viewport: { width: 360, height: 440 }, deviceScaleFactor: 2 });
  // Capture both radii on the same page without replacing the document between shots.
  await page.setContent(`<style>body{margin:0;background:#f8f8f8}
    div{width:70px;height:8px;background:#f5f5f8}
    div div{width:${100 * part.fraction}%;background:#5b21b6}
    .rounded,.rounded div{border-radius:4px}</style>
    <div><div></div></div><div class="rounded"><div></div></div>`);
  const crop = async y => PNG.sync.read(await page.screenshot({ clip: { x: 0, y, width: 70, height: 8 } }));
  const crops = { r0: await crop(0), r4: await crop(8) };
  const buffers = await page.evaluate(async ({ module, lists }) => {
    const { instance } = await WebAssembly.instantiate(Uint8Array.from(atob(module), c => c.charCodeAt(0)));
    const { input, output, memory, draw } = instance.exports;
    return lists.map(list => {
      new Uint8Array(memory.buffer, input(), list.length).set(list);
      const size = draw();
      if (!size) throw new Error("Display list rejected");
      return Array.from(new Uint8Array(memory.buffer, output(), size));
    });
  }, { module: binary.toString("base64"), lists: frames.map(frame => [...frame.bytes]) });
  return { crops, buffers: buffers.map(b => Buffer.from(b)), async present(image, shift = 0) {
    const clip = { x: 0, y: 0, width: image.width / 2, height: image.height / 2 };
    await page.setContent(`<style>body{margin:0}img{display:block;transform:translateX(${shift}px)}</style>
      <img width="${clip.width}" height="${clip.height}" alt="Coverage meters"
      src="data:image/png;base64,${PNG.sync.write(image).toString("base64")}">`);
    await page.evaluate(() => document.images[0].decode());
    const result = PNG.sync.read(await page.screenshot({ clip }));
    assert.equal(result.width, image.width);
    assert.equal(result.height, image.height);
    return result;
  } };
}
