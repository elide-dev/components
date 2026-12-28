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
    panel, sunk: inset, line,
  } = profile.colors;
  // Use the same ANSI slots in the integrated and standalone terminals.
  const ansi = [
    quiet, error, success, warning, secondary, action, secondary, text,
    secondary, error, success, warning, text, action, text, text,
  ];
  assert.equal(ansi.length, ansiNames.length);

  const vscode = {
    name: label,
    type: mode,
    colors: {
      "foreground": text,
      "focusBorder": action,
      "textLink.foreground": action,
      "editor.background": background,
      "editor.foreground": text,
      "editor.selectionBackground": selection,
      "editorCursor.foreground": action,
      "editorLineNumber.foreground": quiet,
      "editorError.foreground": error,
      "editorWarning.foreground": warning,
      "problemsErrorIcon.foreground": error,
      "problemsWarningIcon.foreground": warning,
      "testing.iconPassed": success,
      "testing.iconFailed": error,
      "gitDecoration.addedResourceForeground": success,
      "gitDecoration.deletedResourceForeground": error,
      "sideBar.background": panel,
      "sideBar.foreground": text,
      "sideBar.border": line,
      "statusBar.background": inset,
      "statusBar.foreground": text,
      "terminal.background": background,
      "terminal.foreground": text,
      "terminal.selectionBackground": selection,
      "terminal.selectionForeground": text,
      "terminalCursor.foreground": action,
      ...Object.fromEntries(ansiNames.map((key, i) => [`terminal.ansi${key}`, ansi[i]])),
    },
    tokenColors: [
      { scope: "comment", settings: { foreground: quiet } },
      { scope: ["string", "constant.numeric"], settings: { foreground: secondary } },
      { scope: ["keyword", "storage"], settings: { foreground: text, fontStyle: "bold" } },
      { scope: "invalid", settings: { foreground: error } },
    ],
  };
  const ghostty = [
    `background = ${background}`,
    `foreground = ${text}`,
    `cursor-color = ${action}`,
    `cursor-text = ${background}`,
    `selection-background = ${selection}`,
    `selection-foreground = ${text}`,
    ...ansi.map((value, i) => `palette = ${i}=${value}`),
  ].join("\n") + "\n";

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
      statusLineGitClean: secondary, statusLineGitDirty: warning, statusLineContext: secondary,
      statusLineSpend: secondary, statusLineStaged: secondary, statusLineDirty: warning, statusLineUntracked: secondary,
      statusLineOutput: secondary, statusLineCost: secondary, statusLineSubagents: secondary,
    },
  };
  return { vscode, ghostty, pi, omp };
}
