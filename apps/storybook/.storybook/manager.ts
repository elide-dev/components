import { brand, font, neutral, purple } from "@elide/tokens";
import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";

// The shell follows the OS. The canvas has its own toolbar and Chromatic modes.
const scheme = window.matchMedia("(prefers-color-scheme: dark)");

function applyTheme() {
  const dark = scheme.matches;
  const base = dark ? "dark" : "light";
  const accent = dark ? purple[300] : purple[700];
  const panel = dark ? neutral[900] : neutral[50];
  const ink = dark ? neutral[100] : neutral[900];
  const border = dark ? neutral[700] : neutral[200];
  addons.setConfig({
    theme: create({
      base,
      brandTitle: "Elide Components",
      brandImage: `./brand/svg/elide-full-blend-${base}.svg`,
      brandUrl: "./",
      brandTarget: "_self",
      fontBase: font.sans,
      fontCode: font.mono,
      colorPrimary: brand.magenta,
      colorSecondary: accent,
      appBg: dark ? neutral[950] : neutral[100],
      appContentBg: panel,
      appBorderColor: border,
      appBorderRadius: 8,
      barBg: panel,
      barTextColor: dark ? neutral[300] : neutral[600],
      barSelectedColor: accent,
      barHoverColor: accent,
      textColor: ink,
      inputBg: panel,
      inputTextColor: ink,
      inputBorder: border,
      inputBorderRadius: 6,
    }),
  });
}

applyTheme();
scheme.addEventListener("change", applyTheme);
