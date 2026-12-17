import type * as React from "react";
import { splitSourcePath } from "@elide-dev/code-core/source-path";
import { sourcePathClasses as css } from "../lib/styles/source-path";
import { cn } from "../lib/utils";

export interface SourcePathProps {
  path: string;
  /** A line or position, drawn after the name in the folder's shade. */
  suffix?: React.ReactNode;
  className?: string;
  title?: string;
}

/**
 * A path shaded from dim to bright: the source root a reader skips, the package or folder, then the file name. One
 * unbroken run of text, so it copies and wraps as the path it is.
 */
export function SourcePath({ path, suffix, className, title }: SourcePathProps) {
  const [root, folder, name] = splitSourcePath(path);
  return (
    <bdi dir="ltr" className={cn(css.path, className)} title={title}>
      {root && <span className={css.root}>{root}</span>}
      {folder && <span className={css.folder}>{folder}</span>}
      <span className={css.name}>{name}</span>
      {suffix !== undefined && suffix !== null && suffix !== false && <span className={css.suffix}>{suffix}</span>}
    </bdi>
  );
}
