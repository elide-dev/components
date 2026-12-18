import type * as React from "react";
import { displayFileName, languageOfPath } from "@elide-dev/code-core/languages";
import { splitSourcePath, type JvmSourceName } from "@elide-dev/code-core/source-path";
import { sourcePathClasses as css } from "../lib/styles/source-path";
import { useSourceName } from "../lib/source-names";
import { cn } from "../lib/utils";
import { LanguageMark } from "./language-mark";

export interface SourcePathProps {
  path: string;
  /** A line or position, drawn after the name in the folder's shade. */
  suffix?: React.ReactNode;
  className?: string;
  title?: string;
}

/** Copying a name that reads as a type copies its path, the identity a reader can open. */
function copyPath(path: string) {
  return (event: React.ClipboardEvent<HTMLElement>) => {
    const selection = getSelection();
    if (!selection || selection.isCollapsed || !event.currentTarget.contains(selection.anchorNode)
      || !event.currentTarget.contains(selection.focusNode)) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", path);
  };
}

/**
 * A path shaded from dim to bright: the source root a reader skips, the package or folder, then the file name. When
 * it does not fit, the folders give way first, so the file name and line always show; the full path is its title.
 *
 * A Java, Kotlin, Scala or Groovy source under a source root reads as its type, `com.acme.billing.Currency`, with its
 * package trimmed from the left when it does not fit; its title and anything copied from it stay the path.
 */
function JvmPath({ path, jvm, suffix, className, title }: SourcePathProps & { jvm: JvmSourceName }) {
  const language = languageOfPath(path);
  return (
    <bdi dir="ltr" className={cn(css.path, className)} title={title ?? path} onCopy={copyPath(path)} data-path={path}>
      {(jvm.module || jvm.qualifier) && (
        // The module leaves whole when the two do not fit, then the package trims from its start: never "… ·".
        <span className={css.leadJvm}>
          {jvm.module && <span className={css.module}>{jvm.module} · </span>}
          {jvm.qualifier && <span className={css.leadStart}><bdi dir="ltr" className={css.folder}>{jvm.qualifier}.</bdi></span>}
        </span>
      )}
      <span className={css.tail}>
        <span className={css.name}>{jvm.name}</span>
        {hasSuffix(suffix) && <span className={css.suffix}>{suffix}</span>}
        {/* Two sources that read the same are told apart by their language. */}
        {jvm.ambiguous && language && <LanguageMark language={language} className={css.mark} />}
      </span>
    </bdi>
  );
}

const hasSuffix = (suffix: React.ReactNode) => suffix !== undefined && suffix !== null && suffix !== false;

/**
 * A path shaded from dim to bright: the source root a reader skips, the package or folder, then the file name. When
 * it does not fit, the folders give way first, so the file name and line always show; the full path is its title.
 * Java, Kotlin and Python names drop their extension; JavaScript, TypeScript, WebAssembly and the rest keep it.
 *
 * A Java, Kotlin, Scala or Groovy source under a source root reads as its type, `com.acme.billing.Currency`, with its
 * package trimmed from the left when it does not fit; its title and anything copied from it stay the path.
 */
export function SourcePath({ path, suffix, className, title }: SourcePathProps) {
  const jvm = useSourceName(path);
  if (jvm) return <JvmPath path={path} jvm={jvm} suffix={suffix} {...(className ? { className } : {})} {...(title === undefined ? {} : { title })} />;
  const [root, folder, name] = splitSourcePath(path);
  const shown = displayFileName(name);
  return (
    <bdi dir="ltr" className={cn(css.path, className)} title={title ?? path} {...(shown === name ? {} : { onCopy: copyPath(path) })}>
      {(root || folder) && (
        <span className={css.lead}>
          {root && <span className={css.root}>{root}</span>}
          {folder && <span className={css.folder}>{folder}</span>}
        </span>
      )}
      <span className={css.tail}>
        <span className={css.name}>{shown}</span>
        {hasSuffix(suffix) && <span className={css.suffix}>{suffix}</span>}
      </span>
    </bdi>
  );
}
