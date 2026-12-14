// Development-only PTY peer launched by native.ts in an isolated Tern session.
import { writeFileSync } from "node:fs";
import { packet, reportFrame, ternFrame } from "../../packages/code-core/src/surfaces";
import { supportsTable } from "../../packages/code-core/src/tern-session";

process.stdin.setRawMode(true);
process.stdin.setEncoding("utf8");
let pending = "";
let ready = false;
const timeout = setTimeout(() => process.exit(2), 8000);
process.stdin.on("data", chunk => {
  pending += chunk;
  if (!ready) {
    const hello = /\x1b_tsp;r;([^\x1b]+)\x1b\\/.exec(pending);
    if (!hello) return;
    if (!supportsTable(JSON.parse(hello[1]))) process.exit(3);
    pending = "";
    ready = true;
    process.stdout.write(ternFrame(reportFrame("coverage")), () => writeFileSync("ready", "hello"));
  } else if (pending.includes("\x1b[B")) {
    const selected = reportFrame("coverage").rows[0].id;
    process.stdout.write(packet("f", { sf: "compare", s: 2, ops: [["set", "report", { selected }]] }), () => {
      writeFileSync("selected", selected);
      clearTimeout(timeout);
      process.exit(0);
    });
  }
});
process.stdout.write(packet("q", { q: "hello", v: [1], app: "elide-surfaces" }) + "\x1b[c");
