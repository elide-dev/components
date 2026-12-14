import { describe, expect, test } from "bun:test";
import type { Token } from "../src/model";
import { rowView } from "../src/row";

const t = (kind: Token["kind"], text: string): Token => ({ kind, text });
const closed = (tokens: Token[], kotlin = false) => rowView(tokens, { kotlin }).filter(p => !p.hidden).map(p => p.token.text).join("").replace(/\s+/g, " ").trim();
const open = (tokens: Token[]) => rowView(tokens, { kotlin: false }).map(p => p.token.text).join("");

describe("rowView", () => {
  test("a Java method: static stays; visibility, parameter names and throws go", () => {
    const sig = [t("keyword", "public"), t("punct", " "), t("keyword", "static"), t("punct", " "), t("type", "Activation"), t("punct", " "), t("name", "snapshot"), t("punct", "("), t("type", "Map"), t("punct", "<"), t("type", "String"), t("punct", ", ?> "), t("param", "variables"), t("punct", ") "), t("keyword", "throws"), t("punct", " "), t("type", "IOException")];
    expect(closed(sig)).toBe("static Activation snapshot(Map<String, ?>)");
    expect(open(sig)).toBe("public static Activation snapshot(Map<String, ?> variables) throws IOException");
  });
  test("a wrapped constructor reads as one line", () => {
    const sig = [t("keyword", "public"), t("punct", " "), t("name", "Node"), t("punct", "(\n    "), t("keyword", "long"), t("punct", " "), t("param", "id"), t("punct", ",\n    "), t("type", "String"), t("punct", " "), t("param", "name"), t("punct", "\n)")];
    expect(closed(sig)).toBe("Node(long, String)");
  });
  test("method type parameters and annotations go", () => {
    const sig = [t("annotation", "@Nullable"), t("punct", " "), t("keyword", "public"), t("punct", " <"), t("typeParam", "T"), t("punct", "> "), t("typeParam", "T"), t("punct", " "), t("name", "get"), t("punct", "("), t("keyword", "int"), t("punct", "... "), t("param", "i"), t("punct", ")")];
    expect(closed(sig)).toBe("T get(int...)");
  });
  test("Kotlin: names, colons and default arguments go; the return type stays", () => {
    const sig = [t("keyword", "suspend"), t("punct", " "), t("keyword", "fun"), t("punct", " "), t("name", "load"), t("punct", "("), t("param", "path"), t("punct", ": "), t("type", "String"), t("punct", ", "), t("param", "retries"), t("punct", ": "), t("type", "Int"), t("punct", " = "), t("literal", "3"), t("punct", "): "), t("type", "Bytes")];
    expect(closed(sig, true)).toBe("suspend load(String, Int): Bytes");
  });
});
