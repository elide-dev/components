import { pageFooterNavClasses as css } from "../lib/styles/page-footer-nav";
import { navigationClasses as styles } from "../lib/navigation-styles";
import { useLandmarkMessages } from "../i18n/landmarks";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { ArrowLeft, ArrowRight } from "../lib/icons";
import { cn } from "../lib/utils";

/**
 * PageFooterNav — the prev/next cards at the bottom of a docs page. Either side
 * may be omitted; a lone `next` stays right-aligned.
 */
export interface PageFooterNavLink {
  label: string;
  href: string;
}

export interface PageFooterNavProps extends React.ComponentProps<"nav"> {
  prev?: PageFooterNavLink;
  next?: PageFooterNavLink;
}

const cardBase = `group ${styles.pageCard}`;

export function PageFooterNav({ prev, next, className, ...props }: PageFooterNavProps) {
  const m = useMessages();
  const landmarks = useLandmarkMessages();
  return (
    <nav
      data-eld-landmark="page-footer-nav"
      aria-label={landmarks.pageFooterNav.navLabel}
      className={cn(css.root, className)}
      {...props}
    >
      {prev ? (
        <a href={prev.href} className={cardBase}>
          <span className={css.label}>
            <ArrowLeft aria-hidden className={css.arrow} />
            {m.pageFooterNav.previous}
          </span>
          <span className={css.title}>{prev.label}</span>
        </a>
      ) : (
        <span aria-hidden className={css.spacer} />
      )}
      {next ? (
        <a href={next.href} className={`${cardBase} ${styles.pageNext}`}>
          <span className={css.label}>
            {m.pageFooterNav.next}
            <ArrowRight aria-hidden className={css.arrow} />
          </span>
          <span className={css.title}>{next.label}</span>
        </a>
      ) : (
        <span aria-hidden className={css.spacer} />
      )}
    </nav>
  );
}
