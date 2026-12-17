import { describe, expect, test } from "bun:test";
import { parseSymbolLink, SYMBOL_LINK_FORMAT, symbolLabel, symbolLinkHtml, type SymbolLink } from "../src/client/symbol-link";

describe("symbol links", () => {
  const member: SymbolLink = {
    url: "https://docs.example.com/api/com/example/geo/Shapes.html#parse(java.lang.String)",
    kind: "member",
    name: "com.example.geo.Shapes#parse(java.lang.String)",
    member: "parse",
    id: "com.example.geo.Shapes",
    package: "com.example.geo",
    language: "java",
    module: "geo",
    version: "1.2.0",
  };

  test("the HTML form is one link, named by the symbol, that says which declaration it is", () => {
    const html = symbolLinkHtml(member);
    expect(html).toStartWith(`<a href="${member.url}" data-apidocs-symbol="${SYMBOL_LINK_FORMAT}" data-kind="member"`);
    expect(html).toEndWith(">parse</a>");
    expect(parseSymbolLink(html)).toEqual(member);
  });

  test("absent values are left out, and text is escaped both ways", () => {
    const type: SymbolLink = { url: "https://x.test/a.html?b=1&c=2", kind: "type", name: 'p.Outer<"T">.Inner' };
    const html = symbolLinkHtml(type);
    expect(html).not.toContain("data-package");
    expect(html).toContain("&amp;c=2");
    expect(html).toContain("&lt;&quot;T&quot;&gt;");
    expect(parseSymbolLink(html)).toEqual({ ...type, member: undefined, id: undefined, package: undefined, language: undefined, module: undefined, version: undefined });
    expect(symbolLabel(type)).toBe(type.name);
  });

  test("a link of another format or version is not read as a symbol", () => {
    expect(parseSymbolLink('<a href="https://x.test/">x</a>')).toBeUndefined();
    expect(parseSymbolLink(symbolLinkHtml(member).replace(SYMBOL_LINK_FORMAT, "apidocs-symbol/2"))).toBeUndefined();
  });
});
