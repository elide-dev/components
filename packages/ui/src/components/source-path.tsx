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
 * A path shaded from dim to bright: the source root a reader skips, the package or folder, then the file name. When
 * it does not fit, the folders give way first, so the file name and line always show; the full path is its title.
 */
export function SourcePath({ path, suffix, className, title }: SourcePathProps) {
  const [root, folder, name] = splitSourcePath(path);
  const hasSuffix = suffix !== undefined && suffix !== null && suffix !== false;
  return (
    <bdi dir="ltr" className={cn(css.path, className)} title={title ?? path}>
      {(root || folder) && (
        <span className={css.lead}>
          {root && <span className={css.root}>{root}</span>}
          {folder && <span className={css.folder}>{folder}</span>}
        </span>
      )}
      <span className={css.tail}>
        <span className={css.name}>{name}</span>
        {hasSuffix && <span className={css.suffix}>{suffix}</span>}
      </span>
    </bdi>
  );
}
