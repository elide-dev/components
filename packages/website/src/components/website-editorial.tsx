import type { ReactNode } from "react";
import { websiteClasses as css } from "../lib/styles/website";
import { cn } from "@elide-dev/components";
import type { ContainerProps } from "./website-layout";

export interface ArticleHeaderProps {
  title: string;
  meta: ReactNode;
  summary?: ReactNode;
  artwork?: ReactNode;
  className?: string;
}

export function ArticleHeader({ title, meta, summary, artwork, className }: ArticleHeaderProps) {
  return (
    <header className={cn(css.article, className)}>
      <div className={css.meta}>{meta}</div>
      <h1>{title}</h1>
      {summary && <div className={css.lead}>{summary}</div>}
      {artwork}
    </header>
  );
}

export interface BlogCardProps extends ArticleHeaderProps {
  href: string;
}

export function BlogCard({ title, href, meta, summary, artwork, className }: BlogCardProps) {
  return (
    <article className={cn(css.card, className)}>
      {artwork}
      <div className={css.meta}>{meta}</div>
      <h2><a href={href}>{title}</a></h2>
      {summary}
    </article>
  );
}

export function BlogGrid({ children, className }: ContainerProps) {
  return <div className={cn(css.posts, className)}>{children}</div>;
}

export interface ReleaseTimelineProps {
  releases: readonly { id: string; version: string; dateTime: string; date: string; content: ReactNode }[];
  className?: string;
}

/** Use the same ids as the release variant of TableOfContents. */
export function ReleaseTimeline({ releases, className }: ReleaseTimelineProps) {
  return (
    <ol className={cn(css.timeline, className)}>
      {releases.map(({ id, version, dateTime, date, content }) => (
        <li key={id} id={id}>
          <time dateTime={dateTime}>{date}</time>
          <div><h2><a href={`#${id}`}>{version}</a></h2>{content}</div>
        </li>
      ))}
    </ol>
  );
}
