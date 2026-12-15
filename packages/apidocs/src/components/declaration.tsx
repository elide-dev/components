/**
 * Declaration parts. Parameters, return value and exceptions share one layout
 * (FactTable) on every declaration, so readers find them in the same place.
 * Notes are visually distinct by kind; an API note is the most prominent.
 */
import { css } from "../styles/classes";
import type { ComponentChildren } from "preact";
import { renderToString } from "preact-render-to-string";
import { Ctx, type PageContext, usePage } from "../context";
import type { Block, Deprecation, Doc, Member, Note, Nullness, Param, Ref, Thrown, Token, TypeParam } from "../model";
import { tokenText, fragment, refLabel, resolve, resolveRef } from "../site";
import { annotationLabel, annotationName, NULL_MARKED, sourceUrl, type Theme } from "../theme";
import { safeUrl } from "../url";
import { Badge, Blocks, Cell, Inlines, TokenList, withoutImpliedVisibility } from "./doc";
import { rowView } from "../row";
import { layoutSignature } from "../signature";
import { Callout } from "./callout";
import { inlineText, blockText, memberOrigins, summaryText } from "../structure";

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
      {sortedNotes(notes).map(note => (
        <Callout key={`${note.kind}:${blockText(note.body)}`} kind={note.kind} label={NOTE_LABEL[note.kind]}>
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
    <Callout kind="deprecated" label={<>{title}{deprecation.since && <span className={css["callout-aside"]}> since {deprecation.since}</span>}</>}>
      <Blocks nodes={deprecation.doc} offset={3} />
    </Callout>
  );
}

export function NullnessBadge({ nullness, source }: { nullness?: Nullness | undefined; source?: string | undefined }) {
  if (!nullness) return null;
  const label = nullness === "nullable" ? "nullable" : "non-null";
  return <Badge tone={label} title={source ? `Implied by ${source}` : nullness === "nullable" ? "May be null" : "Never null"}>
    {label}{source && <> (implied)<span className={css["visually-hidden"]}> by {source}</span></>}
  </Badge>;
}

export function AnnotationBadge({ token, title }: { token: Token; title: string }) {
  const { theme } = usePage();
  const label = annotationLabel(theme, token);
  if (!label) return null;
  const tone = token.ref === NULL_MARKED ? "annotation-null-marked" : "annotation";
  return <Badge tone={tone} title={title} annotation={annotationName(theme, token.ref)}>{label}</Badge>;
}

export function NullMarkedBadge() {
  return <AnnotationBadge token={{ kind: "annotation", text: "@NullMarked", ref: NULL_MARKED, annotationLabel: "null-marked" }}
    title="JSpecify non-null default" />;
}

export function AnnotationBadges({ annotations }: { annotations?: Token[][] | undefined }) {
  return <>{annotations?.map(tokens => {
    const title = tokenText(tokens);
    return tokens[0] && <AnnotationBadge key={title} token={tokens[0]} title={title} />;
  })}</>;
}

function hasAnnotationBadge(theme: Theme, annotations?: Token[][]): boolean {
  return !!annotations?.some(tokens => annotationLabel(theme, tokens[0]));
}

interface Fact {
  id?: string | undefined;
  name?: string;
  type?: Token[];
  badges?: ComponentChildren;
  /** Whether the badges say something: a fact with no documentation is shown only for them. */
  marked?: boolean;
  doc?: Block[] | undefined;
}

/**
 * The shared layout of parameters, type parameters, return values and exceptions. Each says only what the signature
 * above it does not: a part with neither documentation nor a mark of its own is left to the signature, and a fact's
 * type is shown only where it names the fact (an exception), not where it repeats the signature (`typed`).
 */
export function FactTable({ title, facts: all, names = true, typed = true, level = 4 }: { title: string; facts: Fact[]; names?: boolean; typed?: boolean; level?: number | undefined }) {
  const facts = all.filter(fact => fact.doc?.length || fact.marked || (typed && fact.type?.length));
  if (!facts.length) return null;
  const Heading = `h${level}` as "h4";
  return (
    <div className={css.facts}>
      <Heading className={css["facts-title"]}>{title}</Heading>
      <dl className={names ? css["facts-list"] : `${css["facts-list"]} ${css["facts-unnamed"]}`}>
        {facts.map(fact => (
          <div key={fact.id ?? fact.name ?? tokenText(fact.type)} className={css.fact} id={fact.id}>
            <dt>
              {names && <code className={css["fact-name"]}>{fact.name}</code>}
              {typed && fact.type && fact.type.length > 0 && <code className={css["fact-type"]}><TokenList tokens={fact.type} /></code>}
              {fact.badges}
            </dt>
            <dd>{fact.doc && fact.doc.length > 0 && <Cell blocks={fact.doc} />}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TypeParams({ params, level }: { params: TypeParam[] | undefined; level?: number }) {
  const { theme } = usePage();
  const documented = (params ?? []).filter(p => p.doc?.length || hasAnnotationBadge(theme, p.annotations));
  return <FactTable title="Type parameters" level={level} facts={documented.map(p => ({ name: `<${p.name}>`, doc: p.doc, marked: hasAnnotationBadge(theme, p.annotations), badges: <AnnotationBadges annotations={p.annotations} /> }))} />;
}

export function Params({ params, title = "Parameters", ids, level }: { params: Param[] | undefined; title?: string; ids?: boolean; level?: number }) {
  const { theme } = usePage();
  return (
    <FactTable
      title={title}
      level={level}
      typed={false}
      facts={(params ?? []).map(p => ({
        id: ids ? `param-${p.name}` : undefined,
        name: p.name,
        badges: <>{p.defaultValue && <code className={css["default-arg"]} title="Default argument">= {p.defaultValue}</code>}<NullnessBadge nullness={p.nullness} source={p.nullnessSource} /><AnnotationBadges annotations={p.annotations} /></>,
        marked: !!(p.defaultValue || p.nullness || hasAnnotationBadge(theme, p.annotations)),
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
    <div className={css.see}>
      <Heading className={css["facts-title"]}>See also</Heading>
      <ul className={css["see-list"]}>{doc.see.map(entry => <li key={inlineText(entry)}><Inlines nodes={entry} /></li>)}</ul>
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
  return url ? <a className={css["source-link"]} href={url}>Source</a> : null;
}

/** One member, in full: what a reader opens the page for. */
/**
 * A member: one disclosure. Closed, it is a row of the compact signature and the summary sentence, so a type
 * reads as a list. Open, it shows everything. The anchor sits inside the folded part, so a link to the member,
 * and the browser's find-in-page when it matches text in there, open it without any script.
 */
export function MemberDetail({ member, overload }: { member: Member; overload?: boolean }) {
  const ctx = usePage();
  const doc = member.doc;
  const brief = summaryText(doc);
  const open = ctx.theme.memberDetails === "expanded";
  // An override with no description of its own is described where it is declared: say so, with the link, rather
  // than "No description."
  const describedElsewhere = !brief && !doc?.body?.length && !!member.overrides;
  return (
    // An overload of the row above it says so: the rows read as one name with its forms.
    <details className={[css.member, member.deprecated && css["is-deprecated"], overload && css["is-overload"]].filter(Boolean).join(" ")} open={open}>
      {/* Its parts are known by their place in it (the stylesheet's details.member rules), not by classes. */}
      <MemberSummary member={member} describedElsewhere={describedElsewhere} brief={brief} />
      <div>
        <MemberHeader member={member} />
        <DeprecationBanner deprecation={member.deprecated} />
        {doc?.body && doc.body.length > 0
          ? <div className={css.prose}><Blocks nodes={doc.body} offset={2} /></div>
          : describedElsewhere
            ? <p className={css["inherited-from"]}>Described in <RefLink refValue={member.overrides!} />.</p>
            : !member.implicit && <p className={css.undocumented} />}
        {doc?.inheritedFrom && (
          <p className={css["inherited-from"]}>Description copied from <RefLink refValue={doc.inheritedFrom} />.</p>
        )}
        <MemberFacts member={member} />
        <Notes notes={doc?.notes} />
        {member.overrides && !describedElsewhere && <p className={css.overrides}>Overrides <RefLink refValue={member.overrides} />.</p>}
        <SeeAlso doc={doc} />
      </div>
    </details>
  );
}

function MemberSummary({ member, describedElsewhere, brief }: { member: Member; describedElsewhere: boolean; brief: string }) {
  const ctx = usePage();
  const doc = member.doc;
  const noted = (doc?.notes ?? []).some(note => note.kind === "apiNote");
  const lead = brief ? leadLength(ctx, doc!, brief) : undefined;
  return (
    <summary>
      {/* The member's one signature, as a heading: closed, the row shows its short form; open, all of it. */}
      <h3><RowSignature member={member} /></h3>
      {/* The summary sentence is the first sentence of the entry inside, which holds it once: the row says how long
          it is (data-lead), and the script draws it from the entry (client/behaviors.tsx). Only a sentence the entry
          does not begin with is written here (data-brief). "No description." is the stylesheet's, as the entry
          says it too. */}
      {/* "No description." is the stylesheet's, where the entry inside says there is none (p.undocumented). */}
      <span data-lead={describedElsewhere ? `Described in ${refLabel(ctx.site, member.overrides!)}.`.length : lead}
        data-brief={brief && lead === undefined ? brief : undefined} data-elsewhere={describedElsewhere ? "" : undefined} />
      {(noted || member.deprecated) && (
        <span className={css["member-marks"]}>
          {noted && <span className={css["member-noted"]} title="Has an API note"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.25" /><path d="M8 4.6v3.9" /><path d="M8 11.1v.01" /></svg><span className={css["visually-hidden"]}>Has an API note</span></span>}
          {member.deprecated && <Badge tone="deprecated">{member.deprecated.forRemoval ? "for removal" : "deprecated"}</Badge>}
        </span>
      )}
    </summary>
  );
}

function MemberHeader({ member }: { member: Member }) {
  const ctx = usePage();
  const href = member.anchor ? `${ctx.page.split("/").pop()}.html#${fragment(member.anchor)}` : resolve(ctx.site, ctx.page, ".html", member.id);
  const origins = memberOrigins(member);
  const { name, revision } = ctx.site.model.module;
  const field = member.kind === "field" || member.kind === "property";
  const badges = [
    hasAnnotationBadge(ctx.theme, member.annotations) && <AnnotationBadges key="a" annotations={member.annotations} />,
    field && member.constant === undefined && member.nullness && <NullnessBadge key="n" nullness={member.nullness} source={member.nullnessSource} />,
    member.implicit && <Badge key="i" title="Declared by the compiler">implicit</Badge>,
    member.since && <Badge key="s" tone="since" title={`Since ${member.since}`}>since {member.since}</Badge>,
    member.source && sourceUrl(ctx.theme, member.source.path, member.source.line) && <SourceLink key="l" path={member.source.path} line={member.source.line} />,
  ].filter(Boolean);
  return (
    <>
      <header id={member.anchor}>
        {/* The member's address with its page's name, as an agent cites it: Page.html#anchor. */}
        <a aria-label={`Link to ${member.name}`} {...(href && { href })}>#</a>
        {badges.length > 0 && <span className={css["member-badges"]}>{badges}</span>}
      </header>
      {(origins.length > 0 || revision) && (
        <div className={css["inherited-from"]}>
          <code>{[name, revision, member.id].filter(Boolean).join(" · ")}</code>
          {origins.map(origin => <div key={origin}>{origin}</div>)}
        </div>
      )}
    </>
  );
}

function MemberFacts({ member }: { member: Member }) {
  const doc = member.doc;
  const field = member.kind === "field" || member.kind === "property";
  // A result described in the words of the description says nothing more.
  const returnsDoc = member.returns?.doc?.length && squash(blockText(member.returns.doc)) !== squash(blockText(doc?.body)) ? member.returns.doc : undefined;
  return (
    <>
      <TypeParams params={member.typeParams} />
      {member.receiver && (
        <FactTable title="Receiver" names={false} facts={[{ type: member.receiver.type, badges: <NullnessBadge nullness={member.receiver.nullness} />, doc: member.receiver.doc }]} />
      )}
      <Params params={member.params} />
      {member.returns && (
        <FactTable
          title="Returns"
          names={false}
          typed={false}
          facts={[{ badges: <NullnessBadge nullness={member.returns.nullness} source={member.returns.nullnessSource} />, marked: !!member.returns.nullness, doc: returnsDoc }]}
        />
      )}
      {field && member.type && member.constant !== undefined && (
        <FactTable
          title="Value"
          names={false}
          typed={false}
          facts={[{
            badges: <NullnessBadge nullness={member.nullness} source={member.nullnessSource} />,
            doc: [{ kind: "paragraph", children: [{ kind: "text", text: "Constant: " }, { kind: "code", text: member.constant }] }],
          }]}
        />
      )}
      {member.defaultValue && <p className={css["default-value"]}>Default: <code>{member.defaultValue}</code></p>}
      <Throws exceptions={member.throws} />
    </>
  );
}

/** Text as a page's script reads it: one space for each run of white space, none at the ends. */
const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * How long the summary sentence is in the text of the entry's first paragraph, which it begins: the script takes
 * that many characters of the paragraph's text for the row. Undefined when the entry does not begin with it.
 */
function leadLength(ctx: PageContext, doc: Doc, brief: string): number | undefined {
  const first = doc.body?.[0];
  if (first?.kind !== "paragraph") return undefined;
  const html = renderToString(<Ctx.Provider value={ctx}><Inlines nodes={first.children} /></Ctx.Provider>);
  const text = squash(html.replace(/<[^>]*>/g, "").replace(/&(lt|gt|quot|#39|amp);/g, (_, e: string) => ({ lt: "<", gt: ">", quot: '"', "#39": "'", amp: "&" })[e]!));
  const sentence = squash(brief);
  return sentence && text.startsWith(sentence) ? sentence.length : undefined;
}

/**
 * A member's declaration in its row (rowView): the parts a closed row leaves out are in <small>, which the stylesheet
 * shows once the row is open. Types are not links, as a disclosure's summary holds none; they show their cards.
 */
function RowSignature({ member }: { member: Member }) {
  const ctx = usePage();
  const tokens = layoutSignature(withoutImpliedVisibility(member.signature, ctx.theme));
  const pieces = rowView(tokens, { kotlin: ctx.language === "kotlin", nameOnly: member.kind === "enumConstant" });
  const out: ComponentChildren[] = [];
  for (let i = 0; i < pieces.length;) {
    const { hidden } = pieces[i]!;
    if (pieces[i]!.token.kind === "name") {
      const name = <b>{pieces[i]!.token.text}</b>;
      out.push(hidden ? <small>{name}</small> : name);
      i++;
      continue;
    }
    let j = i;
    while (j < pieces.length && pieces[j]!.hidden === hidden && pieces[j]!.token.kind !== "name") j++;
    const run = <TokenList plain declared tokens={pieces.slice(i, j).map(p => p.token)} />;
    out.push(hidden ? <small>{run}</small> : run);
    i = j;
  }
  return (
    <code>
      {(member.annotations ?? []).map(a => <small key={tokenText(a)} className={css["sig-annotation"]}><TokenList plain tokens={a} />{"\n"}</small>)}
      {out}
    </code>
  );
}
