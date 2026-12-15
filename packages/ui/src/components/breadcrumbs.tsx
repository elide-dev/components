import { breadcrumbsClasses as css } from "../lib/styles/breadcrumbs";
import { useLandmarkMessages } from "../i18n/landmarks";
import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "../lib/utils";

/**
 * Breadcrumbs — the trail above a docs page title (e.g. Runtime › Guides ›
 * Debugging). The final segment is the current page; earlier segments link when
 * given an `href`.
 */
export interface BreadcrumbSegment {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps extends React.ComponentProps<"nav"> {
  segments: BreadcrumbSegment[];
}

export function Breadcrumbs({ segments, className, ...props }: BreadcrumbsProps) {
  const landmarks = useLandmarkMessages();
  return (
    <nav data-eld-landmark="breadcrumbs" aria-label={landmarks.breadcrumbs.navLabel} className={cn(css.root, className)} {...props}>
      <ol className={css.list}>
        {segments.map((segment, i) => {
          const isLast = i === segments.length - 1;
          return (
            <li key={segment.href ?? segment.label} className={css.list}>
              {isLast ? (
                <span aria-current="page" className={css.current}>
                  {segment.label}
                </span>
              ) : segment.href ? (
                <a
                  href={segment.href}
                  className={css.link}
                >
                  {segment.label}
                </a>
              ) : (
                <span className={css.separator}>{segment.label}</span>
              )}
              {isLast ? null : (
                <ChevronRight aria-hidden className={css.chevron} />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
