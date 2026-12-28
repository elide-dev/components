import assert from "node:assert/strict";
import type { Profile } from "./palette";

type Palette = Profile["colors"];

function codexTheme(name: string, p: Palette) {
  // Codex reads TextMate property lists. The unscoped entry sets the syntax defaults.
  const rule = (scope: string, foreground: string, background?: string) => `    <dict>
      ${scope && `<key>scope</key><string>${scope}</string>`}
      <key>settings</key><dict>
        <key>foreground</key><string>${foreground}</string>
        ${background ? `<key>background</key><string>${background}</string>` : ""}
      </dict>
    </dict>`;
  const settings = [
    rule("", p.foreground, p.background),
    rule("codex.accent, markup.underline.link", p.action),
    rule("comment, punctuation.definition.comment", p.foregroundTertiary),
    // The same source inks as the editor theme.
    rule("punctuation, keyword.operator", p.foregroundSecondary),
    rule("keyword, storage, variable.language", p.codeKeyword),
    rule("entity.name.function, support.function, entity.name.tag", p.codeFunction),
    rule("entity.name.type, entity.name.class, support.type, support.class, entity.other.attribute-name", p.codeType),
    rule("string", p.codeString),
    rule("constant", p.codeNumber),
    rule("constant.character.escape, string.regexp", p.codeEscape),
    rule("invalid", p.errorInk),
    rule("markup.inserted", p.improvedInk, p.highlight),
    rule("markup.deleted", p.errorInk, p.sunk),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
  <key>name</key><string>${name}</string>
  <key>settings</key>
  <array>
${settings.join("\n")}
  </array>
</dict>
</plist>
`;
}

export function agentThemes({ mode, colors: p, label: name, id }: Profile): Record<string, string> {
  const agy = {
    name, base: mode, light: mode === "light", paintScreen: false,
    colors: {
      bg: p.background, fg: p.foreground, accent: p.action, border: p.line,
      userFg: p.foreground, agentFg: p.foreground, addFg: p.improvedInk, removeFg: p.errorInk,
      lineNumFg: p.foregroundTertiary, toolFg: p.foregroundSecondary, taskFg: p.foreground,
      errorFg: p.errorInk, warningFg: p.cautionInk, linkFg: p.action,
      mutedFg: p.foregroundSecondary, dimFg: p.foregroundTertiary, hoverBg: p.highlight,
    },
    code: {
      keyword: p.codeKeyword, string: p.codeString, comment: p.foregroundTertiary,
      number: p.codeNumber, type: p.codeType, func: p.codeFunction,
      atom: p.codeNumber, variable: p.foreground, builtin: p.codeFunction,
      operator: p.foregroundSecondary, meta: p.codeEscape, property: p.foreground, tag: p.codeFunction,
    },
  };
  const claude = {
    name, base: mode,
    overrides: {
      text: p.foreground, inverseText: p.background, inactive: p.foregroundSecondary,
      subtle: p.foregroundTertiary, suggestion: p.action, permission: p.action,
      promptBorder: p.action, promptBorderShimmer: p.action, permissionShimmer: p.action,
      claude: p.foreground, claudeShimmer: p.foregroundSecondary, inactiveShimmer: p.foregroundTertiary,
      success: p.improvedInk, error: p.errorInk, warning: p.cautionInk, warningShimmer: p.cautionInk,
      merged: p.improvedInk, planMode: p.foregroundSecondary, autoAccept: p.cautionInk,
      bashBorder: p.foregroundSecondary, ide: p.foregroundSecondary, remember: p.foregroundSecondary,
      diffAdded: p.highlight, diffRemoved: p.sunk, diffAddedWord: p.line, diffRemovedWord: p.line,
      diffAddedDimmed: p.panel, diffRemovedDimmed: p.panel,
      userMessageBackground: p.sunk, userMessageBackgroundHover: p.highlight, selectionBg: p.highlight,
      bashMessageBackgroundColor: p.panel, memoryBackgroundColor: p.panel, composerSidebarBackground: p.panel,
      rate_limit_fill: p.dataRest, rate_limit_empty: p.dataRestQuiet,
      briefLabelYou: p.foreground, briefLabelClaude: p.foregroundSecondary,
    },
  };
  const codex = codexTheme(name, p);
  const allowed = new Set(Object.values(p));
  for (const colors of [agy.colors, agy.code, claude.overrides]) {
    for (const color of Object.values(colors)) assert(allowed.has(color), `Unexpected agent color ${color}`);
  }
  for (const color of codex.match(/#[\da-f]{6}/gi) ?? []) assert(allowed.has(color), `Unexpected Codex color ${color}`);
  return {
    [`${id}.agy.json`]: JSON.stringify(agy, null, 2) + "\n",
    [`${id}.claude.json`]: JSON.stringify(claude, null, 2) + "\n",
    [`${id}.tmTheme`]: codex,
  };
}
