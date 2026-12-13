import { spawn } from "node:child_process";

// perf attaches to the renderer TID from the page's trace marker. Its tiny
// child signals readiness and keeps the counter alive until the driver returns.
// No inheritance, kernel work, Playwright, or other browser threads.
export async function startCounter(tid) {
  const perf = spawn("perf", [
    "stat", "--no-big-num", "--no-inherit", "-x", ";", "-e", "instructions:u",
    "-t", String(tid), "--", "sh", "-c", "echo ready; read -r done",
  ], { env: { ...process.env, LC_ALL: "C" } });
  let report = "";
  perf.stderr.on("data", chunk => { report += chunk; });
  perf.stdin.on("error", () => {}); // Already closed when perf was denied.
  const done = new Promise(resolve => {
    perf.once("error", error => { report = error.message; resolve(false); });
    perf.once("close", code => resolve(code === 0));
  });
  const ready = await Promise.race([
    new Promise(resolve => perf.stdout.once("data", () => resolve(true))),
    done.then(() => false),
  ]);
  return async () => {
    perf.stdin.end("stop\n");
    const success = await done;
    const count = report.match(/^(\d+);;instructions:u;/m)?.[1];
    if (ready && success && Number(count) > 0) return Number(count);
    console.warn("Instructions unavailable:", report.trim().split("\n")[0]);
    return null;
  };
}
