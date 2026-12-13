/**
 * Declaration parts. Parameters, return value and exceptions share one layout
 * (FactTable) on every declaration, so readers find them in the same place.
 * Notes are visually distinct by kind; an API note is the most prominent.
 */
import type { ComponentChildren } from "preact";
import { usePage } from "../context";
import type { Block, Deprecation, Doc, Member, Note, Nullness, Param, Ref, Thrown, Token, TypeParam } from "../model";
import { refLabel, resolve, resolveRef } from "../site";
import { sourceUrl } from "../theme";
import { safeUrl } from "../url";
import { Badge, Blocks, Cell, Inlines, Signature, TokenList } from "./doc";
import { Callout } from "./callout";
import { memberOrigins, summaryText } from "../structure";

export { Callout };

export const NOTE_LABEL: Record<Note["kind"], string> = {
  apiNote: "API note",
  implSpec: "Implementation requirements",
  implNote: "Implementation note",
};

/** Notes in a fixed order: API notes first, as the ones callers need. */
export function sortedNotes(notes: Note[] | undefined): Note[] {
  const order = { apiNote: 0, implSpec: 1, implNote: 2 };
  return [...(notes ?? [])].sort((a, b) => order[a.kind] - order[b.kind]);
}

export function Notes({ notes }: { notes: Note[] | undefined }) {
  if (!notes?.length) return null;
  return (
    <>
      {sortedNotes(notes).map((note, i) => (
        <Callout key={i} kind={note.kind} label={NOTE_LABEL[note.kind]}>
          <Blocks nodes={note.body} offset={3} />
        </Callout>
      ))}
    </>
  );
}

export function DeprecationBanner({ deprecation }: { deprecation: Deprecation | undefined }) {
  if (!deprecation) return null;
  const title = deprecation.forRemoval ? "Deprecated for removal" : "Deprecated";
  return (
    <Callout kind="deprecated" label={<>{title}{deprecation.since && <span class="callout-aside"> since {deprecation.since}</span>}</>}>
      <Blocks nodes={deprecation.doc} offset={3} />
    </Callout>
  );
}

export function NullnessBadge({ nullness }: { nullness: Nullness | undefined }) {
  if (!nullness) return null;
  return nullness === "nullable"
    ? <Badge tone="nullable" title="May be null">nullable</Badge>
    : <Badge tone="non-null" title="Never null">non-null</Badge>;
}

interface Fact {
  id?: string;
  name?: ComponentChildren;
  type?: Token[];
  badges?: ComponentChildren;
  doc?: Block[];
}

/** The shared layout of parameters, type parameters, return values and exceptions. */
export function FactTable({ title, facts, names = true, level = 4 }: { title: string; facts: Fact[]; names?: boolean; level?: number }) {
  if (!facts.length) return null;
  const Heading = `h${level}` as "h4";
  return (
    <div class="facts">
      <Heading class="facts-title">{title}</Heading>
      <dl class={names ? "facts-list" : "facts-list facts-unnamed"}>
        {facts.map((fact, i) => (
          <div key={i} class="fact" id={fact.id}>
            <dt>
              {names && <code class="fact-name">{fact.name}</code>}
              {fact.type && fact.type.length > 0 && <code class="fact-type"><TokenList tokens={fact.type} /></code>}
              {fact.badges}
            </dt>
            <dd>{fact.doc && fact.doc.length > 0 ? <Cell blocks={fact.doc} /> : <span class="undocumented">No description.</span>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TypeParams({ params, level }: { params: TypeParam[] | undefined; level?: number }) {
  const documented = (params ?? []).filter(p => p.doc?.length);
  return <FactTable title="Type parameters" level={level} facts={documented.map(p => ({ name: `<${p.name}>`, doc: p.doc }))} />;
}

export function Params({ params, title = "Parameters", ids, level }: { params: Param[] | undefined; title?: string; ids?: boolean; level?: number }) {
  return (
    <FactTable
      title={title}
      level={level}
      facts={(params ?? []).map(p => ({
        id: ids ? `param-${p.name}` : undefined,
        name: p.name,
        type: p.type,
        badges: <>{p.defaultValue && <code class="default-arg" title="Default argument">= {p.defaultValue}</code>}<NullnessBadge nullness={p.nullness} /></>,
        doc: p.doc,
      }))}
    />
  );
}

export function Throws({ exceptions }: { exceptions: Thrown[] | undefined }) {
  return (
    <FactTable
      title="Throws"
      names={false}
      facts={(exceptions ?? []).map(t => ({
        type: t.type,
        badges: t.declared ? undefined : <Badge title="Unchecked; not in the throws clause">unchecked</Badge>,
        doc: t.doc,
      }))}
    />
  );
}

export function SeeAlso({ doc, level = 4 }: { doc: Doc | undefined; level?: number }) {
  if (!doc?.see?.length) return null;
  const Heading = `h${level}` as "h4";
  return (
    <div class="see">
      <Heading class="facts-title">See also</Heading>
      <ul class="see-list">{doc.see.map((entry, i) => <li key={i}><Inlines nodes={entry} /></li>)}</ul>
    </div>
  );
}

export function RefLink({ refValue, children }: { refValue: Ref; children?: ComponentChildren }) {
  const ctx = usePage();
  const href = resolveRef(ctx.site, ctx.page, ".html", refValue);
  const label = children ?? <code>{refLabel(ctx.site, refValue)}</code>;
  return href ? <a href={href}>{label}</a> : <>{label}</>;
}

export function SourceLink({ path, line }: { path: string; line: number }) {
  const { theme } = usePage();
  const url = safeUrl(sourceUrl(theme, path, line));
  return url ? <a class="source-link" href={url}>Source</a> : null;
}

const KIND_WORD: Record<Member["kind"], string> = {
  constructor: "Constructor", method: "Method", field: "Field", enumConstant: "Enum constant",
  annotationElement: "Element", function: "Function", property: "Property",
};

/** Modifiers worth a badge: they change how a member is called or overridden. */
const SHOWN_MODIFIERS = new Set(["static", "abstract", "default", "suspend", "inline", "operator", "infix", "override", "const", "lateinit", "open", "external", "tailrec"]);

/** One member, in full: what a reader opens the page for. */
/**
 * A member: one disclosure. Closed, it is a row of the compact signature and the summary sentence, so a type
 * reads as a list. Open, it shows everything. The anchor sits inside the folded part, so a link to the member,
 * and the browser's find-in-page when it matches text in there, open it without any script.
 */
export function MemberDetail({ member, summary, overload }: { member: Member; summary?: ComponentChildren; overload?: boolean }) {
  const ctx = usePage();
  const doc = member.doc;
  const origins = memberOrigins(member);
  const { name, revision } = ctx.site.model.module;
  const field = member.kind === "field" || member.kind === "property";
  const statics = (member.modifiers ?? []).filter(m => SHOWN_MODIFIERS.has(m));
  const open = ctx.theme.memberDetails === "expanded";
  const noted = (doc?.notes ?? []).some(note => note.kind === "apiNote");
  // Text only: the row is a disclosure's summary, which may hold no links. The entry inside has the linked text.
  const brief = summaryText(doc);
  // An override with no description of its own is described where it is declared: say so, with the link, rather
  // than "No description."
  const describedElsewhere = !brief && !doc?.body?.length && !!member.overrides;
  return (
    // An overload of the row above it says so: the rows read as one name with its forms.
    <details class={["member", member.deprecated && "is-deprecated", overload && "is-overload"].filter(Boolean).join(" ")} data-kind={member.kind} open={open}>
      <summary class="member-row">
        <span class="member-chevron" aria-hidden="true" />
        <span class="member-sig">{summary ?? <code class="summary-sig">{member.name}</code>}</span>
        {/* The summary sentence is the first sentence of the entry inside, which carries it as text: the row draws it
            from the attribute, so a page with hundreds of members does not hold each sentence twice. It is still in
            the row's accessible name, and find-in-page finds it in the entry, opening the row. */}
        <span class="member-brief" data-brief={brief || undefined}>
          {!brief && !member.implicit && !describedElsewhere && <span class="undocumented">No description.</span>}
          {describedElsewhere && <span class="undocumented">Described in {refLabel(ctx.site, member.overrides!)}.</span>}
        </span>
        <span class="member-marks">
          {noted && <span class="member-noted" title="Has an API note"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.25" /><path d="M8 4.6v3.9" /><path d="M8 11.1v.01" /></svg><span class="visually-hidden">Has an API note</span></span>}
          {member.deprecated && <Badge tone="deprecated">{member.deprecated.forRemoval ? "for removal" : "deprecated"}</Badge>}
        </span>
      </summary>
      <div class="member-body">
      <header class="member-head" id={member.anchor}>
        <h3 class="member-name">
          <a class="anchor" href={resolve(ctx.site, ctx.page, ".html", member.id)} aria-label={`${KIND_WORD[member.kind]} ${member.name}`}>
            {member.name}
          </a>
        </h3>
        <span class="member-badges">
          {statics.map(m => <Badge key={m}>{m}</Badge>)}
          {field && member.constant === undefined && <NullnessBadge nullness={member.nullness} />}
          {member.implicit && <Badge title="Declared by the compiler">implicit</Badge>}
          {member.since && <Badge tone="since" title={`Since ${member.since}`}>since {member.since}</Badge>}
          {member.source && <SourceLink path={member.source.path} line={member.source.line} />}
        </span>
      </header>
      <Signature tokens={member.signature} annotations={member.annotations} />
      {(origins.length > 0 || revision) && (
        <div class="inherited-from">
          <code>{[name, revision, member.id].filter(Boolean).join(" · ")}</code>
          {origins.map(origin => <div key={origin}>{origin}</div>)}
        </div>
      )}
      <DeprecationBanner deprecation={member.deprecated} />
      {doc?.body && doc.body.length > 0
        ? <div class="prose"><Blocks nodes={doc.body} offset={2} /></div>
        : describedElsewhere
          ? <p class="inherited-from">Described in <RefLink refValue={member.overrides!} />.</p>
          : !member.implicit && <p class="undocumented">No description.</p>}
      {doc?.inheritedFrom && (
        <p class="inherited-from">Description copied from <RefLink refValue={doc.inheritedFrom} />.</p>
      )}
      <TypeParams params={member.typeParams} />
      {member.receiver && (
        <FactTable title="Receiver" names={false} facts={[{ type: member.receiver.type, badges: <NullnessBadge nullness={member.receiver.nullness} />, doc: member.receiver.doc }]} />
      )}
      <Params params={member.params} />
      {member.returns && (
        <FactTable
          title="Returns"
          names={false}
          facts={[{ type: member.returns.type, badges: <NullnessBadge nullness={member.returns.nullness} />, doc: member.returns.doc }]}
        />
      )}
      {field && member.type && member.constant !== undefined && (
        <FactTable
          title="Value"
          names={false}
          facts={[{
            type: member.type,
            badges: <NullnessBadge nullness={member.nullness} />,
            doc: [{ kind: "paragraph", children: [{ kind: "text", text: "Constant: " }, { kind: "code", text: member.constant }] }],
          }]}
        />
      )}
      {member.defaultValue && <p class="default-value">Default: <code>{member.defaultValue}</code></p>}
      <Throws exceptions={member.throws} />
      <Notes notes={doc?.notes} />
      {member.overrides && !describedElsewhere && <p class="overrides">Overrides <RefLink refValue={member.overrides} />.</p>}
      <SeeAlso doc={doc} />
      </div>
    </details>
  );
}
