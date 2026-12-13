// Generated from en.json. Run bun run i18n:generate; do not edit.
export const codeMessages = {
  "codeBlock": {
    "copy": "Copy",
    "copied": "Copied",
    "terminal": "Terminal",
    "text": "text",
    "lines": "Lines: {count}",
    "wrap": "Wrap lines",
    "added": "Added",
    "removed": "Removed",
    "breakpoint": "Breakpoint",
    "currentLine": "Current line",
    "warning": "Warning",
    "error": "Error",
    "showMore": "Show {count} more lines",
    "showLess": "Show fewer lines",
    "line": "Line {n}",
    "note": "Note {n}",
    "folded": "{count} lines hidden",
    "files": "Files",
    "covered": "Covered",
    "notCovered": "Not covered",
    "partiallyCovered": "Partially covered",
    "samples": "{percent} of samples"
  },
  "codeSample": {
    "code": "Code",
    "output": "Output",
    "panel": "Panel {n}"
  },
  "terminal": {
    "copyCommands": "Copy commands",
    "recording": "Terminal recording",
    "play": "Play",
    "pause": "Pause",
    "restart": "Restart",
    "speed": "Playback speed: {speed}",
    "seek": "Playback position",
    "position": "{elapsed} of {total}",
    "loading": "Loading recording…",
    "unavailable": "Recording unavailable",
    "copyCommand": "Copy command",
    "exitCode": "Exit code {code}",
    "jumpTo": "Jump to {label}"
  }
} as const;
const messages = /* @__PURE__ */ Object.assign({}, codeMessages, {
  "appNav": {
    "navLabel": "Main navigation",
    "docsBadge": "DOCS",
    "searchPlaceholder": "Search or ask",
    "searchLabel": "Search",
    "toggleTheme": "Toggle theme",
    "language": "Language",
    "changelog": "Changelog",
    "install": "Install"
  },
  "mobileNav": {
    "openNavigation": "Open navigation",
    "navLabel": "Mobile navigation",
    "dialogLabel": "Navigation menu",
    "searchPlaceholder": "Search or ask",
    "searchLabel": "Search",
    "changelog": "Changelog",
    "sectionNavigation": "{section} navigation"
  },
  "sectionTabs": {
    "navLabel": "Sections"
  },
  "sidebar": {
    "navLabel": "Sidebar",
    "comingSoon": "Soon"
  },
  "tableOfContents": {
    "title": "On this page",
    "navLabel": "Table of contents"
  },
  "codeScene": {
    "label": "Code walkthrough",
    "previous": "Previous step",
    "next": "Next step",
    "play": "Play walkthrough",
    "pause": "Pause walkthrough",
    "step": "Step {current} of {total}",
    "locals": "Locals",
    "callStack": "Call stack",
    "coverage": "Line coverage {percent}"
  },
  "copyCommand": {
    "copy": "Copy",
    "copied": "Copied"
  },
  "aiActions": {
    "title": "Use with AI",
    "copyAsMarkdown": "Copy as Markdown",
    "copied": "Copied"
  },
  "supportMatrix": {
    "caption": "Support matrix",
    "supported": "Supported",
    "partial": "Partial",
    "notSupported": "Not supported",
    "method": "Method",
    "status": "Status",
    "notes": "Notes"
  },
  "statusBadge": {
    "implemented": "Implemented",
    "supported": "Supported",
    "partial": "Partial",
    "missing": "Missing",
    "planned": "Planned"
  },
  "common": {
    "close": "Close"
  },
  "breadcrumbs": {
    "navLabel": "Breadcrumb"
  },
  "pageFooterNav": {
    "navLabel": "Pagination",
    "previous": "Previous",
    "next": "Next"
  },
  "commandPalette": {
    "label": "Command palette",
    "placeholder": "Search docs, commands, APIs…",
    "empty": "No results found."
  },
  "statStrip": {
    "label": "Statistics"
  },
  "apiMethod": {
    "linkTo": "Link to {name}",
    "thisMethod": "this method"
  },
  "callout": {
    "note": "Note",
    "tip": "Tip",
    "important": "Important",
    "warning": "Warning",
    "caution": "Caution"
  },
  "benchmarkComparison": {
    "baseline": "Baseline",
    "candidate": "Candidate",
    "improved": "Improved by {percent}",
    "regressed": "Regressed by {percent}",
    "unchanged": "Unchanged",
    "unavailable": "Relative change unavailable"
  },
  "testGrid": {
    "all": "All",
    "passed": "Passed",
    "failed": "Failed",
    "errored": "Error",
    "skipped": "Skipped",
    "unreported": "Unreported",
    "reveal": "Reveal selection"
  },
  "coverageMeter": {
    "value": "{covered} of {total} lines covered ({percent})",
    "missing": "Coverage unavailable",
    "empty": "No executable lines"
  },
  "sourceInspector": {
    "unavailable": "Source unavailable"
  }
} as const);
export default messages;
