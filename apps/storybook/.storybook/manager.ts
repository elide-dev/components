import { addons } from "storybook/manager-api";
import { elideTheme } from "./theme";

// The shell follows the OS. The canvas has its own toolbar and Chromatic modes.
const scheme = window.matchMedia("(prefers-color-scheme: dark)");

function applyTheme() {
  addons.setConfig({ theme: elideTheme(scheme.matches) });
}

applyTheme();
scheme.addEventListener("change", applyTheme);
