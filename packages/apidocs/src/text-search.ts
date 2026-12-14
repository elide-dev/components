/**
 * Output shaped for text search. A reader with a shell does not browse a reference: it lists the directory and
 * runs `rg` or `grep` for words from its question, and what it reads is the matching line. A page serialized
 * as one line answers every match with the whole file.
 */

const BLOCKS = new Set(("body main nav header footer section aside search details summary div p ul ol li dl table tr " +
  "h1 h2 h3 h4 fieldset label meta link script style svg").split(" "));
// One whole tag at a time, attribute values included, so a "<" quoted inside a value is never taken for a tag.
// A script or style element is matched with its body, which stays as written.
const TAG = /<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<([a-zA-Z][^\s>/]*)((?:\s+[^\s"'=<>/]+(?:=(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;

/**
 * Ends the line inside the opening tag of each block element. White space between a tag name and its attributes
 * is never content, so layout, scripts and `<pre>` text are untouched. A classed `<code>` holds a highlighted
 * signature and a member's summary sentence sits in an attribute; each on a line of its own, a match on the row
 * stays short.
 */
export function lineOriented(html: string): string {
  return html.replace(TAG, (tag: string, raw: string | undefined, name: string = raw!, attributes = "") => {
    const breaks = BLOCKS.has(name) || (name === "code" && attributes.startsWith(" class=")) ||
      (name === "span" && /^ (class="member-brief"|data-(lead|brief|undocumented|elsewhere)\b)/.test(attributes));
    if (!breaks) return tag;
    const rest = tag.slice(name.length + 1);
    if (raw && !rest.startsWith(" ")) return tag;
    return "<" + name + "\n" + (rest.startsWith(" ") ? rest.slice(1) : rest);
  });
}

/**
 * The `.ignore` file of a site: copies of the pages that a recursive search should not answer from. ripgrep, ag
 * and fd skip them, and a named path still opens them. With Markdown twins the HTML pages are copies too, so a
 * search lists and matches each declaration once, in the lighter format, where each line states the HTML address.
 */
export function ignoreFile(files: Record<string, unknown>, twins: boolean): string {
  const bundles = ["api.json", "llms-full.txt", "contracts.ndjson"].filter(name => Object.hasOwn(files, name));
  // Precompressed copies (the runner's --precompress) are binary forms of the same files.
  const lines = [...bundles.map(name => "/" + name), "/assets/", ...(twins ? ["*.html"] : []), "*.br", "*.zst"];
  return "# Copies of the pages. Recursive search tools skip them; a named path still opens them.\n" + lines.join("\n") + "\n";
}
