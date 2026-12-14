import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { frames } from "./standalone";

type Runtime = {
  native(input: Uint8Array): Uint8Array | null;
  target: string;
  guest(inputs: Uint8Array[]): Promise<(Uint8Array | null)[]>;
};

export async function withRuntime(model: "coverage" | "install", check: (runtime: Runtime) => Promise<void>) {
  const [executable, binary] = process.argv.slice(2);
  function native(input: Uint8Array) {
    const result = spawnSync(executable, [model], { input, maxBuffer: 8 << 20 });
    if (result.error) throw result.error;
    if (result.status === 2) {
      assert.equal(result.stdout.length, 0);
      return null;
    }
    assert.equal(result.status, 0, result.stderr.toString());
    return result.stdout;
  }
  if (process.env.STANDALONE_HOST) {
    const host = process.env.STANDALONE_HOST;
    return check({
      native, target: "Wasmtime",
      guest: async inputs => frames(host, inputs.map(bytes => [model, bytes])),
    });
  }
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const wrapper = await Bun.file("experiments/model-port/wasm.mjs").text();
    const evaluate = await page.evaluateHandle(async ({ url, wasm, install }) => {
      const { loadModel } = await import(url);
      return await loadModel(Uint8Array.from(atob(wasm), c => c.charCodeAt(0)), install);
    }, {
      url: "data:text/javascript," + encodeURIComponent(wrapper),
      wasm: (await Bun.file(binary).bytes()).toBase64(),
      install: model === "install",
    });
    await check({
      native,
      target: "Chromium",
      async guest(inputs) {
        const responses = await evaluate.evaluate((run, batches: string[]) => {
          // Delay reading results until all calls complete to catch borrowed views.
          const outputs: (Uint8Array | null)[] = batches.map(batch => run(Uint8Array.from(atob(batch), c => c.charCodeAt(0))));
          return outputs.map(output => {
            if (!output) return null;
            let bytes = "";
            for (const byte of output) bytes += String.fromCharCode(byte);
            return btoa(bytes);
          });
        }, inputs.map(input => input.toBase64()));
        assert.equal(responses.length, inputs.length);
        return responses.map(result => result === null ? null : Buffer.from(result, "base64"));
      },
    });
  } finally {
    await browser.close();
  }
}
