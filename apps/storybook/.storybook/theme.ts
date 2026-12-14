import { brand, font, neutral, purple } from "@elide-dev/tokens";
import { create } from "storybook/theming";

export function elideTheme(dark: boolean) {
  const base = dark ? "dark" : "light";
  const accent = dark ? purple[300] : purple[700];
  const panel = dark ? neutral[900] : neutral[50];
  const ink = dark ? neutral[100] : neutral[900];
  const border = dark ? neutral[700] : neutral[200];
  return create({
    base,
    brandTitle: "Elide Components",
    brandImage: `./brand/svg/elide-full-blend-${base}.svg`,
    brandUrl: "https://components.elide.help",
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
  });
}
