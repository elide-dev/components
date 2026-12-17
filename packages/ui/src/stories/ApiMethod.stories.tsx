import type React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { ApiMethod } from "../components/api-method";
import { CodeBlock } from "../components/code-block";

const meta = {
  title: "Software Engineering/Docs/ApiMethod",
  id: "composites-apimethod",
  component: ApiMethod,
  parameters: { layout: "padded" },
} satisfies Meta<typeof ApiMethod>;

export default meta;
type Story = StoryObj<typeof meta>;

const readFileExample = `const { readFile } = require("node:fs/promises")
const text = await readFile("./config.json", "utf8")
console.log(JSON.parse(text))`;

const node = "https://nodejs.org/api/";

export const ReadFile: Story = {
  args: {
    signature: "fs.readFile(path[, options], callback)",
    status: "native",
    language: "javascript",
    anchorId: "fs-readfile",
    since: "Added in v0.1.29",
    upstream: { label: "Node.js", href: node + "fs.html#fsreadfilepath-options-callback" },
    description: (
      <>
        Asynchronously reads the entire contents of a file. The <code>promises</code> variant
        returns the contents instead of using a callback.
      </>
    ),
    params: [
      { name: "path", type: "string | Buffer | URL", description: "Filename to read." },
      {
        name: "options",
        type: "Object | string",
        description: (
          <>
            <code>encoding</code> and <code>flag</code>. Defaults to a Buffer.
          </>
        ),
      },
      {
        name: "callback",
        type: "Function",
        description: (
          <>
            Called with <code>(err, data)</code>.
          </>
        ),
      },
    ],
    notes: [{ kind: "apiNote", title: "Note", text: "The whole file is buffered. Use fs.createReadStream() for large files." }],
    seeAlso: { label: "See also", links: [
      { label: "fsPromises.readFile()", href: node + "fs.html#fspromisesreadfilepath-options" },
      { label: "fs.readFileSync()", href: node + "fs.html#fsreadfilesyncpath-options" },
    ] },
    // Inside a reference entry the sample is plain: no window controls, file name or status line.
    example: <CodeBlock lang="ts" code={readFileExample} chrome="none" statusBar={false} />,
  },
  render: (args) => (
    <div style={{ maxWidth: 720 }}>
      <ApiMethod {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText("Native").at(-1)).toBeVisible();
    await expect(canvas.getByRole("link", { name: /Link to/ })).toHaveAttribute("href", "#fs-readfile");
    // Well-known types lead to their own reference without being told where it is.
    await expect(canvas.getByRole("link", { name: "Buffer" })).toHaveAttribute("href", node + "buffer.html#class-buffer");
    await expect(canvas.getByRole("link", { name: /Node\.js/ })).toHaveAttribute("href", node + "fs.html#fsreadfilepath-options-callback");
  },
};

const page = (...methods: React.ComponentProps<typeof ApiMethod>[]) => (
  <div style={{ maxWidth: 720, display: "grid", gap: 6 }}>
    {methods.map(method => <ApiMethod key={String(method.signature)} {...method} />)}
  </div>
);

/** Under a page heading that names the module, rows collapse to the function and its parameters. */
export const ModulePage: Story = {
  args: ReadFile.args,
  render: () => (
    <div style={{ maxWidth: 720 }}>
      <h2 className="mb-3 font-mono text-lg font-semibold">fs/promises</h2>
      {page(
        { signature: "readFile(path[, options])", module: "fs/promises", status: "native", language: "javascript", defaultOpen: false,
          description: "Reads the entire contents of a file.", returns: { type: "Promise<string | Buffer>", description: "The contents." },
          params: [{ name: "path", type: "string | Buffer | URL | FileHandle" }, { name: "options", type: "Object | string" }] },
        { signature: "writeFile(file, data[, options])", module: "fs/promises", status: "native", language: "javascript", defaultOpen: false,
          description: "Writes data to a file, replacing it if it exists." },
        { signature: "watch(filename[, options])", module: "fs/promises", status: "partial", language: "javascript", defaultOpen: false,
          description: "Watches for changes on a file or directory.",
          notes: [{ kind: "warning", title: "Partial", text: "Recursive watching is not available on Linux." }] },
        { signature: "lchmod(path, mode)", module: "fs/promises", status: "never", language: "javascript", defaultOpen: false,
          description: "Changes the permissions on a symbolic link.",
          deprecation: { title: "Deprecated", text: "Only ever implemented on macOS.", since: "v10.0.0" } },
      )}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector("summary code")!;
    // The module is the page's heading, so the collapsed row starts at the function.
    await expect(row.querySelector(":scope > [data-token=name]")).toHaveTextContent("readFile");
    await expect(row.querySelector(":scope > [data-token=namespace]")).toBeNull();
  },
};

/** Every way an API can stand, from built into the runtime to never provided. */
export const SupportStates: Story = {
  args: ReadFile.args,
  render: () => page(
    { signature: "structuredClone(value[, options])", status: "intrinsic", language: "javascript", defaultOpen: false, description: "Built into the runtime." },
    { signature: "fs.readFile(path[, options], callback)", status: "native", language: "javascript", defaultOpen: false, description: "Implemented in native code." },
    { signature: "util.promisify(original)", status: "compat", language: "javascript", defaultOpen: false, description: "Provided by the compatibility layer." },
    { signature: "path.join(...paths)", status: "supported", language: "javascript", defaultOpen: false, description: "Works as documented." },
    { signature: "fs.watch(filename[, options][, listener])", status: "partial", language: "javascript", defaultOpen: false, description: "Some behavior differs." },
    { signature: "http2.connect(authority[, options])", status: "planned", language: "javascript", defaultOpen: false, description: "Scheduled." },
    { signature: "inspector.open([port[, host[, wait]]])", status: "unsupported", language: "javascript", defaultOpen: false, description: "Not available." },
    { signature: "process.binding(id)", status: "never", language: "javascript", defaultOpen: false, description: "Internal to Node.js; will not be provided." },
  ),
};

const python = "https://docs.python.org/3/library/";

/** Python: annotations after the name, keyword-only arguments, and links into the standard library reference. */
export const Python: Story = {
  args: {
    signature: "def run(args: list[str], *, timeout: float | None = None, check: bool = False) -> CompletedProcess",
    module: "subprocess",
    status: "compat",
    language: "python",
    anchorId: "subprocess-run",
    since: "Added in 3.5",
    upstream: { label: "Python", href: python + "subprocess.html#subprocess.run" },
    typeLinks: { CompletedProcess: python + "subprocess.html#subprocess.CompletedProcess" },
    description: "Run a command, wait for it to complete, and return what it produced.",
    params: [
      { name: "args", type: "list[str]", description: "The program and its arguments." },
      { name: "timeout", type: "float | None", defaultValue: "None", description: "Seconds to wait before the child is killed." },
      { name: "check", type: "bool", defaultValue: "False", description: "Raise if the exit code is not zero." },
    ],
    returns: { type: "CompletedProcess", description: "The arguments, exit code and captured output." },
    notes: [{ kind: "warning", title: "Warning", text: "With shell=True the command is run through the shell. Never pass untrusted input." }],
  },
  render: ReadFile.render!,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("link", { name: "float" })[0]).toHaveAttribute("href", python + "functions.html#float");
    await expect(canvas.getAllByRole("link", { name: "CompletedProcess" })[0]).toHaveAttribute("href", python + "subprocess.html#subprocess.CompletedProcess");
  },
};
