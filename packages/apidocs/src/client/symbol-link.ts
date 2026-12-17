/**
 * A symbol's link, as "copy link" puts it on the clipboard: an ordinary link to the symbol's documentation that also
 * says, precisely, which declaration it is. Pasted into a document or a chat it is the link; pasted into an editor
 * that knows the format, it can become a reference to the symbol with its import.
 *
 * The clipboard holds two forms of one link:
 *
 * - text/plain: the page's URL, with the member's fragment for a member. Absolute: the page's canonical address when
 *   the site has one, else the address it was read at.
 * - text/html: one anchor to that URL, named by the symbol, whose data attributes identify it:
 *   `data-apidocs-symbol` (this format's version, "apidocs-symbol/1"), `data-kind` (package, type or member),
 *   `data-name` (the qualified name: p.Outer.Inner, or for a member its owner's with `#` and its anchor,
 *   p.Outer.Inner#parse(java.lang.String)), `data-member` (a member's simple name), `data-id` (the model's stable
 *   id, for a member its owner's), `data-package`, `data-language` (java or kotlin), `data-module` and
 *   `data-version`. Absent values are left out.
 *
 * The editor side (the VS Code extension and the Elide LSP) is not settled yet: this is the proposal it starts from.
 */

export const SYMBOL_LINK_FORMAT = "apidocs-symbol/1";

export interface SymbolLink {
  /** The absolute URL of the symbol's documentation. */
  url: string;
  kind: "package" | "type" | "member";
  /** The qualified name: a package's or type's, or for a member its owner's, `#` and the member's anchor. */
  name: string;
  /** A member's simple name. */
  member?: string | undefined;
  /** The model's stable id of the page's package or type. */
  id?: string | undefined;
  package?: string | undefined;
  language?: string | undefined;
  module?: string | undefined;
  version?: string | undefined;
}

const escape = (text: string) => text.replace(/[&<>"]/g, c => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[c]};`);

/** The link's label: a member's name, or the qualified name. */
export function symbolLabel(link: SymbolLink): string {
  return link.kind === "member" && link.member ? link.member : link.name;
}

/** The link as the text/html clipboard form. */
export function symbolLinkHtml(link: SymbolLink): string {
  const attrs: [string, string | undefined][] = [
    ["href", link.url],
    ["data-apidocs-symbol", SYMBOL_LINK_FORMAT],
    ["data-kind", link.kind],
    ["data-name", link.name],
    ["data-member", link.member],
    ["data-id", link.id],
    ["data-package", link.package],
    ["data-language", link.language],
    ["data-module", link.module],
    ["data-version", link.version],
  ];
  const rendered = attrs.filter(([, value]) => value).map(([key, value]) => ` ${key}="${escape(value!)}"`).join("");
  return `<a${rendered}>${escape(symbolLabel(link))}</a>`;
}

/** Reads the HTML form back, as an editor would: undefined when it is not a symbol link of a known version. */
export function parseSymbolLink(html: string): SymbolLink | undefined {
  const tag = /<a\s([^>]*)>/i.exec(html)?.[1];
  if (!tag) return undefined;
  const attrs = new Map<string, string>();
  for (const [, key, value] of tag.matchAll(/([\w-]+)="([^"]*)"/g)) {
    attrs.set(key!.toLowerCase(), value!.replace(/&(amp|lt|gt|quot);/g, (_, name: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"' })[name]!));
  }
  const kind = attrs.get("data-kind");
  if (attrs.get("data-apidocs-symbol") !== SYMBOL_LINK_FORMAT || !attrs.get("href") || !attrs.get("data-name")) return undefined;
  if (kind !== "package" && kind !== "type" && kind !== "member") return undefined;
  return {
    url: attrs.get("href")!, kind, name: attrs.get("data-name")!, member: attrs.get("data-member"), id: attrs.get("data-id"),
    package: attrs.get("data-package"), language: attrs.get("data-language"), module: attrs.get("data-module"), version: attrs.get("data-version"),
  };
}

/** Reads the page's metadata: the symbol a page documents, or one of its members (by its header's `#` link). */
export function symbolLinkFor(doc: Document, memberLink?: HTMLAnchorElement): SymbolLink | undefined {
  const meta = (name: string) => doc.querySelector<HTMLMetaElement>(`meta[name="apidocs:${name}"]`)?.content || undefined;
  const pageKind = meta("kind");
  const owner = meta("name");
  if (!owner || (pageKind !== "type" && pageKind !== "package")) return undefined;
  const base = doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href || doc.location.href.replace(/#.*$/, "");
  const shared = { id: meta("id"), package: meta("package"), language: meta("language"), module: meta("module"), version: meta("version") };
  if (!memberLink) return { url: base, kind: pageKind, name: owner, ...shared };
  const anchor = memberLink.closest("header")?.id;
  const href = memberLink.getAttribute("href");
  if (!anchor || !href) return undefined;
  // The link's label names the member ("Link to parse"); a Kotlin anchor need not start with the name.
  const member = memberLink.getAttribute("aria-label")?.replace(/^Link to /, "") || (/^([^(<]+)/.exec(anchor)?.[1] ?? anchor);
  // The header's link names its own page; read against the canonical page, it is the canonical address too.
  return { url: new URL(href, base).href, kind: "member", name: `${owner}#${anchor}`, member, ...shared };
}

/** Puts the link on the clipboard in both forms, or the URL alone where rich clipboard writes are not allowed. */
export async function copySymbolLink(link: SymbolLink): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({
        "text/plain": new Blob([link.url], { type: "text/plain" }),
        "text/html": new Blob([symbolLinkHtml(link)], { type: "text/html" }),
      })]);
      return true;
    }
  } catch {
    /* fall through to plain text */
  }
  try {
    await navigator.clipboard.writeText(link.url);
    return true;
  } catch {
    return false;
  }
}
