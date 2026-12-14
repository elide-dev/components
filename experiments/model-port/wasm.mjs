// One instance per host. No pointers cross a call or survive a memory grow.
export async function loadModel(binary, install = false) {
  const { instance } = await WebAssembly.instantiate(binary);
  const wasm = instance.exports;
  const evaluate = input => {
    const start = wasm.reserve(input.byteLength);
    if (!start) return null;
    try {
      new Uint8Array(wasm.memory.buffer, start, input.byteLength).set(input);
      const size = wasm.run(install);
      if (!size) return null;
      return new Uint8Array(wasm.memory.buffer, wasm.output_ptr(), size).slice();
    } finally {
      wasm.release();
    }
  };
  evaluate.memoryBytes = () => wasm.memory.buffer.byteLength;
  return evaluate;
}
