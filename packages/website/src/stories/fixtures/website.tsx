import { Box, Braces, Coffee, FileCode, TerminalSquare } from "@elide-dev/components/icons";
import { Button } from "@elide-dev/components/components/button";
import { CodeBlock, type CodeBlockProps } from "@elide-dev/components/components/code-block";
import { CodeSample } from "@elide-dev/components/components/code-sample";
import { ElideLogo } from "@elide-dev/brand/logo";
import { Terminal } from "@elide-dev/components/components/terminal";

export const brand = <a href="https://elide.dev"><ElideLogo form="full" variant="blend" height={30} /></a>;
export const docs = <Button variant="outline" render={<a href="https://elide.help" />}>Docs</Button>;
export const actions = <><Button variant="gradient" render={<a href="#install" />}>Install Elide</Button>{docs}</>;
export const nav = {
  label: "Main", menu: "Menu", brand, actions: docs,
  links: <><a href="#startup">Performance</a><a href="#integrations">Integrations</a><a href="#install">Install</a></>,
};
export const footer = {
  brand, legal: "© Elide Technologies",
  groups: [
    { title: "Learn", links: <><a href="https://elide.help">Documentation</a><a href="https://deepdive.elide.dev">Architecture</a></> },
    { title: "Community", links: <><a href="https://elide.dev/github">GitHub</a><a href="https://elide.dev/discord">Discord</a></> },
  ],
};
export const hero = {
  eyebrow: "Elide Runtime",
  heading: "One binary. Many languages. Native performance.",
  description: "Elide is a runtime, compiler, and toolchain for JavaScript, TypeScript, Python, Java, and Kotlin.",
  actions,
};
export const methods = [
  { id: "agent", label: "Agent", prompt: "", command: "robot, install elide.dev", details: "Paste into your coding agent." },
  { id: "script", label: "Script", command: "curl -sSL --tlsv1.2 elide.sh | bash -s -" },
  { id: "docker", label: "Docker", command: "docker run --rm -it elide.dev/elide" },
  { id: "actions", label: "GitHub Actions", prompt: "", command: "uses: elide-dev/setup-elide@v4" },
] as const;
export const helloSource = 'const name: string = "Elide";\nconsole.log(`Hello, ${name}!`);';
export function helloExample(lines?: CodeBlockProps["lines"]) {
  return (
    <CodeSample layout="beside">
      <CodeBlock filename="hello.ts" lang="ts" code={helloSource} lines={lines} />
      <Terminal code={"$ elide run hello.ts\nHello, Elide!"} />
    </CodeSample>
  );
}
export const demos = [
  { id: "run", label: "Run", content: helloExample() },
  { id: "build", label: "Build", content: <Terminal code={"$ elide build\nBuild complete"} /> },
  { id: "test", label: "Test", content: <Terminal code={"$ elide test\n4 tests passed"} /> },
] as const;
export const languages = [
  { name: "JavaScript", logo: <Braces /> }, { name: "TypeScript", logo: <FileCode /> },
  { name: "Python", logo: <TerminalSquare /> }, { name: "Java", logo: <Coffee /> }, { name: "Kotlin", logo: <Box /> },
];
// elide-dev/website assets/demos/features/evidence.json, JavaScript startup, 2026-10-15.
export const startup = {
  caption: "JavaScript startup · mean ± standard deviation", unit: "ms",
  rows: [
    { label: "Elide", version: "1.6.0", value: 1.43, stddev: 0.06 },
    { label: "Bun", version: "1.4.2", value: 1.63, stddev: 0.18 },
    { label: "Deno", version: "2.9.7", value: 6.31, stddev: 0.3 },
    { label: "Node.js", version: "24.21.0", value: 11.7, stddev: 0.9 },
  ],
};
export const evidence = {
  caption: "100 runs after 10 warmups on Linux, AMD Ryzen Threadripper PRO 9965WX. October 15, 2026.",
  sources: <a href="https://elide.help/docs/benchmarks#javascript-startup">Methodology</a>,
};
export const stats = [
  { id: "runtime", label: "Runtime", value: "1", detail: "One executable" },
  { id: "languages", label: "Languages", value: "5", detail: "JavaScript, TypeScript, Python, Java and Kotlin" },
];
export const questions = [
  { question: "Can I run TypeScript directly?", answer: <Terminal code="$ elide run hello.ts" /> },
  { question: "Where can I find the installation guide?", answer: <a href="https://elide.help/docs/installation">Read the installation guide</a> },
];
