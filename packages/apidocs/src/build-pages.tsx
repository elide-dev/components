import { css } from "./styles/classes";
import { Shell } from "./components/chrome";
import { usePage } from "./context";
import { artifactLabel, attachmentLabel, attachmentPath, ARTIFACTS_PAGE, ATTACHMENTS_PAGE, BUILD_PAGES, buildPages, bytecodeLabel, javaRelease, classFiles, NATIVE_PAGE, reportPreviewPath, type BuildPage } from "./build-data";
import type { Artifact, Attachment, JavaModule, NativeConfig, Type } from "./model";
import { INDEX, relative, rootOf, type Site } from "./site";

export function BuildLinks() {
  const { site, page } = usePage();
  const pages = buildPages(site.model);
  if (!pages.length) return null;
  return <section className={css.section} id="build-information">
    <h2>Build information</h2>
    <ul>{pages.map(p => <li key={p}><a href={relative(page, p, ".html")}>{BUILD_PAGES[p]}</a></li>)}</ul>
  </section>;
}

/**
 * The Java release a type's classes target, said after the language ("Java 21 class"): the lowest across its class
 * files, since that is what a runtime must support. The bytecode level and the jars it ships in are on hover.
 */
export function TypeRelease({ type }: { type: Type }) {
  const { site } = usePage();
  const files = classFiles(site, type);
  if (!files.length) return null;
  const base = files.reduce((low, f) => f.file.major < low.file.major ? f : low).file;
  const detail = files.map(({ artifact, file }) =>
    `${bytecodeLabel(file)} in ${artifactLabel(artifact)}${file.release ? ` (Java ${file.release} entry)` : ""}`).join("\n");
  // Only Java's own version is the bytecode level; any other JVM language says the JVM it targets ("Kotlin · JVM 17").
  const release = <span className={css["type-release"]} title={detail}>{type.language === "java" ? javaRelease(base) : `JVM ${javaRelease(base)}`}</span>;
  // The separator is not part of what the title explains, so it sits outside the underlined span.
  return type.language === "java" ? release : <><span aria-hidden="true">·</span>{release}</>;
}

export function BuildInfoPage({ kind }: { kind: BuildPage }) {
  const { site } = usePage();
  const title = BUILD_PAGES[kind];
  const build = site.model.build!;
  const reports = build.attachments?.filter(a => a.kind === "native-image");
  return <Shell title={`${title} (${site.model.module.name})`} description={title}
    crumbs={[{ label: site.model.module.name, page: INDEX, symbol: true }]} heading={title} toc={[]}
    jsonLd={{ "@context": "https://schema.org", "@type": "WebPage", name: title }} meta={{ kind: "index" }}>
    <header className={css["page-head"]}><h1>{title}</h1></header>
    {kind === NATIVE_PAGE && <>
      {!!reports?.length && <section className={css.section} id="build-reports">
        <h2>Build reports</h2>
        <AttachmentList attachments={reports} />
      </section>}
      {(build.nativeConfigs ?? []).map((config, i) => <NativeSource key={`${config.artifact}:${config.name}`} id={`native-source-${i}`} config={config} />)}
    </>}
    {kind === ARTIFACTS_PAGE && (build.artifacts ?? []).map(artifact =>
      <ArtifactSection key={artifact.id} artifact={artifact} />)}
    {kind === ATTACHMENTS_PAGE && <AttachmentList attachments={build.attachments ?? []} />}
  </Shell>;
}

function AttachmentList({ attachments }: { attachments: Attachment[] }) {
  const { page } = usePage();
  if (!attachments.length) return null;
  return <ul className={css["build-attachment-list"]}>
    {attachments.map(a => {
      const path = attachmentPath(a);
      const preview = page === NATIVE_PAGE ? reportPreviewPath(a) : undefined;
      return <li className={css["build-attachment"]} key={a.file}>
        <strong>{attachmentLabel(a.kind)}</strong>
        {path ? <a href={rootOf(page) + path} download={a.name + ".zip"}>{a.name} (ZIP)</a> : <span>{a.name}</span>}
        {preview && <div className={css["build-report"]}>
          <a href={rootOf(page) + preview} data-no-prerender>Open full report</a>
          <details data-report-preview hidden>
            <summary>Preview report</summary>
            <template><iframe src={rootOf(page) + preview} title={a.name} className={css["build-report-frame"]} sandbox="allow-scripts" referrerPolicy="no-referrer" /></template>
          </details>
        </div>}
        {a.summary && <dl className={css["build-metrics"]}>
          {Object.entries(a.summary).map(([label, value]) =>
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>}
      </li>;
    })}
  </ul>;
}

const MODULE_FIELDS = ["requires", "exports", "opens", "uses", "provides"] as const;
const moduleTitle = (module: JavaModule) => (module.open ? "open module " : "") + module.name + (module.version ? "@" + module.version : "")
  + (module.release ? ` (Java ${module.release} entry)` : "");
const releaseRoots = (artifact: Artifact) => (artifact.releases ?? []).map(version => `META-INF/versions/${version}/`);
const releaseStatus = (artifact: Artifact) => artifact.multiRelease
  ? "Multi-Release: true" : "Versioned entries without Multi-Release: true";

function ArtifactSection({ artifact }: { artifact: Artifact }) {
  const { site, page } = usePage();
  const roots = releaseRoots(artifact);
  const sources = (site.model.build?.nativeConfigs ?? []).flatMap((config, index) =>
    config.artifact === artifact.id ? [{ name: config.name, index }] : []);
  return <section className={`${css.section} ${css["build-artifact"]}`} id={artifact.id}>
    <h2><code>{artifactLabel(artifact)}</code></h2>
    {sources.length > 0 && <div className={css["build-panel"]}>
      <h3>Native Image</h3>
      <ul>{sources.map(source => <li key={source.index}>
        <a href={relative(page, NATIVE_PAGE, ".html") + "#native-source-" + source.index}><code>{source.name}</code></a>
      </li>)}</ul>
    </div>}
    {!!artifact.modules?.length && <div className={css["build-panel"]}>
      <h3>JPMS</h3>
      {artifact.modules.map(module => <details key={moduleTitle(module)}>
        <summary><code>{moduleTitle(module)}</code></summary>
        <dl>{module.mainClass && <div><dt>Main class</dt><dd><TypeLink name={module.mainClass} /></dd></div>}
        {MODULE_FIELDS.map(field => module[field]?.length
          ? <div key={field}><dt>{field}</dt><dd><ul>{module[field]!.map(value => <li key={value}><code>{value}</code></li>)}</ul></dd></div>
          : null)}</dl>
      </details>)}
    </div>}
    {(roots.length > 0 || artifact.multiRelease) && <div className={css["build-panel"]}>
      <h3>Multi-release JAR</h3>
      <p>{releaseStatus(artifact)}</p>
      {!!roots.length && <ul>{roots.map(root => <li key={root}><code>{root}</code></li>)}</ul>}
    </div>}
  </section>;
}

const LEGACY = new Map([
  ["reflect-config.json", "Reflection"], ["reflection-config.json", "Reflection"], ["jni-config.json", "JNI"],
  ["proxy-config.json", "Dynamic proxies"], ["resource-config.json", "Resources"],
  ["serialization-config.json", "Serialization"], ["predefined-classes-config.json", "Predefined classes"],
  ["serialization-deny-config.json", "Serialization exclusions"], ["foreign-config.json", "Foreign function and memory"],
]);
const CATEGORIES = new Map([
  ["reflection", "Reflection"], ["jni", "JNI"], ["resources", "Resources"],
  ["bundles", "Resource bundles"], ["serialization", "Serialization"], ["proxies", "Dynamic proxies"],
  ["foreign", "Foreign function and memory"],
]);

type Registration = { label: string; types: string[]; details?: string | undefined };
type RegistrationGroup = { label: string; entries: Registration[] };
const record = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const strings = (values: unknown): string[] => Array.isArray(values)
  ? values.filter((value): value is string => typeof value === "string") : [];

function registration(value: unknown, group: string): Registration {
  if (typeof value === "string") return { label: value, types: [value] };
  if (Array.isArray(value)) {
    return { label: strings(value).join(", ") || JSON.stringify(value), types: strings(value) };
  }
  if (!record(value)) return { label: JSON.stringify(value), types: [] };
  const proxy = record(value["type"]) ? strings(value["type"]["proxy"]) : strings(value["interfaces"]);
  const key = ["type", "name", "glob", "pattern", "className"].find(k => typeof value[k] === "string");
  const name = key ? value[key] as string : undefined;
  const isType = key === "type" || key === "className" || (key === "name" && /^(Reflection|JNI|Serialization|Serializable lambdas|Serialization exclusions)$/.test(group));
  const details = Object.fromEntries(Object.entries(value).filter(([k]) => k !== key && !(proxy.length && (k === "type" || k === "interfaces"))));
  return {
    label: name ?? (proxy.length ? proxy.join(", ") : group),
    types: proxy.length ? proxy : isType && name ? [name] : [],
    details: Object.keys(details).length ? JSON.stringify(details, null, 2) : undefined,
  };
}

function registrations(config: NativeConfig): RegistrationGroup[] {
  if (config.json === undefined) return [];
  let data: unknown;
  try {
    data = JSON.parse(config.json.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(`Invalid GraalVM metadata JSON in ${config.name}`);
  }
  const legacy = LEGACY.get(config.name.split("/").at(-1) ?? "");
  const group = (label: string, values: unknown): RegistrationGroup => ({
    label, entries: (Array.isArray(values) ? values : [values]).map(value => registration(value, label)),
  });
  if (Array.isArray(data)) return data.length ? [group(legacy ?? "Registrations", data)] : [];
  if (!record(data)) throw new Error(`Expected a GraalVM metadata object or array in ${config.name}`);
  if (legacy === "Resources") {
    const resources = record(data["resources"]) ? data["resources"] : {};
    return [
      group("Resource includes", resources["includes"] ?? (Array.isArray(data["resources"]) ? data["resources"] : [])),
      group("Resource excludes", resources["excludes"] ?? []),
      group("Resource bundles", data["bundles"] ?? []),
    ].filter(g => g.entries.length);
  }
  if (legacy === "Serialization") {
    return [
      group("Serialization", data["types"] ?? []),
      group("Serializable lambdas", data["lambdaCapturingTypes"] ?? []),
      group("Serializable proxies", data["proxies"] ?? []),
    ].filter(g => g.entries.length);
  }
  return Object.entries(data).flatMap(([key, value]) => {
    if (key === "$schema" || (Array.isArray(value) && !value.length)) return [];
    return [group(CATEGORIES.get(key) ?? key, value)];
  });
}

function buildTypeLink(site: Site, name: string) {
  return site.jvmTypes.get(name) ?? site.jvmTypes.get(name.replace(/\//g, "."));
}

function TypeLink({ name }: { name: string }) {
  const { site, page } = usePage();
  const entry = buildTypeLink(site, name);
  return entry ? <a href={relative(page, entry.page, ".html")}><code>{name}</code></a> : <code>{name}</code>;
}

function NativeSource({ config, id }: { config: NativeConfig; id: string }) {
  const { site, page } = usePage();
  const artifact = site.model.build?.artifacts?.find(a => a.id === config.artifact);
  const groups = registrations(config);
  return <section className={`${css.section} ${css["build-native"]}`} id={id}>
    <h2><code>{config.name}</code></h2>
    {artifact && <p>From <a href={relative(page, ARTIFACTS_PAGE, ".html") + "#" + encodeURIComponent(artifact.id)}>{artifactLabel(artifact)}</a></p>}
    {!!config.features?.length && <div className={css["build-panel"]}>
      <h3>Native Image features</h3>
      <ul>{config.features.map(feature => <li key={feature}><TypeLink name={feature} /></li>)}</ul>
    </div>}
    {!!config.featureProviders?.length && <div className={css["build-panel"]}>
      <h3>Automatic feature service providers</h3>
      <ul>{config.featureProviders.map(provider => <li key={provider}><TypeLink name={provider} /></li>)}</ul>
    </div>}
    {config.properties && <dl className={css["build-properties"]}>
      {Object.entries(config.properties).map(([name, value]) =>
        <div key={name}><dt><code>{name}</code></dt><dd><code>{value}</code></dd></div>)}
    </dl>}
    {groups.map(g => <div key={g.label} className={css["build-panel"]}>
      <h3>{g.label} <span className={css["build-type-meta"]}>({g.entries.length})</span></h3>
      <ul>{g.entries.map(entry => {
        const title = entry.types.length ? entry.types.map((name, j) =>
          <span key={j}>{j > 0 && ", "}<TypeLink name={name} /></span>) : <code>{entry.label}</code>;
        return <li key={`${entry.label}:${entry.details ?? ""}`}>{entry.details
          ? <details><summary>{title}</summary><pre>{entry.details}</pre></details>
          : title}</li>;
      })}</ul>
    </div>)}
  </section>;
}

type Destination = (href: string) => string;
const text = (value: string) => value.replace(/[\r\n]+/g, " ").replace(/[\\`*_{}[\]()<>#!|]/g, "\\$&");
const code = (value: string) => {
  const flat = value.replace(/[\r\n]+/g, " ");
  const fence = "`".repeat(1 + Math.max(0, ...(flat.match(/`+/g) ?? []).map(run => run.length)));
  return `${fence} ${flat} ${fence}`;
};

function attachmentMarkdown(list: Attachment[], page: string, dest: Destination): string[] {
  return list.map(a => {
    const path = attachmentPath(a);
    const name = path ? `[${text(a.name)} (ZIP)](${dest(rootOf(page) + path)})` : text(a.name);
    const summary = Object.entries(a.summary ?? {}).map(([key, value]) => `${text(key)} ${text(value)}`).join(", ");
    const preview = page === NATIVE_PAGE ? reportPreviewPath(a) : undefined;
    const report = preview ? ` · [Open full report](${dest(rootOf(page) + preview)})` : "";
    return `- ${text(attachmentLabel(a.kind))} — ${name}${summary ? ` (${summary})` : ""}${report}`;
  });
}

export function buildMarkdown(site: Site, page: BuildPage, dest: Destination): string {
  const build = site.model.build!;
  const lines = [`# ${BUILD_PAGES[page]}`, ""];
  const typeLink = (name: string) => {
    const entry = buildTypeLink(site, name);
    return entry ? `[${code(name)}](${dest(relative(page, entry.page, ".md"))})` : code(name);
  };
  if (page === NATIVE_PAGE) {
    const reports = (build.attachments ?? []).filter(a => a.kind === "native-image");
    if (reports.length) lines.push("## Build reports", "", ...attachmentMarkdown(reports, page, dest), "");
    const artifacts = new Map(build.artifacts?.map(a => [a.id, a]));
    for (const config of build.nativeConfigs ?? []) {
      lines.push(`## ${code(config.name)}`, "");
      const artifact = config.artifact && artifacts.get(config.artifact);
      if (artifact) lines.push(`From [${code(artifactLabel(artifact))}](${dest(relative(page, ARTIFACTS_PAGE, ".html") + "#" + encodeURIComponent(artifact.id))})`, "");
      if (config.features?.length) lines.push("### Native Image features", "", ...config.features.map(f => `- ${typeLink(f)}`), "");
      if (config.featureProviders?.length) lines.push("### Automatic feature service providers", "", ...config.featureProviders.map(f => `- ${typeLink(f)}`), "");
      for (const [key, value] of Object.entries(config.properties ?? {})) lines.push(`- ${code(key)} — ${code(value)}`);
      if (config.properties) lines.push("");
      for (const group of registrations(config)) {
        lines.push(`### ${text(group.label)} (${group.entries.length})`, "");
        for (const entry of group.entries) {
          const label = entry.types.length ? entry.types.map(typeLink).join(", ") : code(entry.label);
          lines.push(`- ${label}${entry.details ? ` — ${code(entry.details)}` : ""}`);
        }
        lines.push("");
      }
    }
  } else if (page === ARTIFACTS_PAGE) {
    for (const artifact of build.artifacts ?? []) {
      lines.push(`## ${code(artifactLabel(artifact))}`, "");
      const sources = (build.nativeConfigs ?? []).flatMap((config, index) => config.artifact === artifact.id
        ? [`- [${code(config.name)}](${dest(relative(page, NATIVE_PAGE, ".html") + "#native-source-" + index)})`] : []);
      if (sources.length) lines.push("### Native Image", "", ...sources, "");
      if (artifact.modules?.length) lines.push("### JPMS", "");
      for (const module of artifact.modules ?? []) {
        lines.push(`- ${code(moduleTitle(module))}`);
        if (module.mainClass) lines.push(`  - Main class — ${typeLink(module.mainClass)}`);
        for (const key of MODULE_FIELDS) {
          if (module[key]?.length) lines.push(`  - ${key} — ${module[key]!.map(code).join(", ")}`);
        }
      }
      lines.push("");
      const roots = releaseRoots(artifact);
      if (roots.length || artifact.multiRelease) lines.push("### Multi-release JAR", "", releaseStatus(artifact), "", ...roots.map(r => `- ${code(r)}`), "");
    }
  } else lines.push(...attachmentMarkdown(build.attachments ?? [], page, dest));
  return lines.join("\n").trimEnd() + "\n";
}
