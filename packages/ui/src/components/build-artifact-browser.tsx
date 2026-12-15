import { buildArtifactBrowserClasses as css } from "../lib/styles/build-artifact-browser";
import { BuildAttachments, JvmArtifactDetails, type BuildAttachmentsProps, type JvmArtifactDetailsProps } from "./doclet";
import { useLayoutEffect, useRef, useState } from "react";
import { Explorer, type ExplorerLabels } from "../lib/explorer";
import { control, linkStyle, panel } from "../lib/explorer-styles";
import { cn } from "../lib/utils";

interface Link { label: string; href: string }

export interface ArtifactBuild {
  id: string;
  record: Link;
  incomplete?: boolean;
  classes: readonly { id: string; module: string; name: string; artifactId?: string; href?: string }[];
  artifacts: readonly { id: string; file: Link; task?: Link; jvm?: JvmArtifactDetailsProps; reports?: BuildAttachmentsProps }[];
}

export interface BuildArtifactBrowserProps {
  builds: readonly ArtifactBuild[];
  labels: ExplorerLabels & { incomplete: string; back: string };
  className?: string;
}

/** Resolve producers exclusively within the selected build. Filenames are presentation only. */
export function BuildArtifactBrowser({ builds, labels, className }: BuildArtifactBrowserProps) {
  const [selection, setSelection] = useState<string>();
  const [detail, setDetail] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  useLayoutEffect(() => {
    if (moveFocus.current) (detail ? back : opener).current?.focus();
    moveFocus.current = false;
  }, [detail]);

  const rows = builds.flatMap(build => build.classes.map(item => ({
    id: JSON.stringify([build.id, item.id]), groups: [build.id, item.module], label: item.name, build, item,
  })));
  const selected = rows.find(row => row.id === selection);
  const build = selected?.build;
  const item = selected?.item;
  const artifact = build?.artifacts.find(entry => entry.id === item?.artifactId);

  return (
    <div className={cn(css.layout, className)}>
      {builds.filter(entry => entry.incomplete).map(entry => <p key={entry.id} className={css.description}>
        {entry.id} · {labels.incomplete}
      </p>)}
      <div hidden={!!(detail && artifact)}>
        <Explorer items={rows} labels={labels} selectedId={selection} onSelect={id => { setSelection(id); setDetail(false); }} />
      </div>
      {build && item && (
        <div className={panel}>
          <bdi className={css.bdi}>{build.id} / {item.module} / {item.name}</bdi>
          {item.href && <a className={linkStyle} href={item.href}>{item.name}</a>}
          {!artifact ? <p role="status">{labels.missing} · {item.artifactId}</p> : (
            <>
              <button type="button" className={control} hidden={detail} ref={opener} onClick={() => {
                moveFocus.current = true;
                setDetail(true);
              }}>{artifact.file.label} · {artifact.id}</button>
              {detail && <>
                <button type="button" className={control} ref={back} onClick={() => {
                  moveFocus.current = true;
                  setDetail(false);
                }}>{labels.back}</button>
                <code>{artifact.id}</code>
                <a className={linkStyle} href={artifact.file.href}>{artifact.file.label}</a>
                {artifact.task ? <a className={linkStyle} href={artifact.task.href}>{artifact.task.label}</a> : labels.missing}
                {artifact.jvm && <JvmArtifactDetails {...artifact.jvm} />}
                {artifact.reports && <BuildAttachments {...artifact.reports} />}
              </>}
            </>
          )}
          <a className={linkStyle} href={build.record.href}>{build.record.label}</a>
        </div>
      )}
    </div>
  );
}
