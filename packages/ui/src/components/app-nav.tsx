import { appNavClasses as css } from "../lib/styles/app-nav";
import { useLandmarkMessages } from "../i18n/landmarks";
import { useLocale } from "../i18n/locale-context";
import * as React from "react";
import { ChevronDown, Globe, History, Search, Sparkles, Sun } from "lucide-react";
import { mergeClassName } from "../lib/utils";
import { Button } from "./button";
import { ElideMark, ElideWordmark } from "./elide-logo";
import { useMessages } from "../i18n/context";

const activeLink = css.link + " " + css.activeLink;
const inactiveLink = css.link + " " + css.inactiveLink;

/**
 * AppNav — the 56px top nav bar present on every docs page: brand + "DOCS"
 * pill, primary section links, a search trigger, and the theme/locale/
 * changelog/install cluster. Purely presentational — callers own routing,
 * theme state, and the search/locale overlays; this just renders the bar and
 * fires callbacks.
 */
export interface NavLink {
  label: string;
  href: string;
  active?: boolean;
}

export interface AppNavProps extends React.ComponentProps<"nav"> {
  links: NavLink[];
  /** Defaults to a text/mark fallback — pass your own logo element to override. */
  logo?: React.ReactNode;
  searchPlaceholder?: string;
  /** Current locale label shown in the switcher (e.g. "EN"). */
  locale?: string;
  installHref?: string;
  changelogHref?: string;
  onSearchClick?: () => void;
  onThemeToggle?: () => void;
  onLocaleClick?: () => void;
}

/**
 * The nav's brand lockup: the hexagon badge beside the standalone wordmark.
 *
 * This is composed here rather than reaching for `<ElideLogo form="full" />`
 * because the two are different artwork. The official full lockup pairs an
 * *outlined* glyph with a narrower wordmark; the nav has always used the filled
 * badge and the wider wordmark cut, and that is what ships on every docs page.
 * To adopt the official lockup instead, pass `logo={<ElideLogo variant="blend"
 * height={24} />}`.
 */
const defaultLogo = (
  <span className={css.brand}>
    {/* The mark carries the accessible name, so the wordmark beside it is
        decorative — otherwise the brand would be announced twice. */}
    <ElideMark className={css.mark} />
    <ElideWordmark aria-hidden className={css.wordmark} />
  </span>
);

export const AppNav = React.memo(function AppNav({
  links,
  logo,
  searchPlaceholder,
  locale,
  installHref = "/install",
  changelogHref = "/changelog",
  onSearchClick,
  onThemeToggle,
  onLocaleClick,
  className,
  ...props
}: AppNavProps) {
  const m = useMessages();
  const landmarks = useLandmarkMessages();
  const language = useLocale().locale;
  const currentLocale = locale ?? language.toUpperCase();
  return (
    <nav
      data-eld-landmark="app-nav"
      aria-label={landmarks.appNav.navLabel}
      className={mergeClassName(css.root, className)}
      {...props}
    >
      <div className={css.brandGroup}>
        {logo ?? defaultLogo}
        <span className={css.version}>
          {m.appNav.docsBadge}
        </span>
      </div>

      <span aria-hidden className={css.divider} />

      <div className={css.links}>
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            aria-current={link.active ? "page" : undefined}
            className={link.active ? activeLink : inactiveLink}
          >
            {link.label}
          </a>
        ))}
      </div>

      <span className={css.spacer} />

      <button
        type="button"
        onClick={onSearchClick}
        className={css.searchButton}
      >
        <Search aria-hidden className={css.searchIcon} />
        <span className={css.searchLabel}>{searchPlaceholder ?? m.appNav.searchPlaceholder}</span>
        <Sparkles aria-hidden className={css.sparkle} />
        <kbd className={css.shortcut}>
          ⌘K
        </kbd>
      </button>

      <button
        type="button"
        onClick={onThemeToggle}
        aria-label={m.appNav.toggleTheme}
        className={css.themeButton}
      >
        <Sun aria-hidden className={css.sun} />
      </button>

      <button
        type="button"
        onClick={onLocaleClick}
        aria-label={`${m.appNav.language}: ${currentLocale}`}
        className={css.localeButton}
      >
        <Globe aria-hidden className={css.globe} />
        <bdi>{currentLocale}</bdi>
        <ChevronDown aria-hidden className={css.caret} />
      </button>

      {/* The render-prop anchors get their visible text merged in by Button at
          runtime; the aria-label keeps them labelled for static analysis and
          mirrors the visible text exactly. */}
      <Button
        variant="changelog"
        size="sm"
        render={<a href={changelogHref} aria-label={m.appNav.changelog} />}
      >
        <History aria-hidden className={css.globe} />
        {m.appNav.changelog}
      </Button>

      <Button
        variant="gradient"
        size="sm"
        render={<a href={installHref} aria-label={m.appNav.install} />}
      >
        {m.appNav.install}
      </Button>
    </nav>
  );
});
