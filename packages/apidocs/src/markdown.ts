/**
 * Markdown twins of the HTML pages: the same sections in the same order
 * (signature, description, parameters, returns, throws, notes, see also), with
 * links to the other Markdown files. Written for agents and plain-text readers.
 */
import { artifactLabel, ARTIFACTS_PAGE, BUILD_PAGES, buildPages, bytecodeLabel, classFiles } from "./build-data";
import { annotationLabel, type Theme } from "./theme";
import type { AdmonitionTone, Block, Inline, Member, Package, Param, Thrown, Token, Type } from "./model";
import { deprecatedGroups, guideEntries as guideEntriesForIndex, type IndexEntry, letterGroups, packageRows, typeRows } from "./index-data";
import { DEPRECATED_PAGE, exampleMember, INDEX_ALL_PAGE, PACKAGES_PAGE, TYPES_PAGE } from "./site";
import { fragment, type GuideEntry, guideCrumbs, guideNav, INDEX, isAbsolute, isThrowable, overviewGuide, packagePage, refLabel, relative, resolve, resolveRef, Site, tokenText, typePage } from "./site";
import { type SymbolKey, type SymbolMode, typeSymbolKey, withSym } from "./symbols";
import { NOTE_LABEL, sortedNotes } from "./components/declaration";
import { markdownDestination, safeUrl } from "./url";
import { ADMONITION_LABEL, blockText, memberOrigins, inlineText, memberGroups, memberTitle, summaryText, typeGroups, typeKindWord } from "./structure";

interface Md {
  theme?: Theme;
  site: Site;
  page: string;
  language: string;
  dest: typeof markdownDestination;
  /** The theme's symbol set; "none" writes exactly the text without symbols. */
  symbols: SymbolMode;
  /**
   * Writing a declaration line: one line a text search returns whole. A link to another page of the reference is
   * its label, since the label names the declaration and a search then matches the name with no path around it.
   */
  line?: boolean;
}

const dest = markdownDestination;

/** Above this many types, the overview names each package's types and leaves their summaries to the package pages. */
const OVERVIEW_TYPES = 32;

function esc(text: string): string {
  return text.replace(/([\\`*_[\]<>|])/g, "\\$1");
}

/** Prose on a declaration line: `US_ENGLISH` and `byte[]` match as written; the other escapes stay. */
function lineEsc(text: string): string {
  return esc(text).replace(/(?<=[\p{L}\p{N}])\\_(?=[\p{L}\p{N}])/gu, "_").replace(/\\\[\\\]/g, "[]");
}

function anchorTag(id: string): string {
  const escaped = id.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll("\r", "&#13;").replaceAll("\n", "&#10;");
  return `<a id="${escaped}"></a>`;
}

function codeSpan(text: string): string {
  const ticks = "`".repeat(Math.max(1, ...[...text.matchAll(/`+/g)].map(m => m[0].length + 1)));
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${ticks}${pad}${text}${pad}${ticks}`;
}

function fence(code: string, language: string | undefined): string {
  const ticks = "`".repeat(Math.max(3, ...[...code.matchAll(/`{3,}/g)].map(m => m[0].length + 1)));
  return `${ticks}${language ?? ""}\n${code}\n${ticks}`;
}

function inlines(md: Md, nodes: Inline[] | undefined): string {
  return (nodes ?? []).map(node => {
    switch (node.kind) {
      case "text": return md.line ? lineEsc(node.text) : esc(node.text);
      case "code": return codeSpan(node.text);
      case "emphasis": return `*${inlines(md, node.children)}*`;
      case "strong": return `**${inlines(md, node.children)}**`;
      case "break": return md.line ? " " : "  \n";
      case "raw": return md.line ? lineEsc(node.text) : esc(node.text);
      case "strikethrough": return `~~${inlines(md, node.children)}~~`;
      case "check": return node.checked ? "[x] " : "[ ] ";
      case "image": {
        // An unsafe source keeps the alternative text, as the HTML page does.
        const src = resolve(md.site, md.page, ".md", undefined, node.src);
        return src ? `![${esc(node.alt)}](${md.dest(src)})` : esc(node.alt);
      }
      case "link": {
        const label = node.code
          ? codeSpan(plain(node.children))
          : inlines(md, node.children);
        const href = node.target ? resolveRef(md.site, md.page, ".md", node.target) : safeUrl(node.url);
        if (md.line && !(href && isAbsolute(href))) return label;
        return href ? `[${label}](${md.dest(href)})` : label;
      }
    }
  }).join("");
}

function plain(nodes: Inline[] | undefined): string {
  return (nodes ?? []).map(n => (n.kind === "text" || n.kind === "code" || n.kind === "raw" ? n.text : n.kind === "break" ? " " : n.kind === "image" ? n.alt : n.kind === "check" ? "" : plain(n.children))).join("");
}

function blocks(md: Md, nodes: Block[] | undefined, depth = 3): string {
  return (nodes ?? []).map(node => block(md, node, depth)).filter(Boolean).join("\n\n");
}

function block(md: Md, node: Block, depth: number): string {
  switch (node.kind) {
    case "paragraph": return inlines(md, node.children);
    case "heading": return `${"#".repeat(Math.min(6, Math.max(2, node.level) + depth - 2))} ${inlines(md, node.children)}`;
    case "code": return fence(node.text, node.language ?? md.language);
    case "diagram": return fence(node.source, node.language);
    case "raw": return esc(node.text);
    case "quote": return blocks(md, node.children, depth).split("\n").map(l => `> ${l}`).join("\n");
    case "admonition": {
      // GitHub's alert syntax for the five general tones; a bold label for the API note kinds.
      const alert = GITHUB_ALERT[node.tone];
      const title = node.title?.length ? `**${inlines(md, node.title)}**` : "";
      const label = title || (alert ? "" : `**${withSym(md.symbols, node.tone as SymbolKey, ADMONITION_LABEL[node.tone])}**`);
      const text = [label, blocks(md, node.children, depth)].filter(Boolean).join("\n\n");
      return (alert ? `[!${alert}]\n${text}` : text).split("\n").map(l => (l ? `> ${l}` : ">")).join("\n");
    }
    case "list": return (node.items ?? []).map((item, i) => {
      const bullet = node.ordered ? `${i + 1}. ` : "- ";
      return bullet + blocks(md, item, depth).split("\n").join("\n" + " ".repeat(bullet.length));
    }).join("\n");
    case "table": {
      const cell = (b: Block[]) => blocks(md, b, depth).replace(/\n+/g, " ").replace(/\|/g, "\\|");
      const head = node.head?.[0] ?? (node.rows?.[0]?.map(() => []) ?? []);
      const lines = [`| ${head.map(cell).join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`];
      for (const row of node.rows ?? []) lines.push(`| ${row.map(cell).join(" | ")} |`);
      const caption = node.caption?.length ? `${inlines(md, node.caption)}\n\n` : "";
      return caption + lines.join("\n");
    }
  }
}

const GITHUB_ALERT: Partial<Record<AdmonitionTone, string>> = {
  note: "NOTE", tip: "TIP", important: "IMPORTANT", warning: "WARNING", caution: "CAUTION",
};

function tokens(md: Md, list: Token[] | undefined): string {
  if (md.line) return list?.length ? codeSpan(tokenText(list)) : "";
  // Type names link inside code spans as separate spans: [`List`](..)`<`[`String`](..)`>`.
  const parts: string[] = [];
  let buffer = "";
  for (const token of list ?? []) {
    const href = token.kind === "type" || token.kind === "annotation" ? resolve(md.site, md.page, ".md", token.ref, token.url) : undefined;
    if (href) {
      if (buffer) parts.push(codeSpan(buffer));
      buffer = "";
      parts.push(`[${codeSpan(token.text)}](${md.dest(href)})`);
    } else {
      buffer += token.text;
    }
  }
  if (buffer) parts.push(codeSpan(buffer));
  return parts.join("");
}

function signature(md: Md, list: Token[], annotations?: Token[][]): string {
  const lines = [...(annotations ?? []).map(tokenText), tokenText(list)];
  return fence(lines.join("\n"), md.language);
}

function nullness(n: string | undefined, source?: string): string {
  const label = n === "nullable" ? "nullable" : n === "nonNull" ? "non-null" : "";
  return label ? ` (${label}${source ? `, implied by ${esc(source)}` : ""})` : "";
}

function annotationLabels(md: Md, annotations?: Token[][]): string {
  return (annotations ?? []).flatMap(tokens => {
    const label = annotationLabel(md.theme, tokens[0]);
    return label ? [esc(label)] : [];
  }).join(", ");
}

function annotationFacts(md: Md, annotations?: Token[][]): string {
  const labels = annotationLabels(md, annotations);
  return labels ? `Annotation contracts include ${labels}.` : "";
}

function annotationNote(md: Md, annotations?: Token[][]): string {
  const labels = annotationLabels(md, annotations);
  return labels ? ` (${labels})` : "";
}

function paramList(md: Md, title: string, params: Param[] | undefined): string {
  if (!params?.length) return "";
  return `**${title}**\n\n` + params.map(p =>
    `- ${codeSpan(p.name)}${p.type.length ? ` ${tokens(md, p.type)}` : ""}${p.defaultValue ? ` = ${codeSpan(p.defaultValue)}` : ""}${nullness(p.nullness, p.nullnessSource)}${annotationNote(md, p.annotations)}: ${oneLine(md, p.doc)}`).join("\n");
}

function oneLine(md: Md, doc: Block[] | undefined): string {
  const text = blocks(md, doc, 4);
  return text ? text.replace(/\n\n/g, " ") : "No description.";
}

function throwsList(md: Md, list: Thrown[] | undefined): string {
  if (!list?.length) return "";
  return `**${withSym(md.symbols, "throws", "Throws")}**\n\n` + list.map(t => `- ${tokens(md, t.type)}${t.declared ? "" : " (unchecked)"}: ${oneLine(md, t.doc)}`).join("\n");
}

function notes(md: Md, list: import("./model").Note[] | undefined): string {
  return sortedNotes(list).map(note => {
    const body = blocks(md, note.body, 4).split("\n").map(l => `> ${l}`).join("\n");
    return `> **${withSym(md.symbols, note.kind, NOTE_LABEL[note.kind])}**\n>\n${body}`;
  }).join("\n\n");
}

function see(md: Md, list: Inline[][] | undefined): string {
  if (!list?.length) return "";
  return "**See also**\n\n" + list.map(entry => `- ${inlines(md, entry)}`).join("\n");
}

function deprecation(md: Md, d: import("./model").Deprecation | undefined): string {
  if (!d) return "";
  const title = d.forRemoval ? "Deprecated for removal" : "Deprecated";
  const since = d.since ? ` since ${d.since}` : "";
  const body = blocks(md, d.doc, 4);
  return `> **${withSym(md.symbols, "deprecated", `${title}${since}`)}.**${body ? `\n>\n> ${body.replace(/\n/g, "\n> ")}` : ""}`;
}

function join(parts: string[]): string {
  return parts.filter(p => p && p.trim()).join("\n\n") + "\n";
}

export function indexMarkdown(site: Site, symbols: SymbolMode = "utf", dest = markdownDestination, theme?: Theme): string {
  const md: Md = { site, page: INDEX, language: site.language, symbols, dest, theme };
  const m = site.model.module;
  const overview = overviewGuide(site);
  // An overview guide is the overview's text, as on the HTML page; the package lists follow when there are any.
  const parts = overview
    ? [guideMarkdown(site, overview, symbols, dest).trimEnd()]
    : [`# ${withSym(symbols, "module", `${m.name}${m.version ? ` ${m.version}` : ""}`)}`, location(md, []), m.doc ? blocks(md, m.doc.body) : `${site.packages.length === 0 && site.guides.length > 0 ? "Documentation" : "API reference"} for ${esc(m.name)}.`];
  if (m.annotations?.length) parts.push(signature(md, [], m.annotations), annotationFacts(md, m.annotations));
  if (site.guides.length && !overview) parts.push(guideListMarkdown(site, INDEX, dest));
  const build = buildPages(site.model);
  if (build.length) parts.push("## Build information\n\n" + build.map(page =>
    `- [${BUILD_PAGES[page]}](${dest(relative(INDEX, page, ".md"))})`).join("\n"));
  if (!site.packages.length && site.guides.length) return join(parts);
  parts.push("## Packages\n\n" + site.packages.map(pkg =>
    `- [${codeSpan(pkg.name)}](${dest(relative(INDEX, packagePage(pkg), ".md"))}): ${esc(summaryText(pkg.doc)) || "No description."}`).join("\n"));
  // A large module names each package's types on one line; their summaries are on the package pages and in llms.txt.
  const compact = site.types.size > OVERVIEW_TYPES;
  for (const pkg of site.packages) {
    parts.push(`## Types in ${codeSpan(pkg.name)}\n\n` + (compact
      ? (pkg.types ?? []).map(type => codeSpan(type.name)).join(", ")
      : (pkg.types ?? []).map(type =>
        `- [${codeSpan(type.name)}](${dest(relative(INDEX, typePage(pkg, type), ".md"))}) (${typeKindWord(type)}): ${esc(summaryText(type.doc)) || "No description."}`).join("\n")));
  }
  return join(parts);
}

export function packageMarkdown(site: Site, pkg: Package, symbols: SymbolMode = "utf", dest = markdownDestination, theme?: Theme): string {
  const page = packagePage(pkg);
  const md: Md = { site, page, language: site.language, symbols, dest, theme };
  const facts = [`Package in ${esc(site.model.module.name)}.`];
  if (pkg.since) facts.push(`Since ${esc(pkg.since)}.`);
  if (pkg.nullMarked) facts.push("Reference types generally default to non-null in this null-marked scope.");
  const parts = [`# ${withSym(symbols, "package", pkg.name)}`, location(md, [{ label: site.model.module.name, page: INDEX }]), facts.join(" "), pkg.annotations?.length ? signature(md, [], pkg.annotations) : "", annotationFacts(md, pkg.annotations), deprecation(md, pkg.deprecated), blocks(md, pkg.doc?.body), notes(md, pkg.doc?.notes), see(md, pkg.doc?.see)];
  for (const group of typeGroups((pkg.types ?? []).filter(t => !t.enclosing))) {
    parts.push(`## ${group.title}\n\n` + group.types.map(type =>
      `- [${codeSpan(type.name)}](${dest(relative(page, typePage(pkg, type), ".md"))}): ${esc(summaryText(type.doc)) || "No description."}`).join("\n"));
  }
  if (pkg.typeAliases?.length) {
    parts.push("## Type aliases");
    for (const alias of pkg.typeAliases) {
      parts.push([`### ${esc(alias.name)}`, signature(md, alias.signature), deprecation(md, alias.deprecated), blocks(md, alias.doc?.body, 4)].filter(Boolean).join("\n\n"));
    }
  }
  for (const [title, members] of [["Functions", pkg.functions], ["Properties", pkg.properties]] as const) {
    if (!members?.length) continue;
    parts.push(`## ${title}`);
    for (const member of members) parts.push(memberMarkdown(md, member));
  }
  if (!pkg.types?.length && !pkg.functions?.length && !pkg.properties?.length && !pkg.typeAliases?.length) {
    parts.push("This package declares nothing public.");
  }
  return join(parts);
}

/** Short, bounded discovery cues from the same contracts as the full declarations. */
export function contractRows(type: Type, format: "plain" | "markdown" = "plain", dest = markdownDestination): string[] {
  function row(label: string, facts: string, anchor?: string): string {
    const text = (label + ": " + facts).replace(/\s+/g, " ").trim().slice(0, 220);
    if (format === "plain") return text;
    if (!anchor) return esc(text);
    const title = label.replace(/\s+/g, " ").trim().slice(0, 220);
    return `[${codeSpan(title)}](${dest("#" + fragment(anchor))})${esc(text.slice(title.length))}`;
  }
  const rows = (type.components ?? []).slice(0, 8).map(p => row(p.name, blockText(p.doc)));
  const members = [...(type.members ?? [])].sort((a, b) => Number(!!b.source) - Number(!!a.source));
  for (const m of members) {
    if (rows.length >= 8) break;
    if (m.implicit) continue;
    const summary = summaryText(m.doc);
    const returns = blockText(m.returns?.doc);
    const facts = [
      m.deprecated && ("Deprecated. " + blockText(m.deprecated.doc)),
      summary,
      returns && returns !== summary && ("Returns: " + returns),
      ...(m.throws ?? []).map(t => "Throws: " + tokenText(t.type) + (t.doc?.length ? " - " + blockText(t.doc) : "")),
    ].filter(Boolean);
    if (facts.length) rows.push(row(memberTitle(m), facts.join(" "), m.anchor));
  }
  return rows;
}

export function typeMarkdown(site: Site, type: Type, symbols: SymbolMode = "utf", dest = markdownDestination, theme?: Theme): string {
  const entry = site.types.get(type.id)!;
  const page = entry.page;
  const md: Md = { site, page, language: type.language, symbols, dest, theme };
  const facts = [`${capitalize(typeKindWord(type))} in [${codeSpan(entry.pkg.name)}](${dest(relative(page, packagePage(entry.pkg), ".md"))}).`];
  if (type.since) facts.push(`Since ${esc(type.since)}.`);
  if (type.nullMarked) facts.push("Reference types generally default to non-null in this null-marked scope.");
  if (type.enclosing) facts.push(`Nested in ${link(md, { id: type.enclosing })}.`);
  for (const { artifact, file } of classFiles(site, type)) {
    const href = relative(page, ARTIFACTS_PAGE, ".html") + "#" + encodeURIComponent(artifact.id);
    facts.push(`[${codeSpan(artifactLabel(artifact))}](${dest(href)}) · ${file.release ? `Java ${file.release} entry · ` : ""}${bytecodeLabel(file)}.`);
  }
  const crumbs = [{ label: site.model.module.name, page: INDEX }, { label: entry.pkg.name, page: packagePage(entry.pkg) }];
  const parts = [`# ${withSym(symbols, typeSymbolKey(type.kind, isThrowable(type)), type.name)}`, location(md, crumbs), facts.join(" "), annotationFacts(md, type.annotations), signature(md, type.signature, type.annotations)];
  if (type.ancestors?.length) {
    parts.push("Inheritance: " + [...type.ancestors].reverse().map(ref => link(md, ref)).join(" > ") + ` > ${codeSpan(type.name.split(".").pop()!)}`);
  }
  if (type.interfaces?.length) parts.push(`${type.kind === "interface" ? "Extends" : "Implements"}: ${type.interfaces.map(t => tokens(md, t)).join(", ")}`);
  if (type.permits?.length) parts.push(`Permitted subtypes: ${type.permits.map(r => link(md, r)).join(", ")}`);
  parts.push(deprecation(md, type.deprecated), blocks(md, type.doc?.body, 2));
  parts.push(paramList(md, "Record components", type.components));
  parts.push(paramList(md, "Type parameters", type.typeParams?.filter(p => p.doc?.length).map(p => ({ name: `<${p.name}>`, type: [], doc: p.doc }))));
  parts.push(notes(md, type.doc?.notes), see(md, type.doc?.see));
  if (entry.nested.length) {
    parts.push("## Nested types\n\n" + entry.nested.map(t =>
      `- [${codeSpan(t.name)}](${dest(relative(page, typePage(entry.pkg, t), ".md"))}) (${typeKindWord(t)}): ${esc(summaryText(t.doc)) || "No description."}`).join("\n"));
  }
  for (const group of memberGroups(type)) {
    parts.push(`## ${group.title}`);
    for (const member of group.members) parts.push(memberMarkdown(md, member));
  }
  if (type.inherited?.length) {
    parts.push("## Inherited members\n\n" + type.inherited.map(g =>
      `- From ${g.kind} ${link(md, g.from)}: ${(g.members ?? []).map(r => link(md, r)).join(", ")}`).join("\n"));
  }
  return join(parts);
}

/**
 * The text of blocks for a declaration line. Paragraphs, lists, quotes and notes join the line; a block that
 * cannot share a line, such as example code or a table, is collected in `kept` and follows the line.
 */
function lineText(md: Md, nodes: Block[] | undefined, kept: string[]): string {
  const squash = (text: string) => text.replace(/\s+/g, " ").trim();
  return (nodes ?? []).map(node => {
    switch (node.kind) {
      case "paragraph": case "heading": return squash(inlines(md, node.children));
      case "raw": return squash(lineEsc(node.text));
      case "quote": return lineText(md, node.children, kept);
      case "list": return (node.items ?? []).map(item => lineText(md, item, kept)).filter(Boolean).join("; ");
      case "admonition": {
        const label = node.title?.length ? squash(inlines(md, node.title)) : ADMONITION_LABEL[node.tone];
        return [label + ":", lineText(md, node.children, kept)].join(" ");
      }
      default:
        kept.push(block({ ...md, line: false }, node, 4));
        return "";
    }
  }).filter(Boolean).join(" ");
}

/**
 * One member under its heading: a line with the anchor, signature, version, first sentence and the address to cite,
 * then a line per sentence of the rest (deprecation, description, documented parameters, result and exceptions, notes).
 * A text search for the declaration or its summary returns the whole lead line. Undocumented parameters are left to
 * the signature.
 */
function memberMarkdown(page: Md, member: Member): string {
  const md: Md = { ...page, line: true };
  const kept: string[] = [];
  const text = (doc: Block[] | undefined) => lineText(md, doc, kept);
  const sentence = (value: string) => (!value || /[.!?:]$/.test(value) ? value : value + ".");
  const facts = (title: string, entries: string[]) => (entries.length ? `${title}: ${entries.join(" ")}` : "");
  const typed = (type: Token[] | undefined) => (type?.length ? ` ${tokens(md, type)}` : "");
  const signatureLine = [...(member.annotations ?? []).map(tokenText), tokenText(member.signature)].join(" ").replace(/\s+/g, " ").trim();
  const deprecated = member.deprecated;
  // The anchor, the declaration, its first sentence and the address to cite on one line, which a search for a word
  // of the summary returns whole; then a line per sentence, so a grep with lines of context (-A12, the habit agents
  // bring from Javadoc's pages) shows one member, not the dozen after it.
  const lead = [
    codeSpan(signatureLine) + ".",
    member.since ? `Since ${esc(member.since)}.` : "",
    member.implicit ? "Declared by the compiler." : "",
  ];
  const origins = memberOrigins(member);
  const { name, revision } = md.site.model.module;
  if (origins.length || revision) lead.push(codeSpan([name, revision, member.id].filter(Boolean).join(" · ")), ...origins.map(codeSpan));
  const rest = [
    deprecated ? sentence(`${deprecated.forRemoval ? "Deprecated for removal" : "Deprecated"}${deprecated.since ? ` since ${deprecated.since}` : ""}`) + " " + sentence(text(deprecated.doc)) : "",
    sentence(text(member.doc?.body)),
    annotationFacts(md, member.annotations),
    member.doc?.inheritedFrom ? `Description copied from ${link(md, member.doc.inheritedFrom)}.` : "",
    facts("Type parameters", (member.typeParams ?? []).filter(p => p.doc?.length || annotationLabels(md, p.annotations)).map(p => `${codeSpan(`<${p.name}>`)}${annotationNote(md, p.annotations)}${p.doc?.length ? `: ${sentence(text(p.doc))}` : "."}`)),
    member.receiver?.doc?.length ? `Receiver${typed(member.receiver.type)}${nullness(member.receiver.nullness)}: ${sentence(text(member.receiver.doc))}` : "",
    facts("Parameters", (member.params ?? []).filter(p => p.doc?.length || p.nullnessSource || annotationLabels(md, p.annotations)).map(p =>
      `${codeSpan(p.name)}${typed(p.type)}${p.defaultValue ? ` = ${codeSpan(p.defaultValue)}` : ""}${nullness(p.nullness, p.nullnessSource)}${annotationNote(md, p.annotations)}${p.doc?.length ? `: ${sentence(text(p.doc))}` : "."}`)),
    member.returns && (member.returns.doc?.length || member.returns.nullnessSource)
      ? `Returns${typed(member.returns.type)}${nullness(member.returns.nullness, member.returns.nullnessSource)}${member.returns.doc?.length ? `: ${sentence(text(member.returns.doc))}` : "."}` : "",
    (member.kind === "field" || member.kind === "property") && member.constant ? `Constant value: ${codeSpan(member.constant)}.` : "",
    member.nullnessSource ? `Value${nullness(member.nullness, member.nullnessSource)}.` : "",
    member.defaultValue ? `Default: ${codeSpan(member.defaultValue)}.` : "",
    // An exception outside the throws clause is named even without a description: the signature does not show it.
    facts("Throws", (member.throws ?? []).filter(t => t.doc?.length || !t.declared).map(t =>
      `${tokens(md, t.type)}${t.declared ? "" : " (unchecked)"}${t.doc?.length ? ": " + sentence(text(t.doc)) : "."}`)),
    ...sortedNotes(member.doc?.notes).map(note => `${NOTE_LABEL[note.kind]}: ${sentence(text(note.body))}`),
    member.overrides ? `Overrides ${link(md, member.overrides)}.` : "",
    member.doc?.see?.length ? `See also: ${member.doc.see.map(entry => inlines(md, entry).replace(/\s+/g, " ").trim()).join(", ")}.` : "",
  ];
  const keep = (list: string[]) => list.filter(part => part && part.trim());
  const [first, ...more] = sentenceLines(keep(rest).join(" ")).split("\n").filter(Boolean);
  const cite = member.anchor ? `Cite: ${codeSpan(`${page.page}.html#${member.anchor}`)}` : "";
  const line = (member.anchor ? anchorTag(member.anchor) : "") + keep([...lead, first ?? "", cite]).join(" ") + more.map(s => "\n" + s).join("");
  return [`### ${lineEsc(memberTitle(member))}\n${line}`, ...kept].join("\n\n");
}

/** Text with a line break after each sentence that ends outside a code span, where the next starts a capital or code. */
function sentenceLines(text: string): string {
  let out = "";
  let code = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === "`") code = !code;
    if (!code && c === " " && /[.!?]/.test(text[i - 1] ?? "") && /[A-Z`]/.test(text[i + 1] ?? "")) out += "\n";
    else out += c;
  }
  return out;
}

function link(md: Md, ref: import("./model").Ref): string {
  const href = resolveRef(md.site, md.page, ".md", ref);
  const label = codeSpan(refLabel(md.site, ref));
  if (md.line) return label;
  return href ? `[${label}](${md.dest(href)})` : label;
}

function capitalize(s: string): string {
  return s[0]!.toUpperCase() + s.slice(1);
}

// ---- Guides.

/**
 * The line under a page's title that says where the page sits, for a reader that lands on it alone: links up
 * to the module overview and the package, then llms.txt, the index of every page. On the overview, llms.txt
 * and llms-full.txt.
 */
function location(md: Md, crumbs: { label: string; page?: string }[]): string {
  const root = relative(md.page, INDEX, "").slice(0, -INDEX.length);
  const up = crumbs.map(c => (c.page ? `[${esc(c.label)}](${md.dest(relative(md.page, c.page, ".md"))})` : esc(c.label))).join(" › ");
  const index = md.page === INDEX
    ? `Every page: [llms.txt](${md.dest(root + "llms.txt")}), or all in one file: [llms-full.txt](${md.dest(root + "llms-full.txt")})`
    : `Every page: [llms.txt](${md.dest(root + "llms.txt")})`;
  return up ? `${up} · ${index}` : index;
}

/** The guides as a Markdown list from a page, grouped as the navigator groups them. */
function guideListMarkdown(site: Site, page: string, dest: typeof markdownDestination): string {
  const lines = ["## Guides"];
  for (const group of guideNav(site, page).groups) {
    lines.push("", ...(group.title ? [`### ${esc(group.title)}`, ""] : []));
    for (const guide of site.guides.filter(g => g.group === group.title)) {
      const summary = esc(inlineText(guide.guide.summary).replace(/\s+/g, " ").trim());
      lines.push(`- [${esc(guide.guide.title)}](${dest(relative(page, guide.page, ".md"))})${summary ? `: ${summary}` : ""}`);
    }
  }
  return lines.join("\n");
}

/** A guide's Markdown twin: the title, where it belongs, the summary, the body, then the previous and next guides. */
export function guideMarkdown(site: Site, entry: GuideEntry, symbols: SymbolMode = "utf", dest = markdownDestination): string {
  const md: Md = { site, page: entry.page, language: site.language, symbols, dest };
  const g = entry.guide;
  // The same trail as the HTML page's breadcrumbs, without the page itself.
  const crumbs = guideCrumbs(site, entry).slice(0, -1);
  const parts = [`# ${withSym(symbols, entry.page === INDEX ? "module" : "guide", esc(g.title))}`, location(md, crumbs), g.summary?.length ? `*${inlines(md, g.summary)}*` : "", blocks(md, g.body, 2)];
  const nav = guideNav(site, entry.page);
  const pager = [
    nav.prev ? `Previous: [${esc(nav.prev.title)}](${dest(nav.prev.href.replace(/\.html$/, ".md"))})` : "",
    nav.next ? `Next: [${esc(nav.next.title)}](${dest(nav.next.href.replace(/\.html$/, ".md"))})` : "",
  ].filter(Boolean);
  if (pager.length) parts.push("---", pager.join("  \n"));
  return join(parts);
}

// ---- Index pages (src/indexes.tsx): the same lists as their HTML twins.

function indexMd(site: Site, page: string, symbols: SymbolMode): Md {
  return { site, page, language: site.language, symbols, dest };
}

function entryLine(md: Md, entry: IndexEntry, qualified = false): string {
  const href = entry.page ? relative(md.page, entry.page, ".md") : resolve(md.site, md.page, ".md", entry.id);
  // A declaration's name is code; a guide's title is prose, escaped like any other text.
  const title = qualified ? entry.lookup?.name ?? entry.type?.name ?? entry.name : entry.name;
  const where = qualified ? entry.lookup?.kind ?? entry.where : entry.where;
  const name = entry.page?.startsWith("guides/") ? esc(title) : codeSpan(title);
  const label = href ? `[${name}](${dest(href)})` : name;
  const removal = entry.deprecation ? (entry.deprecation.forRemoval ? " (deprecated for removal)" : " (deprecated)") : "";
  const summary = entry.summary?.length ? `: ${inlines(md, entry.summary)}` : "";
  return `- ${label}, ${esc(where)}${removal}${summary}`;
}

/**
 * A declaration in the A to Z index, as an agent looks one up: its qualified name, the start of its summary, and the
 * address to cite, the HTML page and anchor as they are written. One short line, so a search for a name returns
 * little more than where to read it.
 */
function lookupLine(md: Md, entry: IndexEntry): string {
  if (entry.page?.startsWith("guides/")) return entryLine(md, entry, true);
  const cite = entry.page ? `${entry.page}.html` : resolve(md.site, INDEX_ALL_PAGE, ".html", entry.id);
  const name = entry.lookup?.name ?? entry.type?.name ?? entry.name;
  const removal = entry.deprecation ? (entry.deprecation.forRemoval ? " (deprecated for removal)" : " (deprecated)") : "";
  const words = inlineText(entry.summary).replace(/\s+/g, " ").trim();
  const summary = words.length > 80 ? words.slice(0, words.lastIndexOf(" ", 79)) + "…" : words;
  return `- ${codeSpan(name)}${removal}${summary ? ` — ${esc(summary)}` : ""}${cite ? ` — ${cite}` : ""}`;
}

export function packagesIndexMarkdown(site: Site, symbols: SymbolMode = "utf"): string {
  const md = indexMd(site, PACKAGES_PAGE, symbols);
  const lines = packageRows(site).map(({ pkg, counts }) =>
    `- [${codeSpan(pkg.name || "(default package)")}](${dest(relative(PACKAGES_PAGE, packagePage(pkg), ".md"))}) (${counts.map(c => `${c.count} ${c.word}`).join(", ") || "no types"})${pkg.doc?.summary?.length ? `: ${inlines(md, pkg.doc.summary)}` : ""}`);
  return join([`# Packages`, `Every package of ${esc(site.model.module.name)}.`, lines.join("\n")]);
}

export function typesIndexMarkdown(site: Site, symbols: SymbolMode = "utf"): string {
  const md = indexMd(site, TYPES_PAGE, symbols);
  return join([`# All types`, `Every type of ${esc(site.model.module.name)}, nested ones too, by name.`, typeRows(site).map(e => entryLine(md, e)).join("\n")]);
}

export function indexAllMarkdown(site: Site, symbols: SymbolMode = "utf"): string {
  const md = indexMd(site, INDEX_ALL_PAGE, symbols);
  const parts = [`# Index`, `Every declaration of ${esc(site.model.module.name)}, from A to Z.`];
  const guides = guideEntriesForIndex(site);
  if (guides.length) parts.push(`## Guides\n\n${guides.map(e => entryLine(md, e)).join("\n")}`);
  for (const group of letterGroups(site)) parts.push(`## ${group.letter}\n\n${group.entries.map(e => lookupLine(md, e)).join("\n")}`);
  return join(parts);
}

/**
 * The A to Z index in parts, for a reader that fetches whole files: index-all.md names one file per first letter
 * (index-all/E.md for encodeHex), each a few kilobytes of lookup lines, so a lookup costs a letter's file rather than
 * the whole index. Returns the directory and the files by path.
 */
export function indexAllParts(site: Site, symbols: SymbolMode = "utf"): { directory: string; files: Record<string, string> } {
  const md = indexMd(site, INDEX_ALL_PAGE, symbols);
  const files: Record<string, string> = {};
  const lines: string[] = [];
  for (const group of letterGroups(site)) {
    const name = /^[A-Za-z]$/.test(group.letter) ? group.letter.toUpperCase() : "other";
    const page = `${INDEX_ALL_PAGE}/${name}`;
    const letterMd = { ...md, page };
    files[page] = join([`# Index: ${group.letter}`, `Declarations of ${esc(site.model.module.name)} named with ${esc(group.letter)}, each with the address to cite.`,
      group.entries.map(e => lookupLine(letterMd, e)).join("\n")]);
    lines.push(`- [${esc(group.letter)}](${dest(relative(INDEX_ALL_PAGE, page, ".md"))}): ${group.entries.length} declaration${group.entries.length === 1 ? "" : "s"}`);
  }
  const guides = guideEntriesForIndex(site);
  const example = exampleMember(site);
  const parts = [`# Index`, `Every declaration of ${esc(site.model.module.name)}, from A to Z, one file per first letter: a member's file is its name's first letter${example ? ` (${esc(example.name)} is in ${example.letter})` : ""}. Each line gives the declaration, its summary, and the address to cite.`];
  if (guides.length) parts.push(`## Guides\n\n${guides.map(e => entryLine(md, e)).join("\n")}`);
  parts.push(lines.join("\n"));
  return { directory: join(parts), files };
}

export function deprecatedIndexMarkdown(site: Site, symbols: SymbolMode = "utf"): string {
  const md = indexMd(site, DEPRECATED_PAGE, symbols);
  const parts = [`# Deprecated`, `Everything deprecated in ${esc(site.model.module.name)}; what will be removed comes first.`];
  for (const group of deprecatedGroups(site)) {
    parts.push(`## ${group.title}\n\n` + group.entries.map(e => {
      const text = blocks(md, e.deprecation?.doc, 4).replace(/\n+/g, " ");
      return entryLine({ ...md }, { ...e, summary: undefined }) + (e.deprecation?.since ? ` Since ${esc(e.deprecation.since)}.` : "") + (text ? ` ${text}` : "");
    }).join("\n"));
  }
  return join(parts);
}

// ---- Frontmatter and the not-found page.

/** What a Markdown twin's frontmatter says about its page. */
export interface TwinMeta {
  title: string;
  description?: string;
  /** module, package, a type's kind word (class, interface, ...), guide, index or notfound. */
  kind: string;
  /** The declaration's or guide's stable id. */
  id?: string;
}

/**
 * A twin's YAML frontmatter: title, description, kind, id, module, version and, when the site's address is known,
 * the HTML page's canonical URL. Every value is a double-quoted YAML string (JSON's escaping is YAML's).
 */
export function frontmatter(site: Site, meta: TwinMeta, canonical?: string): string {
  const m = site.model.module;
  const fields: [string, string | undefined][] = [
    ["title", meta.title], ["description", meta.description || undefined], ["kind", meta.kind], ["id", meta.id],
    ["module", m.name], ["version", m.version], ["canonical", canonical],
  ];
  // Angle brackets and ampersands as \u escapes (YAML reads them as JSON does), so a reader that shows frontmatter as
  // text, and one that renders it as Markdown, gets no markup from a title.
  const value = (v: string) => JSON.stringify(v).replace(/[<>&]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  return `---\n${fields.filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${k}: ${value(v!)}`).join("\n")}\n---\n\n`;
}

/** A twin without its frontmatter: what llms-full.txt joins, and what "copy as Markdown" copies. */
export function stripFrontmatter(md: string): string {
  return md.replace(/^---\n[\s\S]*?\n---\n\n?/, "");
}

const flat = (text: string) => text.replace(/\s+/g, " ").trim();

/** The overview's frontmatter. */
export function moduleTwin(site: Site): TwinMeta {
  const m = site.model.module;
  const overview = overviewGuide(site);
  return { title: overview?.guide.title ?? m.name, description: summaryText(m.doc) || flat(inlineText(overview?.guide.summary)) || undefined, kind: "module", id: overview?.guide.id };
}

export function packageTwin(pkg: Package): TwinMeta {
  return { title: pkg.name || "(default package)", description: summaryText(pkg.doc), kind: "package", id: pkg.id };
}

export function typeTwin(type: Type): TwinMeta {
  return { title: type.name, description: summaryText(type.doc), kind: typeKindWord(type), id: type.id };
}

export function guideTwin(entry: GuideEntry): TwinMeta {
  return { title: entry.guide.title, description: flat(inlineText(entry.guide.summary)), kind: "guide", id: entry.guide.id };
}

export function indexTwin(title: string, description: string): TwinMeta {
  return { title, description, kind: "index" };
}

/** The page path of the not-found page (404.html, 404.md). It is not linked from anywhere and not in llms.txt or the sitemap. */
export const NOT_FOUND = "404";

/**
 * The not-found page as Markdown. `root` is where the site's files are: the site's absolute URL when known (a host
 * serves 404.md for a missing path at any depth), a base path, or "" for links relative to the site's root.
 */
export function notFoundMarkdown(site: Site, root: string, indexes: { page: string; label: string }[]): string {
  const name = esc(site.model.module.name);
  const lines = [
    "# Not found",
    `There is no such page in ${name}. Start at the [overview](${root}index.md), or read [llms.txt](${root}llms.txt), which lists every page as Markdown.`,
  ];
  if (indexes.length) lines.push(indexes.map(entry => `- [${esc(entry.label)}](${root}${entry.page}.md)`).join("\n"));
  return join(lines);
}
