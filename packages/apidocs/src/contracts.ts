// Streamable member lookups for clients that need only one declaration or contract.
import type { Member, Type } from "./model";
import { INDEX, resolve, type Site, tokenText } from "./site";
import { blockText, qualifiedMemberTitle, summaryText } from "./structure";

export function declarationContracts(site: Site): string {
  const lines: string[] = [];
  function declaration(m: Member | Type, symbol: string) {
    const href = resolve(site, INDEX, ".html", m.id);
    if (!href) return;
    const summary = summaryText(m.doc);
    // Include short supplementary prose when the summary omits a condition or guarantee.
    const prose = blockText(m.doc?.body).replace(/\s+/g, " ").trim();
    const details = prose.startsWith(summary) ? prose.slice(summary.length).trim() : prose;
    return {
      symbol, href, name: m.name, kind: m.kind, signature: tokenText(m.signature),
      summary: summary || undefined, details: details && details.length <= 512 ? details : undefined,
      detailsOmitted: details.length > 512 || undefined,
      deprecated: m.deprecated && { since: m.deprecated.since, doc: blockText(m.deprecated.doc) || undefined },
    };
  }
  function add(m: Member, owner: string) {
    const header = declaration(m, qualifiedMemberTitle(m, owner));
    if (!header) return;
    lines.push(JSON.stringify({
      ...header,
      params: m.params?.length ? m.params.map(p => ({
        name: p.name, type: tokenText(p.type), doc: blockText(p.doc) || undefined,
      })) : undefined,
      returns: m.returns && { type: tokenText(m.returns.type), doc: blockText(m.returns.doc) || undefined },
      throws: m.throws?.length ? m.throws.map(t => ({
        type: tokenText(t.type), doc: blockText(t.doc) || undefined,
      })) : undefined,
      value: m.constant, defaultValue: m.defaultValue,
    }));
  }
  for (const pkg of site.packages) {
    for (const m of [...pkg.functions ?? [], ...pkg.properties ?? []]) add(m, pkg.name);
    for (const type of pkg.types ?? []) {
      const owner = [pkg.name, type.name].filter(Boolean).join(".");
      const header = declaration(type, owner);
      if (header) lines.push(JSON.stringify(header));
      for (const m of type.members ?? []) add(m, owner);
    }
  }
  return lines.length ? lines.join("\n") + "\n" : "";
}
