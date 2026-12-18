import { defineDocsCatalogSearch } from "@elide-dev/elements/docs-catalog-search";

type Row = [label: string, kind: string, href: string, module: string, owner: string, summary: string, details?: string];
declare const catalogSearch: Row[];

defineDocsCatalogSearch();
const search = document.querySelector("eld-docs-catalog-search")!;
search.entries = catalogSearch.map(([label, kind, href, module, owner, summary, details]) => ({
  label, kind, href, module, owner, summary, ...(details ? { details } : {}),
}));
