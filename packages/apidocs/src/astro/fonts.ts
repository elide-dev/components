/**
 * The Elide preset's font files and the presets' social images, bundled by Vite: each URL names the file's content hash, so a host can cache it
 * for a year. A theme font that is not here is served from the site's assets/ (see assetFile).
 */
import jetbrainsItalic from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-italic.woff2?url";
import jetbrainsNormal from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url";
import interItalic from "@fontsource-variable/inter/files/inter-latin-wght-italic.woff2?url";
import interNormal from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import instrumentNormal from "@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2?url";
import elideSocial from "../../artwork/social-elide.png?url";
import neutralSocial from "../../artwork/social-neutral.png?url";

export const bundledFonts: Record<string, string> = {
  "fonts/jetbrains-mono-latin-wght-normal.woff2": jetbrainsNormal,
  "fonts/jetbrains-mono-latin-wght-italic.woff2": jetbrainsItalic,
  "fonts/inter-latin-wght-normal.woff2": interNormal,
  "fonts/inter-latin-wght-italic.woff2": interItalic,
  "fonts/instrument-sans-latin-wght-normal.woff2": instrumentNormal,
};

export const bundledAssets: Record<string, string> = {
  "social/elide.png": elideSocial,
  "social/neutral.png": neutralSocial,
};
