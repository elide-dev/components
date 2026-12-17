import { sidebarClasses as css } from "../lib/styles/sidebar";
import { useLandmarkMessages } from "../i18n/landmarks";
import * as React from "react";
import { Check, ChevronDown, ExternalLink } from "../lib/icons";
import { mergeClassName } from "../lib/utils";
import { Badge } from "./badge";
import { useMessages } from "../i18n/context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";

/**
 * Sidebar — the left nav column on docs pages: a `SectionSwitcher` (jumps
 * between top-level doc sections, e.g. Runtime ↔ Toolchain) above a static
 * stack of labeled `SidebarGroup`s. Purely presentational — callers own
 * routing and pass `active`/`comingSoon` per item.
 */
export interface SidebarSection {
  id: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

export interface SectionSwitcherProps extends React.ComponentProps<"button"> {
  sections: SidebarSection[];
  activeId: string;
  onSectionChange?: ((id: string) => void) | undefined;
}

export function SectionSwitcher({
  sections,
  activeId,
  onSectionChange,
  className,
  ...props
}: SectionSwitcherProps) {
  const active = sections.find((section) => section.id === activeId) ?? sections[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className={mergeClassName(css.switcher, className)}
            {...props}
          >
            <span className={css.currentSection}>
              {active?.icon ? (
                <span className={css.sectionIcon}>
                  {active.icon}
                </span>
              ) : null}
              <span className={css.sectionInfo}>
                <span className={css.sectionName}>
                  {active?.title}
                </span>
                {active?.subtitle ? (
                  <span className={css.sectionDescription}>
                    {active.subtitle}
                  </span>
                ) : null}
              </span>
            </span>
            <ChevronDown aria-hidden className={css.caret} />
          </button>
        }
      />
      <DropdownMenuContent align="start" className={css.menu}>
        {sections.map((section) => (
          <DropdownMenuItem
            key={section.id}
            onClick={() => onSectionChange?.(section.id)}
            className={css.menuItem}
          >
            {section.icon ? (
              <span className={css.itemIcon}>
                {section.icon}
              </span>
            ) : null}
            <span className={css.sectionInfo}>
              <span className={css.itemName}>{section.title}</span>
              {section.subtitle ? (
                <span className={css.itemDescription}>{section.subtitle}</span>
              ) : null}
            </span>
            {section.id === activeId ? (
              <Check aria-hidden className={css.check} />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface SidebarItemProps {
  label: string;
  href?: string;
  active?: boolean;
  /** Opens in a new tab and shows a trailing external-link icon. */
  external?: boolean;
  /** Renders muted with a "Soon" marker instead of a navigable link. */
  comingSoon?: boolean;
  onSelect?: () => void;
}

const activeItem = `${css.itemLink} ${css.activeLink}`;
const inactiveItem = `${css.itemLink} ${css.inactiveLink}`;

function sidebarItem({ label, href, active, external, comingSoon, onSelect }: SidebarItemProps, comingSoonLabel: string, key?: React.Key) {
  if (comingSoon) {
    return (
      <span
        key={key}
        aria-disabled="true"
        className={css.itemLabel}
      >
        {label}
        <Badge variant="neutral" size="sm" className={css.badge}>
          {comingSoonLabel}
        </Badge>
      </span>
    );
  }

  return (
    <a
      key={key}
      href={href}
      aria-current={active ? "page" : undefined}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      onClick={onSelect}
      className={active ? activeItem : inactiveItem}
    >
      {label}
      {external ? <ExternalLink aria-hidden className={css.externalLink} /> : null}
    </a>
  );
}

/** Standalone item; groups share one localization subscription for their rows. */
export function SidebarItem(props: SidebarItemProps) {
  const m = useMessages();
  return <>{sidebarItem(props, m.sidebar.comingSoon)}</>;
}

export interface SidebarGroupProps extends React.ComponentProps<"div"> {
  label: string;
  items: SidebarItemProps[];
}

export function SidebarGroup({ label, items, className, ...props }: SidebarGroupProps) {
  const m = useMessages();
  return (
    <div className={mergeClassName(css.group, className)} {...props}>
      <div className={css.groupTitle}>
        {label}
      </div>
      {items.map((item) => (
        sidebarItem(item, m.sidebar.comingSoon, item.label)
      ))}
    </div>
  );
}

const MemoSidebarGroup = React.memo(SidebarGroup);

export interface SidebarProps extends Omit<React.ComponentProps<"nav">, "onSelect"> {
  sections: SidebarSection[];
  activeSectionId: string;
  onSectionChange?: (id: string) => void;
  groups: { label: string; items: SidebarItemProps[] }[];
}

export function Sidebar({
  sections,
  activeSectionId,
  onSectionChange,
  groups,
  className,
  ...props
}: SidebarProps) {
  const landmarks = useLandmarkMessages();
  return (
    <nav
      data-eld-landmark="sidebar"
      aria-label={landmarks.sidebar.navLabel}
      className={mergeClassName(css.root, className)}
      {...props}
    >
      <SectionSwitcher sections={sections} activeId={activeSectionId} onSectionChange={onSectionChange} />
      {groups.map((group) => (
        <MemoSidebarGroup key={group.label} label={group.label} items={group.items} />
      ))}
    </nav>
  );
}
