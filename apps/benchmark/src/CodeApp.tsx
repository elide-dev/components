import { css } from "./classes.ts";
import React from "react";
import { CodeBlock } from "@elide-dev/components/components/code-block";
import { CodeSample } from "@elide-dev/components/components/code-sample";
import { Terminal } from "@elide-dev/components/components/terminal";
import type { HighlightedCode } from "@elide-dev/components/components/shiki";
import { elideHelpCast } from '../../../packages/ui/src/stories/fixtures/help-cast.ts';

const ESC = "\x1b";

export const source = `import { Database } from "elide:sqlite";

const db = new Database(":memory:");
db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)");
db.exec("INSERT INTO users (name) VALUES ('Elide')");

const user = db.prepare("SELECT * FROM users WHERE id = ?").get(1);
console.log(\`Hello from \${user.name}!\`);`;

const run = `$ elide run app.ts\n${ESC}[32m✓${ESC}[0m Hello from ${ESC}[1;35mElide${ESC}[0m!`;

/**
 * `highlighted` comes from `highlightCode()` at build time (see vite.config.ts)
 * and is serialized into the page for hydration, so the client never loads Shiki.
 */
export function CodeApp({ highlighted }: { highlighted?: HighlightedCode }) {
  return <>
    <a className={css.skip} href="#main">Skip to content</a>
    <header><a href="/" className={css.wordmark}>Elide</a></header>
    <main id="main">
      <p className={css.eyebrow}>Code samples</p>
      <h1>Show the code,<br />then show it run.</h1>
      <p className={css.intro}>Highlighted source with line decorations, terminal sessions that read like a real shell, and runs that replay in place.</p>
      <section aria-labelledby="sample-heading">
        <h2 id="sample-heading">Query SQLite from TypeScript</h2>
        <CodeSample layout="beside">
          <CodeBlock filename="app.ts" lang="ts" code={highlighted?.code ?? source} lines={highlighted?.lines} statusBar={false}
            decorations={[{ line: 1, kind: "highlight" }, { line: 7, kind: "breakpoint" }, { line: 8, kind: "cursor" }]} />
          <Terminal code={run} recording={{ synthesize: { seed: 2 }, autoplay: "visible" }} data-testid="code-recording" />
        </CodeSample>
      </section>
      <section aria-labelledby="session-heading">
        <h2 id="session-heading">A realistic session</h2>
        <Terminal
          prompt={{ user: "dev", host: "elide", cwd: "~/app", symbol: "❯" }}
          lang="zsh"
          lines={[
            { kind: "comment", text: "# Install dependencies, then run the tests" },
            { kind: "command", text: "elide install --frozen-lockfile 2>&1 | tee install.log", exitCode: 0 },
            { kind: "output", text: `${ESC}[2mResolved 42 packages in 118ms${ESC}[0m` },
            { kind: "command", text: "elide test", exitCode: 1 },
            { kind: "output", text: `${ESC}[31m✕${ESC}[0m sqlite › rejects duplicate ids ${ESC}[2m(see https://docs.elide.dev/guides/sqlite)${ESC}[0m` },
            { kind: "command", text: "FORCE_COLOR=1 elide test --update-snapshots && echo \"ok: $USER\"", exitCode: 0 },
            { kind: "output", text: `${ESC}[32m12 passed${ESC}[0m ${ESC}[2m(31ms)${ESC}[0m` },
          ]}
          data-testid="code-session"
        />
      </section>
      <section aria-labelledby="fidelity-heading">
        <h2 id="fidelity-heading">Terminal cell fidelity</h2>
        <Terminal title="Elide help" code="elide help" recording={{ cast: elideHelpCast, poster: 0.5, rows: 30 }} data-testid="code-help" />
      </section>
      <section data-testid="long-titles" aria-label="Window controls">
        <CodeBlock filename="Start a Spring Boot application" lang="shell" code="elide run app.ts" wrap="toggle" />
        <Terminal title="Start a Spring Boot application" lang="shell" code="elide run app.ts" />
      </section>
    </main>
    <footer>Elide · Interface components · <a href="/">Overview</a></footer>
  </>;
}
