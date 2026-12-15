import { fileURLToPath } from "node:url";

// Load only the shipped code-core modules and a synchronous driver into a
// fresh renderer. V8.DeoptimizeCode has no script or function attribution.
export async function prepareJit(page) {
  for (const file of ["frame-clock.js", "playback.js"]) {
    await page.route("http://timing.test/" + file, route => route.fulfill({
      path: fileURLToPath(new URL("../../../packages/code-core/dist/" + file, import.meta.url)),
      contentType: "text/javascript",
    }));
  }
  await page.route("http://timing.test/", route => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto("http://timing.test/");
  await page.evaluate(async () => {
    const { createFrameClock, createFrameChannel } = await import("/frame-clock.js");
    const { createPlayback } = await import("/playback.js");
    let now = 0.5, next, draws = 0, last = 0;
    const clock = createFrameClock({
      now: () => now,
      requestFrame(callback) { next = callback; return 1; },
      cancelFrame() { next = undefined; },
    });
    const channel = createFrameChannel(time => {
      draws++;
      last = time;
    }, "write", clock);
    const player = createPlayback({ duration: 10, loop: true, clock });
    player.subscribe(state => channel.push(state.time));
    player.play();

    window.batch = () => {
      const start = draws;
      for (let i = 0; i < 12000; i++) {
        now += 1000 / 60;
        next(now);
      }
      if (draws - start !== 12000 || last !== player.getState().time) throw Error("Missing playback updates");
    };
  });
}

export async function runJit(rounds) {
  performance.mark("eld:warmup:start");
  for (let i = 0; i < 10; i++) {
    window.batch();
    await new Promise(requestAnimationFrame);
  }
  performance.mark("eld:warmup:end");
  for (let i = 0; i < rounds; i++) {
    performance.mark("eld:jit" + i + ":start");
    window.batch();
    performance.mark("eld:jit" + i + ":end");
  }
  // Positive control. Change the receiver shape after monomorphic warmup
  // so a Chromium revision that silently stops logging deopts fails closed.
  function read(object) { return object.value + 1; }
  for (let i = 0; i < 100000; i++) window.sink = read({ value: i });
  await new Promise(requestAnimationFrame);
  performance.mark("eld:control:start");
  window.sink = read({ other: 0, value: "changed" });
  performance.mark("eld:control:end");
}
