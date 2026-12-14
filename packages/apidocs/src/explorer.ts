import type { Member, Model, Type, TypeAlias } from "./model";
import { buildSite, INDEX, resolve, resolveToken, tokenText } from "./site";
import { memberTitle, summaryText } from "./structure";
import { rowView } from "./row";

/** Data for @elide-dev/components's SymbolOutline, ApiSymbolDetails and ApiChangeViewer.
 * Use the catalog's stable module key across versions. Paths are relative to
 * the module root unless a directory prefix is supplied. */
export function docletSymbols(model: Model, module = model.module.name, directory = "") {
  const site = buildSite(model);
  const revision = model.module.revision ?? model.module.version ?? "";
  const prefix = directory && !directory.endsWith("/") ? directory + "/" : directory;
  const path = (url?: string) => url && !/^(?:[a-z]+:|\/|#)/i.test(url) ? prefix + url : url;
  function symbol(item: Type | Member | TypeAlias, owner: string, kotlin: boolean) {
    const member = "anchor" in item;
    const pieces = member ? rowView(item.signature, { kotlin }) :
      item.signature.map(token => ({ token, hidden: false }));
    const annotations = "annotations" in item ? item.annotations ?? [] : [];
    return {
      id: JSON.stringify([module, item.id]), module, revision, owner,
      kind: "kind" in item ? item.kind : "typeAlias",
      signature: member ? memberTitle(item) : item.name,
      declaration: tokenText(item.signature).replace(/\s+/g, " ").trim(),
      richSignature: { tokens: pieces.map(({ token, hidden }) => ({
        kind: token.kind, text: token.text, hiddenInSummary: hidden,
        href: path(resolveToken(site, INDEX, ".html", token)),
      })) },
      href: path(resolve(site, INDEX, ".html", item.id)),
      markdownHref: path(resolve(site, INDEX, ".md", item.id)),
      annotations: annotations.map(tokens => ({ name: tokenText(tokens), origin: tokens[0]?.ref })),
      deprecated: !!item.deprecated,
      contracts: [summaryText(item.doc), ...(member ? [
        ...(item.params ?? []).map(p => p.nullness && [p.name, p.nullness, p.nullnessSource].filter(Boolean).join(" · ")),
        item.returns?.nullness && [item.returns.nullness, item.returns.nullnessSource].filter(Boolean).join(" · "),
      ] : [])].filter((v): v is string => !!v),
    };
  }
  // A module record keeps additions and removals visible even for an empty module.
  return [
    { id: JSON.stringify([module]), module, revision, owner: module, kind: "module",
      signature: module, href: prefix + "index.html", markdownHref: prefix + "index.md" },
    ...site.packages.flatMap(pkg => [
      ...(pkg.types ?? []).flatMap(type => [
        symbol(type, pkg.name, type.language === "kotlin"),
        ...(type.members ?? []).map(m => symbol(m, type.name, type.language === "kotlin")),
      ]),
      ...[...pkg.functions ?? [], ...pkg.properties ?? [], ...pkg.typeAliases ?? []].map(m => symbol(m, pkg.name, true)),
    ]),
  ];
}
