import { cardGridClasses as css } from "../lib/styles/card-grid";
import * as React from "react";
import { ExternalLink } from "../lib/icons";
import { cn } from "../lib/utils";

/**
 * FeatureCard — an icon-chip card that links (or triggers a callback) into a
 * section: category tiles on the API landing page, the mobile "Start here"
 * list. Renders as an anchor when `href` is given, otherwise a clickable
 * `div` so a caller can drive navigation itself via `onSelect`.
 */
export interface FeatureCardProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  href?: string;
  icon?: React.ReactNode;
  /** Trailing indicator, e.g. a count `Badge`. */
  badge?: React.ReactNode;
  /** Opens `href` in a new tab and shows an external-link glyph. */
  external?: boolean;
  onSelect?: () => void;
}

const cardBase =
  css.cardBase;
const cardInteractive =
  css.cardInteractive;

export function FeatureCard({
  title,
  description,
  href,
  icon,
  badge,
  external,
  onSelect,
  className,
  ...props
}: FeatureCardProps) {
  const interactive = Boolean(href || onSelect);
  const cardClassName = cn(cardBase, interactive && cardInteractive, className);

  const content = (
    <>
      {icon ? (
        <span className={css.icon}>
          {icon}
        </span>
      ) : null}
      <div className={css.header}>
        <span className={css.title}>{title}</span>
        {external ? (
          <ExternalLink aria-hidden className={css.externalLink} />
        ) : null}
        {badge ? <span className={css.badge}>{badge}</span> : null}
      </div>
      {description ? (
        <p className={css.description}>{description}</p>
      ) : null}
    </>
  );

  if (href) {
    return (
      <a
        data-slot="feature-card"
        href={href}
        onClick={onSelect}
        className={cardClassName}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        {...props}
      >
        {content}
      </a>
    );
  }

  return (
    <div
      data-slot="feature-card"
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={
        onSelect
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect();
              }
            }
          : undefined
      }
      className={cardClassName}
      {...props}
    >
      {content}
    </div>
  );
}

/**
 * CardGrid — responsive wrapper for `FeatureCard`s (or arbitrary children):
 * the "Browse by category" API grid, the mobile "Start here" stack.
 * Uses its available inline size, including inside narrow sidebars and panels.
 * `columns` is the maximum count; each card keeps a useful minimum width.
 */
export interface CardGridProps extends React.HTMLAttributes<HTMLDivElement> {
  columns?: 1 | 2 | 3;
}

export function CardGrid({ columns = 3, className, style, children, ...props }: CardGridProps) {
  return (
    <div
      className={cn(css.grid, className)}
      style={{ "--eld-card-columns": columns, ...style } as React.CSSProperties}
      {...props}
    >
      {children}
    </div>
  );
}
