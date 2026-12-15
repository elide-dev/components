import "./surfaces";
import type { TagBadgeParameters } from "storybook-addon-tag-badges/manager-helpers";
import { addons } from "storybook/manager-api";
import { GLOBALS_UPDATED } from "storybook/internal/core-events";
import { resolveTheme, subscribeToScheme } from "../../../packages/ui/src/stories/fixtures/theme";
import { elideTheme } from "./theme";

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

let active = resolveTheme("system");
addons.setConfig({ theme: elideTheme(active === "dark"), tagBadges });

addons.register("elide/appearance", api => {
  const current = () => resolveTheme(api.getUserGlobals()?.["theme"]);
  const apply = () => {
    const next = current();
    if (active === next) return;
    active = next;
    addons.setConfig({ theme: elideTheme(next === "dark") });
  };
  api.on(GLOBALS_UPDATED, apply);
  subscribeToScheme(apply);

  void api.setAddonShortcut("elide", {
    actionName: "toggleTheme",
    label: "Toggle light/dark theme",
    defaultShortcut: ["alt", "shift", "T"],
    showInMenu: true,
    action: () => api.updateGlobals({ theme: current() === "dark" ? "light" : "dark" }),
  });
});
