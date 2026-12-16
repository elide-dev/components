import { useId, type ReactNode } from "react";
import { websiteClasses as css } from "../lib/styles/website";
import { cn } from "@elide-dev/components";

export interface ContainerProps {
  children: ReactNode;
  className?: string;
}

export function Container({ children, className }: ContainerProps) {
  return <div className={cn(css.container, className)}>{children}</div>;
}

export interface MarketingNavProps {
  label: string;
  brand: ReactNode;
  links: ReactNode;
  actions?: ReactNode;
  /** Localized disclosure label on compact screens. */
  menu: string;
  className?: string;
}

/** A static shell. Disclosure works before hydration and hosts own the link markup. */
export function MarketingNav({ label, brand, links, actions, menu, className }: MarketingNavProps) {
  return (
    <nav aria-label={label} className={cn(css.nav, className)}>
      <Container className={css.navRow}>
        {brand}
        <div className={css.desktop}>{links}</div>
        <div className={css.actions}>{actions}</div>
        <details className={css.mobile}>
          <summary>{menu}</summary>
          <div className={css.flyout}>{links}</div>
        </details>
      </Container>
    </nav>
  );
}

export function AnnouncementBar({ children, className }: ContainerProps) {
  return <div className={cn(css.notice, className)}>{children}</div>;
}

export interface MarketingHeroProps {
  eyebrow?: ReactNode;
  heading: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function MarketingHero({ eyebrow, heading, description, actions, children, className }: MarketingHeroProps) {
  return (
    <Container className={cn(css.hero, className)}>
      {eyebrow && <div className={css.kicker}>{eyebrow}</div>}
      <h1>{heading}</h1>
      {description && <div className={css.lead}>{description}</div>}
      {actions && <div className={css.actions}>{actions}</div>}
      {children && <div className={css.stage}>{children}</div>}
    </Container>
  );
}

export interface FeatureSectionProps extends MarketingHeroProps {
  id: string;
  split?: boolean;
}

export function FeatureSection({ id, eyebrow, heading, description, actions, children, split, className }: FeatureSectionProps) {
  const title = useId();
  return (
    <section id={id} aria-labelledby={title} className={cn(css.section, className)}>
      <Container className={split ? css.split : css.stack}>
        <header className={css.heading}>
          {eyebrow && <div className={css.kicker}>{eyebrow}</div>}
          <h2 id={title}>{heading}</h2>
          {description && <div className={css.lead}>{description}</div>}
          {actions && <div className={css.actions}>{actions}</div>}
        </header>
        {children && <div className={css.visual}>{children}</div>}
      </Container>
    </section>
  );
}

export interface MarketingFooterProps {
  brand: ReactNode;
  groups: readonly { title: string; links: ReactNode }[];
  legal: ReactNode;
  controls?: ReactNode;
  className?: string;
}

export function MarketingFooter({ brand, groups, legal, controls, className }: MarketingFooterProps) {
  return (
    <footer className={cn(css.footer, className)}>
      <Container>
        <div className={css.grid}>
          <div>{brand}</div>
          {groups.map(group => <div className={css.column} key={group.title}><strong>{group.title}</strong>{group.links}</div>)}
        </div>
        <div className={css.legal}>{legal}{controls}</div>
      </Container>
    </footer>
  );
}

export interface LogoStripProps {
  label: string;
  items: readonly { name: string; logo?: ReactNode; href?: string }[];
  className?: string;
}

/** Logos should be decorative. The visible name also labels each link. */
export function LogoStrip({ items, label, className }: LogoStripProps) {
  return (
    <ul aria-label={label} className={cn(css.logos, className)}>
      {items.map(({ name, logo, href }) => {
        const content = <>{logo}{name}</>;
        return <li key={name}>{href ? <a href={href}>{content}</a> : <span>{content}</span>}</li>;
      })}
    </ul>
  );
}

export function IntegrationGrid({ className, ...props }: LogoStripProps) {
  return <LogoStrip className={cn(css.integrations, className)} {...props} />;
}

export interface FaqProps {
  items: readonly { question: string; answer: ReactNode }[];
  className?: string;
}

export function Faq({ items, className }: FaqProps) {
  return (
    <div className={cn(css.faq, className)}>
      {items.map(({ question, answer }) => (
        <details key={question}><summary>{question}</summary><div>{answer}</div></details>
      ))}
    </div>
  );
}
