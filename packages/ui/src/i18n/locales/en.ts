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
    "planned": "Planned",
    "intrinsic": "Intrinsic",
    "native": "Native",
    "compat": "Compatible",
    "unsupported": "Unsupported",
    "never": "Won't support"
  },
  "common": {
    "close": "Close",
    "noData": "No data"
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
    "thisMethod": "this method",
    "parameters": "Parameters",
    "returns": "Returns"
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
    "reveal": "Reveal selection",
    "more": "… {count} more",
    "moreProblems": "… {count} more failures, {passed} more",
    "moreGroups": "… {count} more groups",
    "moreGroupsDetail": "{tests} tests, {problems} needing attention"
  },
  "coverageMeter": {
    "value": "{covered} of {total} lines covered ({percent})",
    "missing": "Coverage unavailable",
    "empty": "No executable lines",
    "missed": "missed",
    "covered": "covered",
    "of": "of"
  },
  "coverageTreemap": {
    "missed": "{count} missed",
    "rank": "#{rank} of {count}",
    "share": "{percent} of missed lines",
    "ifCovered": "{percent} if covered",
    "files": "Files: {count}",
    "least": "Least covered",
    "select": "select",
    "open": "open",
    "ranked": "Files ranked by missed lines",
    "gate": "Threshold {percent}",
    "target": "target {percent}"
  },
  "stackTrace": {
    "copy": "Copy trace",
    "cause": "Caused by",
    "context": "While handling",
    "suppressed": "Suppressed",
    "rootCause": "root cause",
    "folded": "{count} library and runtime frames",
    "fewer": "Fewer frames",
    "frames": "{count} frames",
    "shared": "{count} frames shared with above",
    "host": "Elide host frame",
    "member": "Grouped error {n}",
    "generated": "Compiled at {location}"
  },
  "testReport": {
    "waiting": "Waiting for tests",
    "progress": "{done} of {total}",
    "failed": "{count} failed",
    "errored": "{count} errored",
    "skipped": "{count} skipped",
    "passed": "{count} passed",
    "ofTotal": "of {total}",
    "allPassed": "All {count} passed",
    "stopped": "stopped after {done} of {total}",
    "rateTitle": "{passed} of {ran} run, skipped excluded",
    "remaining": "about {time} left",
    "failures": "Failures",
    "cases": "Cases",
    "showMore": "Show {count} more",
    "overview": "Every test",
    "tests": "{count} tests",
    "running": "running",
    "replay": "Replay",
    "replayTitle": "Replay the run at its own pace",
    "play": "Play",
    "pause": "Pause",
    "previous": "Previous failure",
    "next": "Next failure",
    "position": "Position",
    "speed": "Speed",
    "close": "Close replay",
    "elapsed": "Elapsed",
    "progressLabel": "Tests run",
    "firstFailure": "First failure: {name}",
    "expected": "Expected",
    "actual": "Actual",
    "outcomePassed": "passed",
    "outcomeFailed": "failed assertion",
    "outcomeErrored": "error",
    "outcomeSkipped": "skipped",
    "outcomeUnreported": "unreported",
    "outcomePending": "not run yet",
    "outcomeRunning": "running",
    "latest": "Latest failure",
    "casesLabel": "Tests by case",
    "casesFailing": "{failing} of {cases} cases have failures",
    "caseSegment": "{group}: {state}, {tests} tests",
    "caseRun": "{cases} cases: {state}, {tests} tests"
  },
  "analysisFindings": {
    "places": "{count} places",
    "more": "{count} more",
    "language": "Language"
  },
  "sourceInspector": {
    "unavailable": "Source unavailable"
  },
  "barChart": {
    "over": "over",
    "under": "under"
  },
  "apiSymbol": {
    "declaredIn": "Declared in",
    "annotations": "Annotations",
    "contracts": "Contracts",
    "seeAlso": "See also"
  },
  "catalogSwitcher": {
    "versions": "Version",
    "modules": "Module"
  },
  "themeSwitch": {
    "label": "Theme: {current}. Switch to {next}",
    "system": "system",
    "light": "light",
    "dark": "dark"
  },
  "preferences": {
    "open": "Preferences",
    "title": "Preferences",
    "theme": "Theme",
    "colorVision": "Color vision",
    "preview": "Status colors",
    "reset": "Reset to defaults",
    "default": "Default",
    "defaultDescription": "The standard status colors.",
    "protanopia": "Red-weak (protanopia)",
    "protanopiaDescription": "Passing turns blue, so it stays apart from failures.",
    "deuteranopia": "Green-weak (deuteranopia)",
    "deuteranopiaDescription": "Passing turns blue, so it stays apart from failures.",
    "tritanopia": "Blue-weak (tritanopia)",
    "tritanopiaDescription": "Amber and the coverage tiers step further in lightness.",
    "achromatopsia": "No color (achromatopsia)",
    "achromatopsiaDescription": "Status reads by lightness and by its marks alone.",
    "appearance": "Appearance",
    "mode": "Mode",
    "coverageLow": "Low coverage",
    "coveragePartial": "Partial",
    "coverageMet": "Met",
    "themeSystem": "System",
    "themeLight": "Light",
    "themeDark": "Dark",
    "done": "Done",
    "runFailed": "Run failed",
    "runSucceeded": "Run succeeded",
    "runCanceled": "Run canceled"
  },
  "hoverCard": {
    "passed": "Passed",
    "failed": "Failed",
    "errored": "Errored",
    "skipped": "Skipped",
    "pending": "Pending",
    "running": "Running",
    "unreported": "Not reported",
    "duration": "Duration",
    "slow": "slow",
    "attempt": "Attempt",
    "attemptOf": "{attempt} of {attempts}",
    "retries": "Retries",
    "runner": "Runner",
    "expected": "Expected",
    "actual": "Actual",
    "open": "Click to open",
    "tests": "Tests",
    "slowest": "Slowest",
    "hidden": "{count} more",
    "hiddenProblems": "{problems} need attention",
    "opensGroup": "Click to list all of {target}",
    "opensList": "Click to list them all",
    "lines": "Lines",
    "branches": "Branches",
    "functions": "Functions",
    "ratio": "{covered} / {total}",
    "belowTarget": "{points} pts below {target} target",
    "aboveTarget": "{points} pts above {target} target",
    "atTarget": "At {target} target",
    "missed": "Missed lines",
    "missedShare": "{share} of all missed",
    "uncovered": "Uncovered",
    "moreRanges": "+{count} more",
    "files": "Files",
    "worst": "Worst file",
    "unmeasured": "No executable lines",
    "error": "Error",
    "warning": "Warning",
    "note": "Note",
    "rule": "Rule",
    "location": "Location",
    "path": "Path",
    "state": "State",
    "new": "New",
    "existing": "Existing",
    "resolved": "Resolved",
    "occurrences": "Occurrences",
    "succeeded": "Succeeded",
    "taskFailed": "Failed",
    "taskRunning": "Running",
    "queued": "Queued",
    "taskSkipped": "Skipped",
    "canceled": "Canceled",
    "waited": "Waited",
    "after": "After",
    "cache": "Cache",
    "cacheHit": "hit",
    "cacheMiss": "miss",
    "output": "Output"
  },
  "testOutput": {
    "output": "Output",
    "streams": "Streams",
    "all": "All",
    "stdout": "stdout",
    "stderr": "stderr",
    "log": "logs",
    "search": "Search output",
    "matches": "{count} matches",
    "wrap": "Wrap",
    "copyAll": "Copy all",
    "openLog": "Open full log",
    "omitted": "{count} lines omitted",
    "empty": "No output",
    "openFull": "Open full output"
  },
  "testDetail": {
    "back": "← Back to cases",
    "case": "Case",
    "duration": "Duration",
    "runner": "Runner",
    "attempts": "Attempts",
    "attempt": "Attempt {n}",
    "result": "Result",
    "output": "Output"
  },
  "loaders": {
    "loading": "Loading",
    "progress": "Progress"
  }
} as const);
export default messages;
