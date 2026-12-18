/** The three page kinds: the module overview, a package, and a type. */
import { css } from "./styles/classes";
import { NULL_MARKED } from "./theme";
import { BuildLinks, TypeRelease } from "./build-pages";
import { outputsOf, usePage } from "./context";
import type { Inherited, Member, Package, Ref, Token, Type } from "./model";
import { INDEX, moduleTitle, indexPages, overviewGuide, packagePage, refLabel, relative, resolve, rootOf, type Site, tokenText, typePage } from "./site";
import { compactTokens, memberGroups, rowTokens, memberTitle, summaryText, typeGroups, typeKindWord } from "./structure";
import { Badge, CopyButton, Blocks, Inlines, Signature, TokenList, withoutImpliedVisibility } from "./components/doc";
import type { Crumb, TocItem } from "./components/chrome";
import { KindGlyph, LanguageMark, Shell, packageLanguages } from "./components/chrome";
import { GuideIndex, GuidePage } from "./narrative";
import { AnnotationBadges, NullMarkedBadge, DeprecationBanner, MemberDetail, Notes, Params, RefLink, SeeAlso, SourceLink, TypeParams } from "./components/declaration";

function jsonLd(m: Site["model"]["module"], name: string, description: string, kind: string) {
  return {
    "@context": "https://schema.org",
    "@type": "APIReference",
    name,
    description,
    programmingLanguage: (m.languages ?? []).map(l => l[0]!.toUpperCase() + l.slice(1)),
    about: kind,
    isPartOf: { "@type": "SoftwareSourceCode", name: m.name, ...(m.version ? { version: m.version } : {}) },
  };
}

// ---- The page a host serves for a missing URL (404.html).

export function NotFoundPage() {
  const ctx = usePage();
  const { site, page } = ctx;
  const m = site.model.module;
  const description = `There is no such page in ${m.name}.`;
  const links = [{ page: INDEX, label: "Overview" }, ...indexPages(site)];
  return (
    <Shell title={`Not found (${moduleTitle(site.model.module)})`} description={description} crumbs={[]} toc={[]} jsonLd={{ "@context": "https://schema.org", "@type": "WebPage", name: "Not found", description }}
      meta={{ kind: "notfound" }}>
      <header className={css["page-head"]}>
        <h1>Not found</h1>
      </header>
      <div className={css.prose}>
        <p>There is no such page in {m.name}. It may have moved, or the link may be wrong. Search above, or start from one of these:</p>
        <ul>
          {links.map(link => <li key={link.page}><a href={relative(page, link.page, ".html")}>{link.label}</a></li>)}
          {outputsOf(ctx).llms && <li><a href={`${rootOf(page)}llms.txt`}>llms.txt</a>, every page as Markdown</li>}
        </ul>
      </div>
    </Shell>
  );
}

// ---- The module overview.

function ModuleGuide({ overview }: { overview: NonNullable<ReturnType<typeof overviewGuide>> }) {
  const { site } = usePage();
  const { module } = site.model;
  const extra: TocItem[] = site.packages.length > 0 ? [
    { id: "packages", label: "Packages", depth: 1 }, { id: "all-types", label: "All types", depth: 1 },
  ] : [];
  return (
    <GuidePage entry={overview} extraToc={extra}>
      {module.annotations?.length ? <Signature tokens={[]} annotations={module.annotations} /> : null}
      <BuildLinks />
      {site.packages.length > 0 && <PackageSections />}
    </GuidePage>
  );
}

export function IndexPage() {
  const { site, theme } = usePage();
  const m = site.model.module;
  // A model that names an overview guide shows it here: a guides-only site's introduction, or an API reference's
  // own overview text, followed by the package and type lists when there are packages.
  const overview = overviewGuide(site);
  if (overview) return <ModuleGuide overview={overview} />;
  // Without an overview guide, a guides-only site's overview is the list of guides, with no empty package lists.
  const guidesOnly = site.packages.length === 0 && site.guides.length > 0;
  const description = summaryText(m.doc) || `${guidesOnly ? "Documentation" : "API reference"} for ${theme.productName ?? m.name}.`;
  const toc: TocItem[] = [
    ...(site.guides.length > 0 ? [{ id: "guides", label: "Guides", depth: 1 }] : []),
    ...(guidesOnly ? [] : [{ id: "packages", label: "Packages", depth: 1 }, { id: "all-types", label: "All types", depth: 1 }]),
  ];
  return (
    <Shell title={`${moduleTitle(site.model.module)} API`} description={description} crumbs={[]} toc={toc} jsonLd={jsonLd(site.model.module, m.name, description, "module")}
      meta={{ kind: "module", keywords: site.packages.map(pkg => pkg.name) }}>
      <header className={css["page-head"]}>
        <h1>{m.name}</h1>
        <p className={css["page-meta"]}>
          {m.version && <Badge tone="since">version {m.version}</Badge>}
          {(m.languages ?? []).map(l => <LanguageMark key={l} language={l} label />)}
          <AnnotationBadges annotations={m.annotations} />
        </p>
      </header>
      {m.annotations?.length ? <Signature tokens={[]} annotations={m.annotations} /> : null}
      {m.doc?.body ? <div className={css.prose}><Blocks nodes={m.doc.body} offset={0} /></div> : <p className={css.lede}>{description}</p>}
      <GuideIndex />
      <BuildLinks />
      {!guidesOnly && <PackageSections />}
    </Shell>
  );
}

/**
 * The overview's packages, each with its types as declarations: the one place that lists the module's contents.
 * The package and type index pages still exist at their URLs, but the navigator and the overview no longer send
 * readers to them.
 */
/** Above this many types, the overview names each package's types and leaves their summaries to the package pages. */
const OVERVIEW_TYPES = 32;

function PackageSections() {
  const { site, outlined } = usePage();
  // A reader that opens or searches the overview whole receives a third of the bytes; each package page has the detail.
  // An outlined overview lists the packages alone, as Javadoc's does: it is the first page an agent reads, and the
  // package pages, types.html and index-all list the types.
  const compact = site.types.size > OVERVIEW_TYPES;
  return (
    <section id="packages" className={css.section}>
      <h2>Packages</h2>
      {site.packages.map(pkg => {
        const tops = (pkg.types ?? []).filter(t => !t.enclosing);
        return (
          <section key={pkg.id} id={pkg.name ? `package-${pkg.name}` : "package-default"} className={css["package-block"]}>
            <h3 className={css["package-name"]}>
              {/* The name is the link's own text, as in Javadoc's overview, so a search for `href="…">name` finds it. */}
              <code><a href={relative(INDEX, packagePage(pkg), ".html")}>{pkg.name || "(default package)"}</a></code>
              {pkg.deprecated && <Badge tone="deprecated">deprecated</Badge>}
              <span className={css["package-count"]}>{tops.length === 1 ? "1 type" : `${tops.length} types`}</span>
            </h3>
            {pkg.doc?.summary?.length ? <p className={css["package-summary"]}><Inlines nodes={pkg.doc.summary} /></p> : null}
            {outlined ? (
              // Each top-level type by name (a type's page lists its nested ones), under its package's directory: a
              // type's page is that directory and the name, so the names need no links in the page, and the script
              // makes them links (typeLinks in client/behaviors.tsx). The entry page stays as small as Javadoc's.
              tops.length > 0 && (
                <ul className={css["index-list"]} data-dir={packagePage(pkg).replace(/index$/, "")} style={{ columns: "16rem" }}>
                  {tops.map(type => <li key={type.id}>{type.name}</li>)}
                </ul>
              )
            ) : compact && tops.length > 0 ? (
              <ul className={css["index-list"]} style={{ columns: "16rem" }}>
                {(pkg.types ?? []).map(type => (
                  <li key={type.id}><a href={relative(INDEX, typePage(pkg, type), ".html")}>{type.name}</a></li>
                ))}
              </ul>
            ) : tops.length > 0 && <DeclList types={tops} pkg={pkg} />}
          </section>
        );
      })}
      {/* The old "All types" anchor, which links from elsewhere still name, lands on the package list. */}
      <span id="all-types" />
    </section>
  );
}

// ---- A package.

function PackageHeader({ pkg }: { pkg: Package }) {
  const { site, outlined } = usePage();
  return (
    <header className={css["page-head"]}>
      <div className={css["page-name"]}>
        <h1><code>{pkg.name || "(default package)"}</code></h1>
        {pkg.name && !outlined && <CopyButton label="Copy the package name" text={pkg.name} />}
      </div>
      <p className={css["page-meta"]}>
        {packageLanguages(pkg, site.model.module.languages).map(l => <LanguageMark key={l} language={l} label />)}
        <span className={css["kind-word"]}>package</span>
        {pkg.since && <Badge tone="since">since {pkg.since}</Badge>}
        {pkg.nullMarked && !pkg.annotations?.some(a => a[0]?.ref === NULL_MARKED) && <NullMarkedBadge />}
        <AnnotationBadges annotations={pkg.annotations} />
        {pkg.deprecated && <Badge tone="deprecated">deprecated</Badge>}
      </p>
    </header>
  );
}

export function PackagePage({ pkg }: { pkg: Package }) {
  const description = summaryText(pkg.doc) || `The ${pkg.name} package.`;
  const { site } = usePage();
  const tops = (pkg.types ?? []).filter(t => !t.enclosing);
  const groups = typeGroups(tops);
  const sections = [
    { id: "type-aliases", title: "Type aliases", members: [] as Member[] },
    { id: "function-details", title: "Functions", members: pkg.functions ?? [] },
    { id: "property-details", title: "Properties", members: pkg.properties ?? [] },
  ].filter(section => section.members.length);
  const toc: TocItem[] = [
    ...(pkg.doc?.body ? [{ id: "doc-description", label: "Description", depth: 1 }] : []),
    ...groups.map(g => ({ id: g.id, label: g.title, depth: 1 })),
    ...(pkg.typeAliases?.length ? [{ id: "type-aliases", label: "Type aliases", depth: 1 }] : []),
    ...sections.flatMap(section => [
      { id: section.id, label: section.title, depth: 1 },
      ...section.members.map(m => ({ id: m.anchor, label: memberTitle(m), depth: 2, code: true })),
    ]),
  ];
  const empty = !pkg.types?.length && !pkg.functions?.length && !pkg.properties?.length && !pkg.typeAliases?.length;
  return (
    <Shell
      title={`${pkg.name} (${moduleTitle(site.model.module)})`}
      description={description}
      crumbs={[{ label: site.model.module.name, page: INDEX, symbol: true }, { label: pkg.name, symbol: true }]} heading={pkg.name || "(default package)"}
      toc={toc}
      jsonLd={jsonLd(site.model.module, pkg.name, description, "package")}
      meta={{ kind: "package", id: pkg.id, name: pkg.name, package: pkg.name, keywords: [pkg.name, ...tops.map(t => t.name)].slice(0, 24) }}
    >
      <PackageHeader pkg={pkg} />
      {pkg.annotations?.length ? <Signature tokens={[]} annotations={pkg.annotations} /> : null}
      <DeprecationBanner deprecation={pkg.deprecated} />
      {pkg.doc?.body && <section id="doc-description"><Fold><div className={css.prose}><Blocks nodes={pkg.doc.body} offset={0} /></div></Fold></section>}
      <Notes notes={pkg.doc?.notes} />
      <SeeAlso doc={pkg.doc} level={2} />
      {groups.map(group => (
        <section key={group.id} id={group.id} className={css.section}>
          <h2>{group.title}</h2>
          <DeclList types={group.types} pkg={pkg} />
        </section>
      ))}
      {pkg.typeAliases?.length ? (
        <section id="type-aliases" className={`${css.section} ${css.members}`}>
          <h2>Type aliases</h2>
          {pkg.typeAliases.map(alias => (
            <section key={alias.id} className={css.member} id={alias.name} data-kind="typeAlias">
              <header className={css["member-head"]}>
                <h3 className={css["member-name"]}>{alias.name}</h3>
                <span className={css["member-badges"]}>
                  {alias.deprecated && <Badge tone="deprecated">deprecated</Badge>}
                  {alias.since && <Badge tone="since">since {alias.since}</Badge>}
                  {alias.source && <SourceLink path={alias.source.path} line={alias.source.line} />}
                </span>
              </header>
              <Signature tokens={alias.signature} />
              <DeprecationBanner deprecation={alias.deprecated} />
              {alias.doc?.body?.length ? <div className={css.prose}><Blocks nodes={alias.doc.body} offset={2} /></div> : <p className={css.undocumented} />}
              <TypeParams params={alias.typeParams} />
              <Notes notes={alias.doc?.notes} />
              <SeeAlso doc={alias.doc} />
            </section>
          ))}
        </section>
      ) : null}
      {sections.map(section => (
        <section key={section.id} id={section.id} className={`${css.section} ${css.members}`}>
          <MembersHeading title={section.title} count={section.members.length} />
          {section.members.map(member => <MemberDetail key={member.id} member={member} />)}
        </section>
      ))}
      {empty && <p className={css.empty}>This package declares nothing public.</p>}
    </Shell>
  );
}

// ---- A type.

function typeCrumbs(site: Site, pkg: Package, type: Type): Crumb[] {
  const crumbs: Crumb[] = [
    { label: site.model.module.name, page: INDEX, symbol: true },
    { label: pkg.name, page: packagePage(pkg), symbol: true },
  ];
  const chain: Type[] = [];
  for (let t: Type | undefined = type; t; t = t.enclosing ? site.types.get(t.enclosing)?.type : undefined) chain.unshift(t);
  for (const t of chain) crumbs.push({ label: t.name.split(".").pop()!, page: typePage(pkg, t), symbol: true });
  return crumbs;
}

function TypeHeader({ type }: { type: Type }) {
  const { site, outlined } = usePage();
  const entry = site.types.get(type.id)!;
  const { pkg } = entry;
  return (
    <header className={css["page-head"]}>
      <div className={css["page-name"]}>
        <h1 data-kind={type.kind}><KindGlyph type={type} large />{type.name}</h1>
        {/* An outlined page's is the script's, from the page's apidocs:id (copyButtons). */}
        {!outlined && <CopyButton label="Copy the qualified name" text={pkg.name ? `${pkg.name}.${type.name}` : type.name} />}
      </div>
      <p className={css["page-meta"]}>
        <LanguageMark language={type.language} label release={<TypeRelease type={type} />} />
        <span className={css["kind-word"]}>{typeKindWord(type)}</span>
        <span className={css["in-package"]}>in <a href={relative(entry.page, packagePage(pkg), ".html")}><code>{pkg.name}</code></a></span>
        {type.since && <Badge tone="since">since {type.since}</Badge>}
        {type.deprecated && <Badge tone="deprecated">{type.deprecated.forRemoval ? "deprecated for removal" : "deprecated"}</Badge>}
        {type.nullMarked && !type.annotations?.some(a => a[0]?.ref === NULL_MARKED) && <NullMarkedBadge />}
        <AnnotationBadges annotations={type.annotations} />
        {type.source && <SourceLink path={type.source.path} line={type.source.line} />}
      </p>
    </header>
  );
}

function groupMembers(type: Type, groups: ReturnType<typeof memberGroups>, inherited: ReturnType<typeof inheritedMembers>) {
  // Inherited members by group, in the groups' order; a group may hold only inherited members.
  const inheritedMembersList = inherited.resolved.map(r => r.member);
  const inheritedGroups = new Map(memberGroups({ ...type, members: inheritedMembersList }).map(g => [g.id, g.members]));
  const fromOf = new Map(inherited.resolved.map(r => [r.member, r.from]));
  const declaredGroups = new Map(groups.map(g => [g.id, g.members]));
  const allGroups = memberGroups({ ...type, members: [...(type.members ?? []), ...inheritedMembersList] })
    .map(g => ({ id: g.id, title: g.title, declared: declaredGroups.get(g.id) ?? [], inherited: inheritedGroups.get(g.id) ?? [] }));
  return { allGroups, fromOf };
}

function typeContents(type: Type, groups: ReturnType<typeof memberGroups>, nested: Type[],
  extensions: ReturnType<typeof extensionsOf>, external: Inherited[]): TocItem[] {
  const toc: TocItem[] = [{ id: "doc-description", label: "Description", depth: 1 }];
  if (type.components?.length) toc.push({ id: "record-components", label: "Record components", depth: 1 });
  if (nested.length) toc.push({ id: "nested-types", label: "Nested types", depth: 1 });
  for (const group of groups) {
    toc.push({ id: group.id, label: group.title, depth: 1 });
    for (const member of group.members) toc.push({ id: member.anchor, label: memberTitle(member), depth: 2, code: true });
  }
  if (extensions.length) toc.push({ id: "extension-details", label: "Extensions", depth: 1 });
  if (external.length) toc.push({ id: "inherited-members", label: "Inherited members", depth: 1 });
  return toc;
}

export function TypePage({ type }: { type: Type }) {
  const { site } = usePage();
  const entry = site.types.get(type.id)!;
  const pkg = entry.pkg;
  const description = summaryText(type.doc) || `The ${type.name} ${typeKindWord(type)}.`;
  const groups = memberGroups(type);
  const inherited = inheritedMembers(site, type);
  const { allGroups, fromOf } = groupMembers(type, groups, inherited);
  const extensions = extensionsOf(site, type);
  const crumbs = typeCrumbs(site, pkg, type);
  const toc = typeContents(type, groups, entry.nested, extensions, inherited.external);

  return (
    <Shell title={`${type.name} (${moduleTitle(site.model.module)})`} description={description} crumbs={crumbs} heading={type.name} toc={toc} jsonLd={jsonLd(site.model.module, type.name, description, typeKindWord(type))}
      meta={{
        kind: "type", id: type.id, name: pkg.name ? `${pkg.name}.${type.name}` : type.name, package: pkg.name, language: type.language,
        // Member names stay out of the head: there they answered every search for a member with the keyword lines.
        keywords: [type.name, `${pkg.name}.${type.name}`, typeKindWord(type)],
      }}>
      <TypeHeader type={type} />
      <Signature tokens={type.signature} annotations={type.annotations} large />
      <Lineage type={type} />
      <DeprecationBanner deprecation={type.deprecated} />
      <section id="doc-description">
        {type.doc?.body?.length ? <Fold><div className={css.prose}><Blocks nodes={type.doc.body} offset={0} /></div></Fold> : <p className={css.undocumented} />}
      </section>
      <Notes notes={type.doc?.notes} />
      {type.components?.length ? (
        <section id="record-components" className={css["section-tight"]}><Params params={type.components} title="Record components" ids level={2} /></section>
      ) : null}
      <TypeParams params={type.typeParams} level={2} />
      <SeeAlso doc={type.doc} level={2} />

      {/* Nested types lead: they are part of what the type is, and the members below can be long. */}
      {entry.nested.length > 0 && (
        <section id="nested-types" className={css.section}>
          <h2>Nested types</h2>
          <DeclList types={entry.nested} pkg={pkg} within={type.name} />
        </section>
      )}

      {inherited.resolved.length > 0 && <MembersFilter count={inherited.resolved.length} />}
      {allGroups.map(group => (
        <section key={group.id} id={group.id} className={`${css.section} ${css.members}`} data-inherited-only={group.declared.length ? undefined : ""}>
          <MembersHeading title={group.title} count={group.declared.length} inherited={group.inherited.length} />
          {group.declared.map((member, i) => (
            <MemberDetail key={member.id} member={member} overload={i > 0 && group.declared[i - 1]!.name === member.name} />
          ))}
          {group.inherited.map(member => <LinkedRow key={member.id} member={member} mark={`from ${refLabel(site, fromOf.get(member)!)}`} inherited />)}
        </section>
      ))}
      {extensions.length > 0 && (
        <section id="extension-details" className={`${css.section} ${css.members}`}>
          <MembersHeading title="Extensions" count={extensions.length} toggle={false} />
          {extensions.map(({ member, pkg: at }) => <LinkedRow key={member.id} member={member} mark={`in ${at.name}`} />)}
        </section>
      )}
      {/* Said, not left to an absent heading: a type that only holds nested types must not read as one whose nested
          types are its members. */}
      {groups.length === 0 && (
        <p className={css.empty} id="no-members">{type.inherited?.length ? `${type.name.split(".").pop()} declares no members of its own.` : `${type.name.split(".").pop()} has no members.`}</p>
      )}

      {inherited.external.length ? (
        <section id="inherited-members" className={css.section}>
          <h2>Inherited members</h2>
          {inherited.external.map(group => (
            <div key={group.from.id} className={css.inherited}>
              <h3>From {group.kind} <RefLink refValue={group.from} /></h3>
              <p className={css["inherited-list"]}>
                {(group.members ?? []).map((ref, i) => (
                  <span key={ref.id}>{i > 0 && ", "}<RefLink refValue={ref}><code>{refLabel(site, ref)}</code></RefLink></span>
                ))}
              </p>
            </div>
          ))}
        </section>
      ) : null}
    </Shell>
  );
}

/** A member group's heading: its title, how many it holds, and a control that opens or folds them all. */
function MembersHeading({ title, count, inherited = 0, toggle = true }: { title: string; count: number; inherited?: number; toggle?: boolean }) {
  // An outlined page marks where the control goes; the script adds it (members() in client/behaviors.tsx).
  if (usePage().outlined) {
    return (
      <h2 className={css["members-heading"]} data-expandable={toggle ? "" : undefined}>
        <span>{title}</span>
        <span className={css["members-count"]}>{count}{inherited > 0 && <span className={css["members-inherited-count"]}> + {inherited} inherited</span>}</span>
      </h2>
    );
  }
  return (
    <h2 className={css["members-heading"]}>
      <span>{title}</span>
      <span className={css["members-count"]}>{count}{inherited > 0 && <span className={css["members-inherited-count"]}> + {inherited} inherited</span>}</span>
      {toggle && <button type="button" className={css["members-toggle"]} data-expand-all data-js-only aria-expanded="false">Expand all</button>}
    </h2>
  );
}

/**
 * A type's inherited members: those this site documents, as members (with the type they come from), and the groups
 * whose members it does not, such as a JDK class's, which the page lists by name.
 */
export function inheritedMembers(site: Site, type: Type): { resolved: { member: Member; from: Ref }[]; external: Inherited[] } {
  const resolved: { member: Member; from: Ref }[] = [];
  const external: Inherited[] = [];
  for (const group of type.inherited ?? []) {
    const owner = site.types.get(group.from.id)?.type;
    const left: Ref[] = [];
    for (const ref of group.members ?? []) {
      const member = owner && site.types.get(ref.id.split("#")[0]!)?.type.members?.find(m => m.id === ref.id);
      if (member) resolved.push({ member, from: { id: ref.id.split("#")[0]! } });
      else left.push(ref);
    }
    if (left.length) external.push({ ...group, members: left });
  }
  return { resolved, external };
}

/**
 * The Kotlin extensions this site documents whose receiver is the type itself (not a type built from it, such as a
 * list of it), in package order: a Kotlin reader looks for them with the type's members.
 */
export function extensionsOf(site: Site, type: Type): { member: Member; pkg: Package }[] {
  const out: { member: Member; pkg: Package }[] = [];
  for (const pkg of site.packages) {
    for (const member of [...(pkg.functions ?? []), ...(pkg.properties ?? [])]) {
      if (member.receiver?.type.find(token => token.kind === "type")?.ref === type.id) out.push({ member, pkg });
    }
  }
  return out;
}

/**
 * Which members the type page shows: those the type declares, or those with the ones it inherits from this site's
 * types. Two radio buttons and :has(), so it works without the script, which keeps the choice and puts it in the URL.
 */
function MembersFilter({ count }: { count: number }) {
  return (
    <>
      <fieldset className={css["members-filter"]}>
        <legend className={css["visually-hidden"]}>Members shown</legend>
        <label><input type="radio" name="apidocs-members" value="declared" data-members-filter defaultChecked /> Declared</label>
        <label><input type="radio" name="apidocs-members" value="all" data-members-filter /> With {count} inherited</label>
      </fieldset>
      {/* Before the rows are parsed, so a reader who chose all members never sees them arrive. */}
      <script dangerouslySetInnerHTML={{ __html: MEMBERS_BOOT }} />
    </>
  );
}

/** The switch's state from the URL (?members=) or the reader's last choice; membersFilter in behaviors.tsx keeps it. */
const MEMBERS_BOOT =
  '(function(){var v=new URLSearchParams(location.search).get("members");if(v!=="all"&&v!=="declared")try{v=localStorage.getItem("apidocs-members")}catch(e){}' +
  'if(v==="all"){var r=document.querySelector(\'input[data-members-filter][value="all"]\');if(r)r.checked=true}})()';

/**
 * A member documented elsewhere, as a row that links to its entry: an inherited member, with the type it comes from,
 * or an extension, with the package that declares it.
 */
function LinkedRow({ member, mark, inherited }: { member: Member; mark: string; inherited?: boolean }) {
  const { site, page } = usePage();
  const brief = summaryText(member.doc);
  const href = resolve(site, page, ".html", member.id);
  return (
    <div className={inherited ? `${css.member} ${css["member-linked"]} ${css["member-inherited"]}` : `${css.member} ${css["member-linked"]}`}>
      <a className={css["member-row"]} {...(href && { href })}>
        <span className={css["member-sig"]}><MemberSummarySignature member={member} /></span>
        <span className={css["member-brief"]} data-brief={brief || undefined} />
        <span className={css["member-marks"]}><span className={css["member-from"]}>{mark}</span></span>
      </a>
    </div>
  );
}

/** Superclass chain, interfaces, permitted and known subtypes, enclosing type. */
function Lineage({ type }: { type: Type }) {
  const { site } = usePage();
  const entry = site.types.get(type.id)!;
  const rows: { label: string; value: preact.ComponentChildren }[] = [];
  if (type.ancestors?.length) {
    const chain = [...type.ancestors].reverse();
    rows.push({
      label: "Inheritance",
      value: (
        <ol className={css.chain}>
          {chain.map(ref => <li key={ref.id}><RefLink refValue={ref} /></li>)}
          <li aria-current="true"><code>{type.name.split(".").pop()}</code></li>
        </ol>
      ),
    });
  }
  if (type.interfaces?.length) {
    rows.push({ label: type.kind === "interface" ? "Extends" : "Implements", value: <TokenLists lists={type.interfaces} /> });
  }
  if (type.permits?.length) {
    rows.push({ label: "Permitted subtypes", value: <RefList refs={type.permits} /> });
  }
  const permitted = new Set((type.permits ?? []).map(p => p.id));
  const known = entry.subtypes.filter(t => !permitted.has(t.id));
  if (known.length) {
    rows.push({ label: "Known subtypes", value: <RefList refs={known.map(t => ({ id: t.id }))} /> });
  }
  if (type.enclosing) rows.push({ label: "Enclosing type", value: <RefLink refValue={{ id: type.enclosing }} /> });
  if (!rows.length) return null;
  return (
    <dl className={css.lineage}>
      {rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
    </dl>
  );
}

function RefList({ refs }: { refs: { id: string; url?: string; text?: string }[] }) {
  return <ul className={css["inline-list"]}>{refs.map(ref => <li key={ref.id}><RefLink refValue={ref} /></li>)}</ul>;
}

function TokenLists({ lists }: { lists: Token[][] }) {
  return <ul className={css["inline-list"]}>{lists.map(tokens => <li key={tokenText(tokens)}><code><TokenList tokens={tokens} /></code></li>)}</ul>;
}

function ParameterTypes({ member }: { member: Member }) {
  return <>{(member.params ?? []).map((p, i) => (
    <span key={p.name}>{i > 0 && ", "}<TokenList plain tokens={rowTokens(p.type)} /></span>
  ))}</>;
}

/**
 * A compact signature for a member's row: return type, name, parameter types. The row is the summary of a
 * disclosure, which may hold no links, so everything here is text; the links are in the full signature inside.
 */
function MemberSummarySignature({ member }: { member: Member }) {
  const name = <b>{member.name}</b>;
  const statik = member.modifiers?.includes("static");
  const receiver = member.receiver ? <><TokenList plain tokens={rowTokens(member.receiver.type)} />.</> : null;
  if (member.kind === "property") {
    return <code className={css["summary-sig"]}>{receiver}{name}: <TokenList plain tokens={rowTokens(member.type)} /></code>;
  }
  if (member.kind === "field") {
    return <code className={css["summary-sig"]}>{statik && <i>static </i>}<TokenList plain tokens={rowTokens(member.type)} /> {name}</code>;
  }
  if (member.kind === "function") {
    return (
      <code className={css["summary-sig"]}>
        {member.modifiers?.includes("suspend") && <i>suspend </i>}
        {receiver}{name}(<ParameterTypes member={member} />)
        {member.returns && <>: <TokenList plain tokens={rowTokens(member.returns.type)} /></>}
      </code>
    );
  }
  if (member.kind === "enumConstant") return <code className={css["summary-sig"]}>{name}</code>;
  return (
    <code className={css["summary-sig"]}>
      {statik && <i>static </i>}
      {member.returns && <><TokenList plain tokens={rowTokens(member.returns.type)} />{" "}</>}
      {member.kind === "method" && !member.returns && <i>void </i>}
      {name}(
      <ParameterTypes member={member} />
      )
    </code>
  );
}

/**
 * The head of a type's declaration, on one line, as a list row shows it: the modifiers, the kind and the name, with
 * a record's components and the supertype clauses left for the type's page. Inside its enclosing type's list
 * (`within`), a nested type's name drops that prefix and begins with the dot: ".Inner".
 */
export function declHead(type: Type, within?: string): Token[] {
  const tokens = compactTokens(type.signature);
  const out: Token[] = [];
  for (const token of tokens) {
    if (token.kind === "keyword" && /^(extends|implements|permits)$/.test(token.text)) break;
    if (token.kind === "punct" && /^\s*:\s*$/.test(token.text) && out.some(t => t.kind === "name")) break;
    if (token.kind === "punct" && token.text.includes("(")) {
      out.push({ kind: "punct", text: `${token.text.slice(0, token.text.indexOf("("))}(…)` });
      break;
    }
    if (token.kind === "name" && within && token.text.startsWith(`${within}.`)) {
      out.push({ ...token, text: token.text.slice(within.length) });
      continue;
    }
    out.push(token);
  }
  while (out.length && out[out.length - 1]!.kind === "punct" && !out[out.length - 1]!.text.trim()) out.pop();
  return out;
}

/** Plain text of tokens, for a title. */
function tokensText(tokens: Token[]): string {
  return tokens.map(t => t.text).join("");
}

/**
 * Types as declaration code, one per row: the declaration's head, then its summary sentence folded to two lines.
 * A type's nested types hang under it, indented, each beginning with the dot that joins it to its enclosing type.
 */
function DeclList({ types, pkg, within }: { types: Type[]; pkg: Package; within?: string }) {
  const { page, site, theme } = usePage();
  const mixed = (site.model.module.languages ?? []).length > 1;
  return (
    <ul className={within ? `${css.decls} ${css["decls-nested"]}` : css.decls}>
      {types.map(type => {
        const head = declHead(type, within);
        const nested = within ? [] : site.types.get(type.id)!.nested;
        return (
          <li key={type.id} className={type.deprecated ? `${css["decl-item"]} ${css["is-deprecated"]}` : css["decl-item"]}>
            <a className={css.decl} href={relative(page, typePage(pkg, type), ".html")} title={tokensText(compactTokens(type.signature))}>
              <KindGlyph type={type} />
              <code className={css["decl-sig"]}><TokenList plain tokens={withoutImpliedVisibility(head, theme)} /></code>
              {mixed && <LanguageMark language={type.language} />}
            </a>
            <p className={css["decl-summary"]}>
              {type.deprecated && <Badge tone="deprecated">deprecated</Badge>}
              {type.doc?.summary?.length ? <Inlines nodes={type.doc.summary} /> : <span className={css.undocumented} />}
            </p>
            {nested.length > 0 && <DeclList types={nested} pkg={pkg} within={type.name} />}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A description that shows its first lines and folds the rest behind "Show more". Without the script, or when
 * the description is short, it shows whole (folds() in client/behaviors.tsx).
 */
export function Fold({ children }: { children: preact.ComponentChildren }) {
  const { outlined } = usePage();
  return (
    <div className={css.fold} data-fold>
      <div className={css["fold-body"]}>{children}</div>
      {/* An outlined page leaves the control to the script, which adds it where the description is long. */}
      {!outlined && <button type="button" className={css["fold-toggle"]} data-js-only aria-expanded="false" hidden>Show more</button>}
    </div>
  );
}
