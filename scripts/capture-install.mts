/** Opt-in local coordinator. Run with Bun from the project to capture. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { open } from "node:fs/promises";
import { consumeProgress, createInstallSession } from "../packages/code-core/src/install-progress.js";

const [file, ...args] = process.argv.slice(2);
if (!file) throw new Error("Usage: bun capture-install.mts FILE [install flags]");
const explicit = args.some(arg => arg === "--progress" || arg.startsWith("--progress=")) || process.env.ELIDE_PROGRESS;
const output = await open(file, "wx", 0o600);
try {
  const session = createInstallSession("install");
  const child = spawn("elide", ["install", ...args], {
    env: explicit ? process.env : { ...process.env, ELIDE_PROGRESS: "json" },
    stdio: ["inherit", "inherit", "pipe"],
  });
  const done = once(child, "close");
  async function* tee() {
    for await (const chunk of child.stderr) {
      if (!process.stderr.write(chunk)) await once(process.stderr, "drain");
      yield chunk;
    }
  }
  const [[code, signal]] = await Promise.all([done, consumeProgress(tee(), session.connect())]);
  const { position, records, base } = session.window();
  const checkpoint = position ? { ...base, attempts: [...base.attempts] } : undefined;
  await output.writeFile(JSON.stringify({ version: 1, position, checkpoint, records }) + "\n");
  process.exitCode = code ?? 1;
  if (signal) process.kill(process.pid, signal);
} finally {
  await output.close();
}
