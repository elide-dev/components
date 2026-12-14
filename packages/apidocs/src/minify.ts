/**
 * A page's HTML at its fewest bytes, with what it says unchanged: the end tags HTML infers (a list item's before the
 * next one, a paragraph's before the next block), quotes an attribute value does not need, the
 * value of an empty attribute and the slash of a void element. Script contents and preformatted text are kept as
 * they are, and so are the line breaks lineOriented puts in block elements' opening tags: an agent reading the page
 * by lines still gets the head, the breadcrumbs and each declaration on lines of their own.
 */

/** Elements whose start ends a paragraph, per the HTML parsing rules for an omitted </p>. */
const ENDS_P = "address|article|aside|blockquote|details|dialog|div|dl|fieldset|figcaption|figure|footer|form|h[1-6]|header|hgroup|hr|main|menu|nav|ol|p|pre|search|section|table|ul";
/** Parents in which a paragraph may end without </p> when nothing follows it. */
const CLOSES_P = "address|article|aside|blockquote|body|dd|details|dialog|div|dt|fieldset|figcaption|figure|footer|form|header|li|main|nav|search|section|td|th";

const OMIT: [RegExp, string][] = [
  [/<\/li>(?=\s*(?:<li[\s>]|<\/(?:ul|ol|menu)>))/g, ""],
  [new RegExp(`</p>(?=\\s*(?:<(?:${ENDS_P})[\\s>]|</(?:${CLOSES_P})>))`, "g"), ""],
  [/<\/(dt|dd)>(?=\s*(?:<(?:dt|dd)[\s>]|<\/(?:dl|div)>))/g, ""],
  [/<\/(td|th)>(?=\s*(?:<(?:td|th)[\s>]|<\/tr>))/g, ""],
  [/<\/tr>(?=\s*(?:<tr[\s>]|<\/(?:tbody|thead|tfoot|table)>))/g, ""],
  [/<\/(thead|tbody)>(?=\s*(?:<(?:tbody|tfoot)[\s>]|<\/table>))/g, ""],
];

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

/** A start tag, its name and its attributes. */
const START = /<([a-zA-Z][\w-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)(\s*)(\/?)>/g;
const ATTRIBUTE = /(\s+)([^\s"'>\/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;

function tag(match: string, name: string, attributes: string, space: string, slash: string): string {
  const out = attributes.replace(ATTRIBUTE, (_all, gap: string, key: string, value?: string) => {
    if (value === undefined) return gap + key;
    const raw = value.startsWith('"') || value.startsWith("'") ? value.slice(1, -1) : value;
    // An empty value, or a data attribute's "true", which the pages' scripts test only for being there.
    if (raw === "" || (raw === "true" && key.startsWith("data-"))) return gap + key;
    // Unquoted where HTML allows it: no white space, quotes, =, <, >, or backtick. An id and an href keep their quotes:
    // agents look for a declaration's anchor as id="name(params)", the form Javadoc writes, and list a page's links
    // with grep -o 'href="[^"]*"'.
    return gap + key + "=" + (key !== "id" && key !== "href" && /^[^\s"'=<>`]+$/.test(raw) ? raw : `"${raw.replace(/"/g, "&quot;")}"`);
  });
  // A void element needs no closing slash. Where one stays (an SVG element's), the last value is quoted so the slash
  // is not read as part of it.
  if (slash && VOID.has(name.toLowerCase())) return `<${name}${out}${space.includes("\n") ? "\n" : ""}>`;
  if (slash) return match;
  return `<${name}${out}${space}>`;
}

export function minifyHtml(html: string): string {
  // Script contents and preformatted text are kept whole.
  return html.split(/(<script\b[^>]*>[\s\S]*?<\/script>|<pre\b[^>]*>[\s\S]*?<\/pre>)/).map((part, i) => {
    // In preformatted text only the tags change; a script keeps all but its own opening tag.
    if (i % 2) return part.startsWith("<pre") ? part.replace(START, tag) : part.replace(/^<script\b[^>]*>/, open => open.replace(START, tag));
    let out = part.replace(START, tag);
    for (const [pattern, replacement] of OMIT) out = out.replace(pattern, replacement);
    return out;
  }).join("");
}
