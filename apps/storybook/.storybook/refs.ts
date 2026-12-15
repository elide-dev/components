type Catalog = { title: string; url: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Values become public manager configuration. Pass only explicitly named fields. */
export function catalogRefs(raw?: string): Record<string, Catalog> {
  if (!raw?.trim()) return {};
  let entries: unknown;
  try {
    entries = JSON.parse(raw);
  } catch {
    throw new Error("ELIDE_STORYBOOK_REFS must be a JSON object of named Storybooks");
  }
  if (!isRecord(entries)) throw new Error("ELIDE_STORYBOOK_REFS must be an object");

  const refs: Record<string, Catalog> = {};
  for (const [id, entry] of Object.entries(entries)) {
    // Storybook lowercases IDs. MCP reserves "local" for this catalog.
    if (!/^[a-z][a-z0-9-]*$/.test(id) || id === "local" || id in refs) {
      throw new Error("Use a unique lowercase Storybook ID other than 'local' (letters, digits and hyphens)");
    }
    if (!isRecord(entry) || typeof entry["title"] !== "string" || !entry["title"].trim() ||
        /[<>]/.test(entry["title"]) || typeof entry["url"] !== "string" || !URL.canParse(entry["url"])) {
      throw new Error(`Storybook ${id} needs a plain-text title and an absolute URL`);
    }
    const url = new URL(entry["url"]);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
        url.username || url.password || /[?#]/.test(url.href)) {
      throw new Error(`Storybook ${id} needs a public HTTPS or local HTTP base URL without credentials, query or fragment`);
    }
    refs[id] = { title: entry["title"].trim(), url: url.href.replace(/\/+$/, "") };
  }
  return refs;
}
