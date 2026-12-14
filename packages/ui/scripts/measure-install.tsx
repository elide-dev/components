/** Local diagnostic only. Run once per recording to isolate process peak RSS. */
import { renderToStaticMarkup } from "react-dom/server";
import { coldInstall, warmInstall } from "@elide-dev/code-core/fixtures/installs";
import { emptyInstall, reduceInstall } from "@elide-dev/code-core/install-journal";
import { createJournalReader } from "@elide-dev/code-core/journal";
import { InstallRecording } from "../src/stories/software-engineering/InstallRecording";

const cache = process.argv[2];
if (cache !== "cold" && cache !== "warm") throw new Error("Choose cold or warm");
const records = cache === "cold" ? coldInstall : warmInstall;
const reader = createJournalReader(records, emptyInstall(), reduceInstall, 8);
const cursor = reader.cursor();
const render = () => renderToStaticMarkup(<InstallRecording records={records} />);
function medianMs(run: () => void, repetitions: number) {
  const samples = [];
  for (let sample = 0; sample < 11; sample++) {
    const start = performance.now();
    for (let i = 0; i < repetitions; i++) run();
    if (sample) samples.push((performance.now() - start) / repetitions);
  }
  samples.sort((a, b) => a - b);
  return (samples[4] + samples[5]) / 2;
}
let index = 0;
const seekMs = medianMs(() => {
  index = (index + 7) % records.length;
  cursor.seekMs(records[index].atMs);
  cursor.snapshot();
}, 1000);
const renderMs = medianMs(render, 25);
console.log({
  cache, records: records.length, bytes: Buffer.byteLength(JSON.stringify({ version: 1, position: 0, records }) + "\n"),
  seekMs, renderMs, peakRssKiB: process.resourceUsage().maxRSS,
});
