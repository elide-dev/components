/** Groupings and text the HTML and Markdown pages share, so both have the same sections in the same order. */
import type { AdmonitionTone, Block, Doc, Heading, Inline, Member, Token, Type } from "./model";
import { isThrowable, tokenText } from "./site";

export interface TypeGroup {
  id: string;
  title: string;
  types: Type[];
}

export interface MemberGroup {
  id: string;
  title: string;
  members: Member[];
}

/** Types by category, in a fixed order. Exceptions are classes whose chain reaches Throwable. */
export function typeGroups(types: Type[]): TypeGroup[] {
  const groups: TypeGroup[] = [
    { id: "interfaces", title: "Interfaces", types: [] },
    { id: "classes", title: "Classes", types: [] },
    { id: "objects", title: "Objects", types: [] },
    { id: "records", title: "Records", types: [] },
    { id: "enums", title: "Enums", types: [] },
    { id: "exceptions", title: "Exceptions", types: [] },
    { id: "annotations", title: "Annotations", types: [] },
  ];
  const by = Object.fromEntries(groups.map(g => [g.id, g]));
  for (const type of types) {
    const id = type.kind === "class" && isThrowable(type) ? "exceptions"
      : type.kind === "class" ? "classes"
      : type.kind === "interface" ? "interfaces"
      : type.kind === "object" ? "objects"
      : type.kind === "record" ? "records"
      : type.kind === "enum" ? "enums"
      : "annotations";
    by[id]!.types.push(type);
  }
  return groups.filter(g => g.types.length > 0);
}

/** A type's members by kind, in a fixed order; declaration order inside each group. */
export function memberGroups(type: Type): MemberGroup[] {
  const groups: MemberGroup[] = [
    { id: "enum-constants", title: "Enum constants", members: [] },
    { id: "field-details", title: "Fields", members: [] },
    { id: "property-details", title: "Properties", members: [] },
    { id: "constructor-details", title: "Constructors", members: [] },
    { id: "element-details", title: "Elements", members: [] },
    { id: "method-details", title: "Methods", members: [] },
    { id: "function-details", title: "Functions", members: [] },
  ];
  const by: Record<Member["kind"], MemberGroup> = {
    enumConstant: groups[0]!, field: groups[1]!, property: groups[2]!, constructor: groups[3]!,
    annotationElement: groups[4]!, method: groups[5]!, function: groups[6]!,
  };
  for (const member of type.members ?? []) by[member.kind].members.push(member);
  for (const group of groups) group.members = overloadsTogether(group.members);
  return groups.filter(g => g.members.length > 0);
}

/** Members in their order, each name's overloads moved up to its first: a reader compares them side by side. */
export function overloadsTogether(members: Member[]): Member[] {
  const byName = new Map<string, Member[]>();
  for (const member of members) {
    const same = byName.get(member.name);
    if (same) same.push(member);
    else byName.set(member.name, [member]);
  }
  return [...byName.values()].flat();
}

export function inlineText(nodes: Inline[] | undefined): string {
  return (nodes ?? []).map(node => {
    switch (node.kind) {
      case "text":
      case "code": return node.text;
      case "raw": return node.text;
      case "break": return " ";
      case "image": return node.alt;
      case "check": return "";
      default: return inlineText(node.children);
    }
  }).join("");
}

export function blockText(nodes: Block[] | undefined): string {
  return (nodes ?? []).map(node => {
    switch (node.kind) {
      case "paragraph":
      case "heading": return inlineText(node.children);
      case "code":
      case "raw": return node.text;
      case "diagram": return [node.title, node.description].filter(Boolean).join(" ");
      case "quote": return blockText(node.children);
      case "admonition": return `${inlineText(node.title)} ${blockText(node.children)}`.trim();
      case "list": return (node.items ?? []).map(blockText).join(" ");
      case "table": return (node.rows ?? []).map(r => r.map(blockText).join(" ")).join(" ");
    }
  }).join(" ");
}

/** A declaration's summary sentence as plain text, or empty. */
export function summaryText(doc: Doc | undefined): string {
  return inlineText(doc?.summary).replace(/\s+/g, " ").trim();
}

const KOTLIN_MODIFIERS = [
  ["data", "D"], ["value", "V"], ["sealed", "S"], ["fun", "F"], ["companion", "C"],
  ["inner", "I"], ["abstract", "A"], ["open", "O"],
] as const;

/** Kotlin's specialized declaration names and their navigator badges, from the public model's modifiers. */
export function kotlinKind(type: Type): { name: string; letter: string } | undefined {
  if (type.language !== "kotlin") return;
  const modifiers = type.modifiers ?? [];
  if (type.kind === "enum") return { name: "enum class", letter: "Ec" };
  if (type.kind === "annotation") return { name: "annotation class", letter: "Ac" };
  for (const [modifier, initial] of KOTLIN_MODIFIERS) {
    if (modifiers.includes(modifier)) return { name: modifier + " " + type.kind, letter: initial + type.kind[0] };
  }
  return undefined;
}

/** The visible kind of a type: "class", "sealed interface", "exception", ... */
export function typeKindWord(type: Type): string {
  const sealed = (type.modifiers ?? []).includes("sealed") ? "sealed " : "";
  const abstract = type.kind === "class" && (type.modifiers ?? []).includes("abstract") ? "abstract " : "";
  if (type.kind === "class" && isThrowable(type)) return `${abstract}exception`;
  const specialized = kotlinKind(type);
  if (specialized) return specialized.name;
  if (type.kind === "annotation") return "annotation interface";
  return `${sealed}${abstract}${type.kind === "enum" ? "enum class" : type.kind}`;
}

/**
 * Tokens without annotations or type arguments, on one line: List<? extends T> becomes List. For summaries and
 * titles. A signature laid out by a source formatter carries newlines and indentation in its punctuation; they
 * become single spaces, with none after an opening or before a closing parenthesis, and a trailing comma goes.
 */
export function compactTokens(tokens: Token[] | undefined): Token[] {
  const out: Token[] = [];
  let depth = 0;
  let skipSpace = false;
  for (const token of tokens ?? []) {
    if (token.kind === "annotation" && depth === 0) {
      skipSpace = true;
      continue;
    }
    if (token.kind === "punct") {
      let text = "";
      for (const ch of token.text) {
        if (ch === "<") depth++;
        else if (ch === ">") depth--;
        else if (depth === 0) text += ch;
      }
      if (/\s{2,}|\n/.test(text)) text = text.replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/,?\s+\)/g, ")");
      if (skipSpace) text = text.replace(/^\s+/, "");
      skipSpace = false;
      if (text) out.push({ kind: "punct", text });
    } else if (depth === 0) {
      skipSpace = false;
      out.push(token);
    }
  }
  return out;
}

/** Tokens with each angle bracket in a punctuation token of its own, so type arguments can be matched. */
export function splitAngles(tokens: Token[] | undefined): Token[] {
  const out: Token[] = [];
  for (const token of tokens ?? []) {
    if (token.kind !== "punct" || !/[<>]/.test(token.text)) out.push(token);
    else for (const part of token.text.split(/([<>])/)) if (part) out.push({ kind: "punct", text: part });
  }
  return out;
}

/**
 * A type as a member's row shows it: on one line, with its type arguments ("Optional<Map<String, String>>") but
 * without annotations, which the full signature inside the row keeps.
 */
export function rowTokens(tokens: Token[] | undefined): Token[] {
  const out: Token[] = [];
  let skipSpace = false;
  for (const token of splitAngles(tokens)) {
    if (token.kind === "annotation") {
      skipSpace = true;
      continue;
    }
    if (token.kind === "punct") {
      let text = token.text.replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/,?\s+\)/g, ")").replace(/<\s+/g, "<");
      if (skipSpace) text = text.replace(/^\s+/, "");
      skipSpace = false;
      if (text) out.push({ kind: "punct", text });
    } else {
      skipSpace = false;
      out.push(token);
    }
  }
  return out;
}

/** java.util.Optional, by its link or its name. */
function isOptional(token: Token | undefined): boolean {
  if (token?.kind !== "type") return false;
  const target = token.ref ?? token.url ?? "";
  return token.text === "java.util.Optional" || (token.text === "Optional" && (!target || /java[./]util[./]Optional\b/.test(target)));
}

/**
 * For an Optional at `i` in angle-split tokens (splitAngles), the index of its closing ">", or undefined when the
 * token there is not an Optional with a type argument.
 */
export function optionalEnd(tokens: Token[], i: number): number | undefined {
  if (!isOptional(tokens[i]) || tokens[i + 1]?.text !== "<") return undefined;
  let depth = 0;
  for (let j = i + 1; j < tokens.length; j++) {
    const text = tokens[j]!.kind === "punct" ? tokens[j]!.text : "";
    if (text === "<") depth++;
    else if (text === ">" && --depth === 0) return j > i + 2 ? j : undefined;
  }
  return undefined;
}

/** A member's title: its name, with compact parameter types for callables so overloads differ ("read(InputStream)"). */
export function memberTitle(member: Member, allParameters = false): string {
  const receiver = member.receiver && (member.kind === "function" || member.kind === "property") ? `${tokenText(compactTokens(member.receiver.type))}.` : "";
  if (member.kind === "field" || member.kind === "enumConstant" || member.kind === "property") return receiver + member.name;
  const params = (member.params ?? []).map(p => tokenText(compactTokens(p.type)).trim());
  const shown = !allParameters && params.length > 3 ? [...params.slice(0, 2), "\u2026"] : params;
  return `${receiver}${member.name}(${shown.join(", ")})`;
}

/** A searchable declaration label, including its owner and every parameter. */
export function qualifiedMemberTitle(member: Member, owner: string): string {
  const title = memberTitle(member, true);
  return member.kind === "constructor" ? owner + title.slice(title.indexOf("(")) : [owner, title].filter(Boolean).join(".");
}

// ---- Guides.

/** The label an admonition shows when it has no title of its own. */
export const ADMONITION_LABEL: Record<AdmonitionTone, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
  apiNote: "API note",
  implSpec: "Implementation requirements",
  implNote: "Implementation note",
};

/**
 * A readable anchor or path segment from text: accents dropped, lowercase ASCII letters and digits, runs of
 * anything else as one hyphen, no hyphen at either end. Empty when the text has no letter or digit.
 */
export function slugify(text: string): string {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** A guide section: a heading of level 2 or 3 at the top of the guide's body. */
export interface GuideSection {
  anchor: string;
  /** 2 for a section, 3 for a subsection. */
  level: number;
  text: string;
  heading: Heading;
}

/** The HTML level of a guide heading: level 1 counts as 2, and nothing goes below h6. */
export function guideHeadingLevel(heading: Heading): number {
  return Math.min(6, Math.max(2, heading.level));
}

/**
 * Anchors for every heading in a guide's body, in document order, headings inside admonitions, lists and
 * quotes included. A heading's own anchor wins over its text; either is slugified, and a repeat takes the next
 * free "-2", "-3" suffix. `reserved` holds ids the page already uses. Also returns the guide's sections: its
 * top-level headings of level 3 or less.
 */
export function guideAnchors(body: Block[] | undefined, reserved: Iterable<string>): { anchors: Map<Heading, string>; sections: GuideSection[] } {
  const used = new Set(reserved);
  const anchors = new Map<Heading, string>();
  const sections: GuideSection[] = [];
  const visit = (nodes: Block[] | undefined, top: boolean) => {
    for (const node of nodes ?? []) {
      switch (node.kind) {
        case "heading": {
          const text = inlineText(node.children).replace(/\s+/g, " ").trim();
          const base = slugify(node.anchor ?? "") || slugify(text) || "section";
          let anchor = base;
          for (let n = 2; used.has(anchor); n++) anchor = `${base}-${n}`;
          used.add(anchor);
          anchors.set(node, anchor);
          const level = guideHeadingLevel(node);
          if (top && level <= 3) sections.push({ anchor, level, text, heading: node });
          break;
        }
        case "admonition":
        case "quote": visit(node.children, false); break;
        case "list": for (const item of node.items ?? []) visit(item, false); break;
        default: break;
      }
    }
  };
  visit(body, true);
  return { anchors, sections };
}

/** Only the producer can say where an inferred contract came from. */
export function memberOrigins(member: Member): string[] {
  const origins = new Set<string>();
  for (const token of [...(member.annotations ?? []).flat(), ...member.signature]) {
    if (token.kind === "annotation" && token.ref) {
      origins.add([token.text, token.ref, token.annotationLabel].filter(Boolean).join(" · "));
    }
  }
  if (member.nullnessSource) origins.add(member.nullnessSource);
  for (const param of member.params ?? []) {
    if (param.nullnessSource) origins.add(param.name + " · " + param.nullnessSource);
  }
  if (member.returns?.nullnessSource) origins.add("Returns · " + member.returns.nullnessSource);
  return [...origins];
}
