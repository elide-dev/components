import { describe, expect, it } from "vitest";
import { getSyncHighlighter, registerLanguage } from "./highlight-registry";
import { embeddedLanguage, highlightCode, preloadHighlighter, resolveLanguage, supportedLanguages, tokensToLines } from "./shiki";

describe("shiki", () => {
  it("resolves aliases and rejects unsupported languages", () => {
    expect(resolveLanguage("ts")).toBe("typescript");
    expect(resolveLanguage("KT")).toBe("kotlin");
    expect(resolveLanguage("cobol")).toBeUndefined();
    // JavaScript rides on the TypeScript grammars (a superset): no extra chunks.
    expect(resolveLanguage("js")).toBe("typescript");
    expect(resolveLanguage("jsx")).toBe("tsx");
  });

  it("ships only the languages Elide needs, and accepts registered ones", async () => {
    expect(supportedLanguages()).toEqual(
      expect.arrayContaining(["typescript", "python", "kotlin", "java", "pkl", "json", "yaml", "toml", "sql", "xml"]),
    );
    expect(resolveLanguage("go")).toBeUndefined();
    registerLanguage("go", () => import("shiki/langs/go.mjs"), ["golang"]);
    expect(resolveLanguage("golang")).toBe("go");
    const result = await highlightCode("package main", "golang");
    expect(result.lines[0]!.tokens[0]).toEqual({ text: "package", style: { className: "tk-keyword" } });
  });

  it("maps theme colors and font styles to classes", () => {
    expect(
      tokensToLines([[{ content: "x", offset: 0, color: "var(--code-syntax-keyword)", fontStyle: 2 }, { content: " ", offset: 1 }]]),
    ).toEqual([{ tokens: [{ text: "x", style: { className: "tk-keyword tk-bold" } }, { text: " " }] }]);
  });

  it("highlights with notations, as a serializable result", async () => {
    const result = await highlightCode('const name = "elide"; // [!code ++]', "ts");
    expect(result.code).toBe('const name = "elide";');
    expect(result.decorations).toEqual([{ line: 1, kind: "add" }]);
    const classes = result.lines[0]!.tokens.map((token) => token.style?.className);
    expect(classes).toContain("tk-keyword");
    expect(classes).toContain("tk-string");
    // Serializable, so a build step can hand it to the client as data.
    const serialized = JSON.stringify(result);
    expect(JSON.parse(serialized)).toEqual(result);
  });

  it("registers a synchronous highlighter once languages are preloaded", async () => {
    await preloadHighlighter(["python"]);
    const lines = getSyncHighlighter()!.highlight("def f(): pass", "py");
    expect(lines?.[0]!.tokens.some((token) => token.style?.className === "tk-keyword")).toBe(true);
    expect(getSyncHighlighter()!.highlight("x", "rust")).toBeUndefined();
  });

  it("adds Twoslash type hovers and errors, remapped through notations", async () => {
    const code = ["// [!code highlight]", "const answer = 42;", "answer.toFixed(1);"].join("\n");
    const result = await highlightCode(code, "ts", { twoslash: true });
    expect(result.code).toBe("const answer = 42;\nanswer.toFixed(1);");
    const hover = result.inline.find((d) => d.kind === "hover" && d.line === 1 && d.start === 6);
    expect(hover?.payload).toMatch(/const answer: 42/);
    expect(result.decorations).toContainEqual({ line: 1, kind: "highlight" });
  }, 30_000);

  describe("nested highlighting", () => {
    const classes = (line: { tokens: { text: string; style?: { className?: string } }[] }) =>
      Object.fromEntries(line.tokens.filter(token => token.text.trim()).map(token => [token.text.trim(), token.style?.className]));

    it("names the language a string holds, from its tag or its contents", () => {
      expect(embeddedLanguage("SELECT * FROM users WHERE id = ?", "typescript")).toBe("sql");
      expect(embeddedLanguage("create table users (id integer)", "python")).toBe("sql");
      expect(embeddedLanguage("Select a file to begin", "typescript")).toBeUndefined();
      expect(embeddedLanguage("Hello", "typescript")).toBeUndefined();
      expect(embeddedLanguage("<p class=\"x\">Hi</p>", "typescript")).toBe("html");
      expect(embeddedLanguage("a { color: red }", "typescript", "css")).toBe("css");
      expect(embeddedLanguage("SELECT 1", "sql")).toBeUndefined();
    });

    it("highlights SQL inside a query string and keeps the text", async () => {
      const code = `db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY)");\nconst name = "plain";`;
      const { lines } = await highlightCode(code, "ts");
      expect(lines.map(line => line.tokens.map(token => token.text).join("")).join("\n")).toBe(code);
      expect(classes(lines[0]!)["CREATE"]).toBe("tk-keyword");
      // The quotes stay string-colored, and an ordinary string is untouched.
      expect(lines[0]!.tokens.find(token => token.text === '"')?.style?.className).toBe("tk-string");
      expect(lines[1]!.tokens.map(token => token.text).join("")).toContain('"plain"');
      expect(lines[1]!.tokens.some(token => token.style?.className === "tk-keyword" && token.text === "plain")).toBe(false);
    });

    it("follows a template literal across lines and interpolation", async () => {
      const code = "const rows = db.query(`\n  SELECT name\n  FROM users WHERE id = ${id} AND active = 1\n`);";
      const { lines } = await highlightCode(code, "ts");
      expect(lines.map(line => line.tokens.map(token => token.text).join("")).join("\n")).toBe(code);
      expect(classes(lines[1]!)["SELECT"]).toBe("tk-keyword");
      expect(lines[2]!.tokens.some(token => token.text.includes("AND") && token.style?.className === "tk-keyword")).toBe(true);
    });

    it("goes more than one level deep, and can be turned off", async () => {
      const code = "const page = html`<style>a { color: red }</style>`;";
      const { lines } = await highlightCode(code, "ts");
      const text = lines[0]!.tokens;
      expect(text.find(token => token.text === "style")?.style?.className).toBe("tk-keyword");
      expect(text.find(token => token.text === "color")?.style?.className).toBeDefined();
      const flat = await highlightCode(`db.exec("SELECT 1")`, "ts", { nested: false });
      expect(flat.lines[0]!.tokens.some(token => token.text.includes("SELECT 1"))).toBe(true);
    });

    it("declines synchronously until an embedded language has loaded", async () => {
      await preloadHighlighter(["typescript", "sql"]);
      expect(getSyncHighlighter()?.highlight(`db.exec("SELECT 1")`, "ts")?.[0]!.tokens.some(token => token.text === "SELECT")).toBe(true);
    });
  });
});
