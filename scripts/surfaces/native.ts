import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { builds, scenarios, terminalFrame } from "../../packages/code-core/src/surfaces";

const dir = mkdtempSync("/tmp/elide-input-");
const env = { ...process.env, TERN_CONFIG_DIR: dir + "/config", TERN_DAEMON_SOCKET: dir + "/socket", STENCIL_LOG_DIR: dir + "/log" };
const run = (program: string, ...args: string[]) =>
  execFileSync(program, args, { cwd: dir, env, encoding: "utf8", timeout: 10000 }).trim();
const tern = (...args: string[]) => run("tern", ...args);
const tmux = (...args: string[]) => run("tmux", "-S", dir + "/tmux", "-f", "/dev/null", ...args);
async function waitFor(path: string) {
  for (let i = 0; i < 200; i++) {
    if (existsSync(dir + "/" + path)) return;
    await Bun.sleep(25);
  }
  throw new Error("Timeout waiting for " + path);
}

try {
  assert.equal(tern("--version"), "tern " + builds.tern);
  Bun.spawn(["tern", "daemon", "--socket", dir + "/socket"], { env, cwd: dir, stderr: "inherit" });
  await waitFor("socket");
  for (let attempt = 0; attempt < 2; attempt++) {
    const session = "Probe" + attempt;
    const block = tern("new", "session", session, "--cwd", dir, "--", process.execPath, import.meta.dir + "/peer.ts");
    await waitFor("ready");
    tern("send", block, "keys", "Down");
    await waitFor("selected");
    assert.equal(readFileSync(dir + "/selected", "utf8"), "resolve.ts");
    for (const name of ["ready", "selected"]) rmSync(dir + "/" + name);
  }
  console.log("Tern PTY hello and Down delivered on both connections");

  tmux("new-session", "-d", "-x", "80", "-y", "24", "-s", "test", "sh");
  for (const width of [80, 40, 80] as const) {
    const frame = terminalFrame(scenarios().selected, width);
    tmux("resize-window", "-x", String(width), "-y", "24");
    writeFileSync(dir + "/grid", frame.ansi + "\x1b[10;1He\u0301漢🙂X");
    tmux("send-keys", "cat grid; sleep 1", "Enter");
    for (let i = 0; i < 80 && !tmux("capture-pane", "-p").includes("e\u0301漢🙂X"); i++) await Bun.sleep(20);
    assert.ok(tmux("capture-pane", "-p").includes(frame.lines[1]));
    assert.equal(tmux("display-message", "-p", "#{cursor_x}"), "6");
    tmux("send-keys", "C-c");
    await Bun.sleep(100);
  }
  console.log("tmux resize and combining, wide and emoji cell widths passed");
} finally {
  if (existsSync(dir + "/socket")) tern("daemon", "stop", "--socket", dir + "/socket");
  if (existsSync(dir + "/tmux")) tmux("kill-server");
  rmSync(dir, { recursive: true, force: true });
}
