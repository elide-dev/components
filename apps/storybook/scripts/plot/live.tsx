import { createRoot } from "react-dom/client";
import { PlotSurface } from "../../stories/PlotSurface";
import { height, width } from "../../stories/plot-data";

const bytes = (base64: string) => Uint8Array.from(atob(base64), c => c.charCodeAt(0));

async function start() {
  const { module, lists } = JSON.parse(document.getElementById("data")!.textContent!);
  const { instance } = await WebAssembly.instantiate(bytes(module));
  const guest = instance.exports as {
    memory: WebAssembly.Memory; input(): number; output(): number; replay(len: number): number;
  };
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  function image(key: string) {
    const list = bytes(lists[key]);
    const ptr = guest.input();
    new Uint8Array(guest.memory.buffer, ptr, list.length).set(list);
    if (guest.replay(list.length) !== width * height * 4) throw new Error("Rejected frame " + key);
    const pixels = new Uint8ClampedArray(guest.memory.buffer, guest.output(), width * height * 4);
    context.putImageData(new ImageData(pixels, width, height), 0, 0);
    return canvas.toDataURL();
  }
  createRoot(document.getElementById("plot")!).render(<PlotSurface image={image}
    onSelect={id => document.dispatchEvent(new CustomEvent("plot-select", { detail: id }))} />);
}

void start();
