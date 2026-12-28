import assert from "node:assert/strict";
import type { Profile } from "./palette";
import { piTheme } from "./pi";

const ansiNames = [
  "Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White",
  "BrightBlack", "BrightRed", "BrightGreen", "BrightYellow", "BrightBlue", "BrightMagenta", "BrightCyan", "BrightWhite",
];

export function themes(profile: Profile) {
  const { mode, label } = profile;
  const {
    background, foreground: text, foregroundSecondary: secondary, foregroundTertiary: quiet,
    highlight: selection, action, cautionInk: warning, errorInk: error, improvedInk: success,
    panel, sunk: inset, line, blueInk: blue, tealInk: teal, caret, framePanel, frameSunk, frameLine,
    actionFill, actionFillHover, actionFillText, codeBackground, codeLine,
    codeKeyword, codeFunction, codeType, codeString, codeNumber, codeEscape,
  } = profile.colors;
  // Use the same ANSI slots in the integrated and standalone terminals.
  // Red, yellow and green are the three signals and nothing else, in both rows,
  // so a signal keeps one color. Blue and cyan are the quiet inks. One slot in
  // each mode is a surface, the one a program draws behind text of the opposite
  // extreme: black in the dark theme, bright white in the light one.
  const dark = mode === "dark";
  // Two text levels only: programs print white as ordinary text, so it is the
  // default foreground, and bright black is the one quiet tier.
  const ansi = [
    dark ? inset : text, error, success, warning, blue, action, teal, text,
    quiet, error, success, warning, blue, action, teal, dark ? text : panel,
  ];
  /** The slot that is a surface, not an ink. */
  const surfaceSlot = dark ? 0 : 15;
  assert.equal(ansi.length, ansiNames.length);

  const vscode = {
    name: label,
    type: mode,
    colors: {
      "foreground": text,
      "focusBorder": action,
      "textLink.foreground": action,
      "editor.background": codeBackground,
      "editor.foreground": text,
      "editor.selectionBackground": selection,
      "editorCursor.foreground": caret,
      "editorLineNumber.foreground": quiet,
      "editorError.foreground": error,
      "editorWarning.foreground": warning,
      "problemsErrorIcon.foreground": error,
      "problemsWarningIcon.foreground": warning,
      // A failed test is an ordinary failure and asks for a look. Red is for a
      // run that errored, as in the test report.
      "testing.iconPassed": success,
      "testing.iconFailed": warning,
      "testing.iconErrored": error,
      "testing.iconQueued": quiet,
      "testing.iconSkipped": quiet,
      "testing.iconUnset": quiet,
      "editorInfo.foreground": blue,
      "problemsInfoIcon.foreground": blue,
      // A breakpoint is something you placed, not something that went wrong.
      "debugIcon.breakpointForeground": action,
      "debugIcon.breakpointDisabledForeground": quiet,
      "list.invalidItemForeground": quiet,
      "list.deemphasizedForeground": quiet,
      // Source control states are kinds of file, not outcomes. They use the quiet
      // inks and each keeps its letter (M, A, U, D). Only a conflict asks for a look.
      "gitDecoration.addedResourceForeground": teal,
      "gitDecoration.deletedResourceForeground": quiet,
      "gitDecoration.renamedResourceForeground": blue,
      "gitDecoration.stageModifiedResourceForeground": blue,
      "gitDecoration.stageDeletedResourceForeground": quiet,
      "gitDecoration.conflictingResourceForeground": warning,
      "gitDecoration.submoduleResourceForeground": secondary,
      "sideBar.background": framePanel,
      "sideBar.foreground": text,
      "sideBar.border": frameLine,
      "statusBar.background": frameSunk,
      "statusBar.foreground": text,
      // The frame is one quiet surface. Without these the workbench keeps its own
      // greys and accent, which outrank the editor's content.
      "descriptionForeground": quiet,
      "icon.foreground": secondary,
      "disabledForeground": quiet,
      "titleBar.activeBackground": frameSunk,
      "titleBar.activeForeground": text,
      "titleBar.inactiveBackground": frameSunk,
      "titleBar.inactiveForeground": quiet,
      "titleBar.border": frameLine,
      "commandCenter.background": framePanel,
      "commandCenter.foreground": secondary,
      "commandCenter.border": frameLine,
      "commandCenter.activeBackground": framePanel,
      "commandCenter.activeForeground": text,
      "commandCenter.activeBorder": frameLine,
      "activityBar.background": frameSunk,
      "activityBar.foreground": text,
      "activityBar.inactiveForeground": quiet,
      "activityBar.border": frameLine,
      "activityBar.activeBorder": action,
      "activityBarBadge.background": actionFill,
      "activityBarBadge.foreground": actionFillText,
      "sideBarTitle.foreground": text,
      "sideBarSectionHeader.background": framePanel,
      "sideBarSectionHeader.foreground": text,
      "sideBarSectionHeader.border": frameLine,
      "statusBar.border": frameLine,
      "statusBar.noFolderBackground": frameSunk,
      "statusBar.debuggingBackground": frameSunk,
      "statusBar.debuggingForeground": text,
      "statusBarItem.remoteBackground": frameSunk,
      "statusBarItem.remoteForeground": secondary,
      "statusBarItem.errorBackground": frameSunk,
      "statusBarItem.errorForeground": error,
      "statusBarItem.warningBackground": frameSunk,
      "statusBarItem.warningForeground": warning,
      "editorGroupHeader.tabsBackground": frameSunk,
      "editorGroupHeader.tabsBorder": frameLine,
      "editorGroup.border": frameLine,
      "tab.activeBackground": codeBackground,
      "tab.activeForeground": text,
      "tab.inactiveBackground": frameSunk,
      "tab.inactiveForeground": quiet,
      "tab.border": frameLine,
      "tab.activeBorderTop": action,
      "tab.hoverBackground": framePanel,
      "breadcrumb.background": codeBackground,
      "breadcrumb.foreground": quiet,
      "breadcrumb.focusForeground": text,
      "breadcrumb.activeSelectionForeground": text,
      "panel.background": background,
      "panel.border": frameLine,
      "panelTitle.activeForeground": text,
      "panelTitle.inactiveForeground": quiet,
      "panelTitle.activeBorder": action,
      "list.activeSelectionBackground": selection,
      "list.activeSelectionForeground": text,
      "list.inactiveSelectionBackground": selection,
      "list.inactiveSelectionForeground": text,
      "list.hoverBackground": frameSunk,
      "list.focusOutline": action,
      "list.highlightForeground": action,
      // A file name is not a fault. A file with problems is one that needs a look,
      // so its name and count take amber; red stays on the line that is wrong.
      "list.errorForeground": warning,
      "list.warningForeground": text,
      "editorLineNumber.activeForeground": text,
      "editor.lineHighlightBackground": codeLine,
      "editor.lineHighlightBorder": "#00000000",
      "editor.inactiveSelectionBackground": selection,
      "editorIndentGuide.background1": line,
      "editorIndentGuide.activeBackground1": quiet,
      "editorWhitespace.foreground": line,
      "editorRuler.foreground": line,
      // The gutter is always on screen. It marks kinds of change in the quiet inks,
      // matching the file list. A diff you opened to read keeps green and red.
      "editorGutter.addedBackground": teal,
      "editorGutter.modifiedBackground": blue,
      "editorGutter.deletedBackground": quiet,
      "minimapGutter.addedBackground": teal,
      "minimapGutter.modifiedBackground": blue,
      "minimapGutter.deletedBackground": quiet,
      "editorOverviewRuler.addedForeground": teal,
      "editorOverviewRuler.modifiedForeground": blue,
      "editorOverviewRuler.deletedForeground": quiet,
      "editorOverviewRuler.border": frameLine,
      "editorWidget.background": framePanel,
      "editorWidget.border": frameLine,
      "editorHoverWidget.background": framePanel,
      "editorHoverWidget.border": frameLine,
      "editorSuggestWidget.background": framePanel,
      "editorSuggestWidget.border": frameLine,
      "editorSuggestWidget.selectedBackground": selection,
      // Brackets are structure, not signal. One ink for every depth; the pair
      // under the caret is shown by its box.
      ...Object.fromEntries([1, 2, 3, 4, 5, 6].map(n => [`editorBracketHighlight.foreground${n}`, text])),
      "editorBracketHighlight.unexpectedBracket.foreground": error,
      "editorBracketMatch.background": selection,
      "editorBracketMatch.border": quiet,
      "input.background": background,
      "input.foreground": text,
      "input.border": frameLine,
      "input.placeholderForeground": quiet,
      "dropdown.background": framePanel,
      "dropdown.border": frameLine,
      // A filled button is the largest patch of the action color, so it takes the quiet fill.
      "button.background": actionFill,
      "button.foreground": actionFillText,
      "button.hoverBackground": actionFillHover,
      "button.secondaryBackground": frameSunk,
      "button.secondaryForeground": text,
      "button.secondaryHoverBackground": frameLine,
      "extensionButton.background": actionFill,
      "extensionButton.foreground": actionFillText,
      "extensionButton.hoverBackground": actionFillHover,
      "extensionButton.prominentBackground": actionFill,
      "extensionButton.prominentForeground": actionFillText,
      "extensionButton.prominentHoverBackground": actionFillHover,
      "statusBarItem.prominentBackground": frameSunk,
      "statusBarItem.prominentForeground": text,
      "progressBar.background": action,
      "inputOption.activeBackground": selection,
      "inputOption.activeForeground": text,
      "inputOption.activeBorder": action,
      "textLink.activeForeground": action,
      "editorLink.activeForeground": action,
      "notificationLink.foreground": action,
      "pickerGroup.foreground": secondary,
      "settings.modifiedItemIndicator": action,
      "sash.hoverBorder": action,
      "editorSuggestWidget.highlightForeground": action,
      "editorSuggestWidget.focusHighlightForeground": action,
      "list.focusHighlightForeground": action,
      "badge.background": frameSunk,
      "badge.foreground": text,
      "scrollbarSlider.background": frameLine + "80",
      "scrollbarSlider.hoverBackground": quiet + "80",
      "scrollbarSlider.activeBackground": quiet,
      "notifications.background": framePanel,
      "notifications.border": frameLine,
      "quickInput.background": framePanel,
      "quickInputList.focusBackground": selection,
      "quickInputList.focusForeground": text,
      "menu.background": framePanel,
      "menu.foreground": text,
      "menu.selectionBackground": selection,
      "menu.selectionForeground": text,
      "menu.border": frameLine,
      "gitDecoration.modifiedResourceForeground": blue,
      "gitDecoration.untrackedResourceForeground": teal,
      "gitDecoration.ignoredResourceForeground": quiet,
      "terminal.background": background,
      "terminal.foreground": text,
      "terminal.selectionBackground": selection,
      "terminal.selectionForeground": text,
      "terminalCursor.foreground": caret,
      ...Object.fromEntries(ansiNames.map((key, i) => [`terminal.ansi${key}`, ansi[i]])),
    },
    // Semantic tokens from a language server resolve through the same scopes.
    semanticHighlighting: true,
    tokenColors: [
      // Comments are quiet and upright. Italic text is slower to read.
      { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: quiet, fontStyle: "" } },
      // Structure in the cool hues.
      {
        scope: ["keyword", "storage", "variable.language", "keyword.operator.new", "keyword.operator.expression", "keyword.operator.logical.python"],
        settings: { foreground: codeKeyword, fontStyle: "" },
      },
      { scope: ["keyword.operator", "punctuation", "meta.brace"], settings: { foreground: secondary } },
      {
        scope: ["entity.name.function", "support.function", "meta.function-call.generic", "entity.name.tag"],
        settings: { foreground: codeFunction },
      },
      {
        scope: [
          "entity.name.type", "entity.name.class", "entity.name.namespace", "entity.other.inherited-class",
          "support.type", "support.class", "entity.other.attribute-name",
        ],
        settings: { foreground: codeType },
      },
      // After the type rule: a JSON key or a CSS property is a name, like a function.
      { scope: "support.type.property-name", settings: { foreground: codeFunction } },
      // Data in the warm hues.
      { scope: ["string", "markup.inline.raw", "markup.fenced_code"], settings: { foreground: codeString } },
      { scope: ["constant.numeric", "constant.language", "support.constant"], settings: { foreground: codeNumber } },
      {
        scope: [
          "constant.character.escape", "string.regexp", "constant.other.placeholder",
          "meta.decorator", "entity.name.function.decorator", "punctuation.definition.decorator", "meta.annotation",
        ],
        settings: { foreground: codeEscape },
      },
      { scope: ["variable", "variable.parameter", "meta.object-literal.key"], settings: { foreground: text } },
      { scope: ["markup.heading", "entity.name.section"], settings: { foreground: text, fontStyle: "bold" } },
      { scope: "markup.bold", settings: { fontStyle: "bold" } },
      { scope: "markup.italic", settings: { fontStyle: "italic" } },
      { scope: "markup.underline.link", settings: { foreground: action } },
      { scope: "markup.inserted", settings: { foreground: success } },
      { scope: "markup.deleted", settings: { foreground: error } },
      { scope: "markup.changed", settings: { foreground: blue } },
      { scope: "invalid", settings: { foreground: error } },
    ],
  };
  const terminal = (c: typeof profile.colors, slots: string[], extra: string[] = []) => [
    ...extra,
    `background = ${c.background}`,
    `foreground = ${c.foreground}`,
    `cursor-color = ${c.caret}`,
    `cursor-text = ${c.background}`,
    `selection-background = ${c.highlight}`,
    `selection-foreground = ${c.foreground}`,
    // Faint text at the default 0.5 falls near 3:1. This lands it on the quiet text tier.
    "faint-opacity = 0.72",
    // A slot is both an ink and a surface, so no palette makes every pair readable.
    // The terminal moves text toward black or white where a cell falls below this ratio.
    // Every ink already clears it on the background, so ordinary output is unchanged.
    "minimum-contrast = 4.5",
    ...slots.map((value, i) => `palette = ${i}=${value}`),
  ].join("\n") + "\n";
  const ghostty = terminal(profile.colors, ansi);
  // The same colors as Display P3 coordinates. Ghostty reads them that way on macOS only,
  // so this file is for a wide-gamut Mac and the sRGB file is for everything else.
  const wide = profile.wide;
  const slot = new Map(Object.entries(profile.colors).map(([role, value]) => [value, role as keyof typeof wide]));
  const ghosttyP3 = terminal(wide, ansi.map(value => wide[slot.get(value)!]), [
    "# Display P3. Use on a wide-gamut Mac. Elsewhere use the sRGB file of the same name.",
    "window-colorspace = display-p3",
  ]);

  // Oh My Pi loads themes by their filename stem. Its ANSI array also drives Markdown.
  const pi = piTheme(profile);
  const omp = {
    name: pi.name,
    symbols: { preset: "unicode" },
    terminal: { background, foreground: text, chrome: inset, widget: panel, ansi },
    export: pi.export,
    colors: {
      ...pi.colors,
      assistantMessageText: text, pythonMode: secondary,
      statusLineBg: inset, statusLineSep: quiet, statusLineModel: text, statusLinePath: text,
      // An edited tree is a state, not a warning.
      statusLineGitClean: secondary, statusLineGitDirty: blue, statusLineContext: secondary,
      statusLineSpend: secondary, statusLineStaged: teal, statusLineDirty: blue, statusLineUntracked: teal,
      statusLineOutput: secondary, statusLineCost: secondary, statusLineSubagents: secondary,
    },
  };
  return { vscode, ghostty, ghosttyP3, pi, omp, surfaceSlot };
}
