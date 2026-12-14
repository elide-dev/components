# Install capture and replay

Open **Software Engineering → Operations → Install recording** in Storybook.
Cold shows the first run in a fresh project. At 1,790 ms, step between
records 23 and 24 to inspect a transfer and its first reported byte count.
Warm shows the next run in the same project. The Maven task was skipped.
Neither story executes a command.

## Record a local project

From this repository, save the absolute path to the wrapper before changing
to the project you want to install. The following command runs a real install
and needs a new output path. Keep the recording outside the project.

```sh
capture="$PWD/scripts/capture-install.mts"
cd /path/to/project
bun "$capture" /path/to/new-recording.json --slim --direct
```

The [wrapper](../scripts/capture-install.mts) inherits stdin and stdout,
forwards stderr and propagates the child exit status. It requests JSON
progress via the environment unless the caller already selected a reporter.
Plain output supplies no JSON and produces an incomplete recording. The
wrapper tees stderr through a pipe, so automatic terminal detection can
differ from a direct invocation. Normal invocations of Elide are unchanged.

The output is written at exit, exclusively with mode 0600. Only the
normalized events go into it. CLI diagnostics still reach stderr, so treat
redirected logs as private. The file includes elapsed ingestion times and
original source timestamps. Review before sharing. The checked-in fixtures
subtract the first source timestamp and omit raw messages, project names,
paths, credentials and coordinates.

## Integrate a producer

[createInstallSession](../packages/code-core/src/install-progress.ts)
owns the journal. Give each invocation its own connection. Pass JSON lines
to the connection directly or feed a child stderr pipe to
`consumeProgress(stream, session.connect())`. The pipe reader closes the
connection at EOF. In-memory callers call `close()` themselves. A fresh
connection gets a new producer ID. Never connect a viewer to child stdin.

```ts
const session = createInstallSession("demo");
const viewer = session.viewer();
const producer = session.connect();
producer.line('{"type":"build-started","time":100}');
viewer.pause();
producer.line('{"type":"build-finished","time":105,"outcome":"success"}');
producer.close();
viewer.snapshot(); // position 1, latest 2
viewer.live();
viewer.snapshot(); // position 2, no commands sent
```

Readers pull snapshots independently. Poll at the host's paint cadence.
A slow renderer never queues per-record work. The reader retains at most
64 KiB per partial line and marks oversize events as loss. Each CLI scope
accepts up to 4,096 task or step starts. Over-limit work marks the recording
incomplete. The coordinator retains 4,096 records by default and folds
older events into a checkpoint. A paused viewer outside that range sees
`expired` and no facts. A viewer may seek to `oldest` or return to live.

For trusted version 1 capture files, start at the checkpoint position and
reduce retained records through the target position. Zero means no history
expired. Positions are absolute. Map entries are serialized as pairs.

```ts
const { checkpoint, position, records } = capture;
if (target < position || target > position + records.length) throw new RangeError();
const initial = checkpoint
  ? { ...checkpoint, attempts: new Map(checkpoint.attempts) }
  : emptyInstall();
const facts = records.slice(0, target - position).reduce(reduceInstall, initial);
```

## What the CLI reports

The local pipe carries Elide JSON progress. Sequence numbers start at the
adapter. The CLI does not supply durable delivery IDs, so upstream drops
and retransmissions cannot always be identified. A disconnected invocation
stays incomplete. Reconnect starts a separate scope. Native nested-command
coordination and worker acknowledgments would require changes in Elide.

Keep task units separate from bytes. The adapter recognizes Maven fetches
from the current CLI's `Fetch ` message prefix. Generic progress stays in
reported units. A step ending has no outcome field. Only explicit task or
build outcomes establish success. The first capture contained two progress
values larger than their denominators. The inspector exposes both numbers
and labels the inconsistency. No final byte sample is invented.

## Local measurements

Elide 1.6.3+bd4e428, Bun 1.4.5, Linux x86-64. The project declared
`com.google.guava:guava:33.4.6-jre` and `com.google.code.gson:gson:2.12.0`.
Both runs used `--direct --slim --timeout 30s`. Cold refers to the project
dependency directory. No machine-wide cache was cleared.

| Project cache | Records | Sanitized JSON bytes | Median seek | Median static render | Peak process RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold | 50 | 10,341 | 0.54 µs | 0.41 ms | 119,372 KiB |
| Warm | 9 | 1,937 | 0.34 µs | 0.11 ms | 109,792 KiB |

Run from the repository root with dependencies installed.

```sh
bun run --cwd packages/code-core build
bun run --cwd packages/code-core test
bun packages/ui/scripts/measure-install.tsx cold
bun packages/ui/scripts/measure-install.tsx warm
```

These are local diagnostics. The [measurement script](../packages/ui/scripts/measure-install.tsx)
uses ten batches after warmup, 1,000 time seeks plus snapshots or 25
server renders per batch. Peak RSS covers the entire Bun process including
React and loaded modules. Browser paint, IPC throughput, CLI memory and
large-session scaling remain unmeasured.
