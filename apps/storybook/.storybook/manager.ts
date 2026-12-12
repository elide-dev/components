import type { TagBadgeParameters } from "storybook-addon-tag-badges/manager-helpers";
import { addons } from "storybook/manager-api";
import { elideTheme } from "./theme";

// The shell follows the OS. The canvas has its own toolbar and Chromatic modes.
const scheme = window.matchMedia("(prefers-color-scheme: dark)");

const tagBadges: TagBadgeParameters = [
  {
    display: { sidebar: [{ type: "component", skipInherited: false }] },
    tags: "experimental",
    badge: { text: "Lab", tooltip: "Experimental example, no stable API" },
  },
  {
    display: { sidebar: [{ type: "component", skipInherited: false }] },
    tags: "web-component",
    badge: { text: "WC", tooltip: "Custom element with Shadow DOM" },
  },
];

function applyTheme() {
  addons.setConfig({ theme: elideTheme(scheme.matches), tagBadges });
}

applyTheme();
scheme.addEventListener("change", applyTheme);
