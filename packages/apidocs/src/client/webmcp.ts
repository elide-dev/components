import { search, type Entry } from "./search";

type Tool = {
  name: string;
  description: string;
  inputSchema: object;
  annotations: { readOnlyHint: true };
  execute(input: Record<string, unknown>): Promise<object>;
};

interface Context {
  registerTool(tool: Tool, options: { signal: AbortSignal }): void;
}

/** The page owns registration. No component, persistent state or background fetch. */
export function installDocsTools(load: () => Promise<Entry[]>, root: string, signal?: AbortSignal) {
  const context = (document as Document & { modelContext?: Context }).modelContext;
  if (!context?.registerTool || signal?.aborted ||
      !document.querySelector('meta[name="apidocs:webmcp"][content="enabled"]')) return undefined;

  const lifetime = new AbortController();
  const stop = () => lifetime.abort();
  signal?.addEventListener("abort", stop, { once: true, signal: lifetime.signal });
  const base = new URL(root, location.href);
  const options = { signal: lifetime.signal };
  try {
    context.registerTool({
      name: "search_docs",
      description: "Search this documentation version for guides and API declarations by name.",
      inputSchema: {
        type: "object", required: ["query"], additionalProperties: false,
        properties: { query: { type: "string", minLength: 1, maxLength: 128 } },
      },
      async execute({ query }) {
        if (typeof query !== "string" || !query.trim() || query.length > 128) throw new Error("Invalid search query");
        const entries = await load();
        lifetime.signal.throwIfAborted();
        return { results: search(entries, query, 8).flatMap(([label, kind, path, context, summary]) => {
          const url = new URL(path, base);
          if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return [];
          return [{ label, kind, url: url.href, context, summary: summary.slice(0, 320) }];
        }) };
      },
      annotations: { readOnlyHint: true },
    }, options);
    context.registerTool({
      name: "get_docs_page",
      description: "Get the current documentation page title, version and links to available machine-readable formats.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      async execute() {
        lifetime.signal.throwIfAborted();
        const version = document.querySelector<HTMLMetaElement>('meta[name="apidocs:version"]')?.content;
        const formats = Array.from(document.querySelectorAll<HTMLLinkElement>(
          'link[rel="alternate"][type="text/markdown"], link[rel="alternate"][type="application/json"]',
        ), link => ({ title: link.title, url: link.href }));
        return { title: document.title, version, formats };
      },
      annotations: { readOnlyHint: true },
    }, options);
    return stop;
  } catch {
    // Roll back a partial registration (e.g. a host already owns a tool).
    stop();
    return undefined;
  }
}
