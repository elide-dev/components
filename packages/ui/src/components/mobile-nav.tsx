import { mobileNavClasses as css } from "../lib/styles/mobile-nav";
import { useLandmarkMessages } from "../i18n/landmarks";
import { formatMessage, isolateText } from "../i18n/format";
import { useLocale } from "../i18n/locale-context";
import * as React from "react";
import { History, Menu, Search, Sparkle } from "lucide-react";
import { mergeClassName } from "../lib/utils";
import { Button } from "./button";
import { Sheet, SheetTrigger, SheetContent } from "./sheet";
import { useMessages } from "../i18n/context";

const activeLink = css.link + " " + css.activeLink;
const inactiveLink = css.link + " " + css.inactiveLink;

/**
 * MobileNav — the docs shell at phone width (mockup 3b): a condensed top app
 * bar, a slide-in section drawer (built on the shipped `Sheet`), and a
 * persistent bottom "Search or ask" bar. Data-driven and presentational —
 * callers own routing (`href`s) and the search/AI action.
 */
export interface MobileNavItem {
  label: string;
  href?: string;
  active?: boolean;
}

export interface MobileNavGroup {
  label: string;
  items: MobileNavItem[];
}

export interface MobileNavSection {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

export interface MobileNavProps extends Omit<React.ComponentProps<"div">, "onSearch"> {
  /** Grouped drawer links, e.g. "Introduction" / "By language". */
  groups: MobileNavGroup[];
  /** The current section's header, shown atop the drawer (e.g. "Start"). */
  section?: MobileNavSection;
  /** Brand slot rendered in the app bar (logo + wordmark, a "DOCS" pill, …). */
  logo?: React.ReactNode;
  /** Fired by the app-bar search icon and the bottom search pill. */
  onSearch?: () => void;
  /** Renders the drawer footer as a link when set, a plain button otherwise. */
  changelogHref?: string;
  searchPlaceholder?: string;
  /** Controlled drawer state; falls back to internal state when omitted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function MobileNav({
  groups,
  section,
  logo,
  onSearch,
  changelogHref,
  searchPlaceholder,
  open,
  onOpenChange,
  className,
  children,
  ...props
}: MobileNavProps) {
  const m = useMessages();
  const landmarks = useLandmarkMessages();
  const { direction } = useLocale();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const drawerOpen = open ?? internalOpen;
  const setDrawerOpen = React.useCallback(
    (next: boolean) => {
      if (open === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [open, onOpenChange],
  );

  return (
    <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
      <div className={mergeClassName(css.root, className)} {...props}>
        <header className={css.header}>
          <SheetTrigger
            render={
              <Button
                variant="outline"
                size="icon"
                aria-label={m.mobileNav.openNavigation}
                className={drawerOpen ? css.menuButton : undefined}
              />
            }
          >
            <Menu aria-hidden className={css.menuIcon} />
          </SheetTrigger>
          <div className={css.toolbar}>{logo}</div>
          <Button variant="outline" size="icon" aria-label={m.mobileNav.searchLabel} onClick={onSearch}>
            <Search aria-hidden className={css.searchIcon} />
          </Button>
        </header>

        {children}

        <div className={css.footer}>
          <button
            type="button"
            onClick={onSearch}
            className={css.searchButton}
          >
            <Search aria-hidden className={css.searchButtonIcon} />
            <span className={css.searchLabel}>{searchPlaceholder ?? m.mobileNav.searchPlaceholder}</span>
            <Sparkle aria-hidden className={css.sparkle} />
          </button>
        </div>
      </div>

      <SheetContent
        side="start"
        showCloseButton={false}
        aria-label={section?.title ? formatMessage(m.mobileNav.sectionNavigation, { section: direction === "rtl" ? isolateText(section.title) : section.title }) : m.mobileNav.dialogLabel}
        className={css.sheet}
      >
        {section ? (
          <div className={css.brand}>
            {section.icon ? (
              <span
                aria-hidden
                className={css.brandIcon}
              >
                {section.icon}
              </span>
            ) : null}
            <div>
              <div className={css.title}>{section.title}</div>
              {section.subtitle ? (
                <div className={css.subtitle}>{section.subtitle}</div>
              ) : null}
            </div>
          </div>
        ) : null}

        <nav data-eld-landmark="mobile-nav" aria-label={landmarks.mobileNav.navLabel} className={css.nav}>
          <DrawerLinks groups={groups} />
        </nav>

        <Button
          variant="changelog"
          className={css.historyButton}
          render={
            changelogHref ? <a href={changelogHref} aria-label={m.mobileNav.changelog} /> : undefined
          }
        >
          <History aria-hidden className={css.historyIcon} />
          {m.mobileNav.changelog}
        </Button>
      </SheetContent>
    </Sheet>
  );
}

// Base UI only mounts this subtree while the drawer is present. Closed
// mobile headers do not allocate a React element for every page in the book.
const DrawerLinks = React.memo(function DrawerLinks({ groups }: Pick<MobileNavProps, "groups">) {
  return (
    <>
      {groups.map((group) => (
        <div key={group.label} className={css.group}>
          <div className={css.groupTitle}>
            {group.label}
          </div>
          {group.items.map((item) => {
            const linkClassName = item.active ? activeLink : inactiveLink;
            return item.href ? (
              <a
                key={item.label}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={linkClassName}
              >
                {item.label}
              </a>
            ) : (
              <span
                key={item.label}
                aria-current={item.active ? "page" : undefined}
                className={linkClassName}
              >
                {item.label}
              </span>
            );
          })}
        </div>
      ))}
    </>
  );
});
