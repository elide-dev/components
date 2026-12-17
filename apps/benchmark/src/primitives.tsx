import { createRoot } from "react-dom/client";
import { batch, fixtures } from "./primitive-fixtures";
import { steps, type Primitive } from "./primitive-names";
import "./style.css";

const container = document.getElementById("root")!;
const root = createRoot(container);
const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));

type Workload = {
  check: (active: boolean) => boolean;
  interact?: (active: boolean) => void;
};

const slot = (name: string) => document.querySelector<HTMLElement>('[data-slot="' + name + '"]');
const popup = (name: string) => (active: boolean) => {
  const panel = slot(name + "-content");
  return Boolean(panel && !panel.closest("[hidden], [data-closed], [data-ending-style]")) === active;
};

const workloads: Record<Primitive, Workload> = {
  button: {
    check: active => container.querySelectorAll("button").length === batch.length &&
      container.querySelectorAll(":disabled").length === (active ? batch.length : 0),
  },
  badge: {
    check: active => container.children.length === batch.length && container.textContent.startsWith(active ? "Passed" : "Running"),
  },
  separator: {
    check: active => container.querySelectorAll(active ? '[aria-orientation="vertical"]' : '[aria-orientation="horizontal"]').length === batch.length,
  },
  switch: {
    interact: () => slot("switch")!.click(),
    check: active => slot("switch")?.getAttribute("aria-checked") === String(active),
  },
  "native-select": {
    check: active => container.querySelector("select")?.selectedIndex === (active ? 23 : 0),
  },
  select: {
    check: popup("select"),
  },
  accordion: {
    interact: () => slot("accordion-trigger")!.click(),
    check: active => slot("accordion-trigger")?.getAttribute("aria-expanded") === String(active),
  },
  tabs: {
    interact: active => container.querySelectorAll<HTMLElement>('[role="tab"]')[active ? 3 : 0]!.click(),
    check: active => container.querySelector('[role="tab"][aria-selected="true"]')?.textContent === (active ? "Deploy" : "Setup"),
  },
  "scroll-area": {
    interact: active => { slot("scroll-area-viewport")!.scrollTop = active ? 3200 : 0; },
    check: active => slot("scroll-area-viewport")?.scrollTop === (active ? 3200 : 0),
  },
  tooltip: {
    check: popup("tooltip"),
  },
  popover: {
    check: popup("popover"),
  },
  "anchored-popover": {
    check: popup("anchored-popover"),
  },
  "dropdown-menu": {
    check: popup("dropdown-menu"),
  },
  "navigation-menu": {
    check: popup("navigation-menu"),
  },
  dialog: {
    check: popup("dialog"),
  },
  sheet: {
    check: popup("sheet"),
  },
};

async function run(name: Primitive) {
  const workload = workloads[name];
  const intervals = [];
  // Mark before the callback so the first complete render includes mount.
  performance.mark("eld:" + name + ":start");
  let last = await frame();
  for (let step = 0; step < steps; step++) {
    // Four frames per state give portals, focus and layout effects time to settle.
    const active = Math.floor(step / 4) % 2 === 1;
    if (step % 4 === 0) {
      if (step && workload.interact) workload.interact(active);
      else root.render(fixtures[name](active));
    }
    const now = await frame();
    intervals.push(now - last);
    last = now;
    if (step % 4 === 3 && !workload.check(active)) {
      throw new Error(name + " did not reach " + (active ? "active" : "initial") + " at step " + step);
    }
  }
  performance.mark("eld:" + name + ":end");
  return { intervals };
}

async function reset() {
  root.render(null);
  performance.clearMarks();
  await document.fonts.ready;
  await frame();
  await frame();
  if (container.hasChildNodes()) throw new Error("Primitive did not unmount");
}

// Scroll-driven animations (the `scroll-quiet` position mark) follow scroll position and never finish, so only
// time-based ones count as a transition.
const timed = (animations: Animation[]) => animations.filter(animation => animation.timeline instanceof DocumentTimeline);

// Allow both enter and exit transitions to finish with normal motion enabled.
async function transition(name: Primitive) {
  const intervals = [];
  root.render(fixtures[name](false));
  await frame();
  await frame();
  performance.mark("eld:" + name + ":start");
  let last = await frame();
  for (const active of [true, false]) {
    root.render(fixtures[name](active));
    let animated = false;
    for (let i = 0; i < 24; i++) {
      const now = await frame();
      intervals.push(now - last);
      last = now;
      if (timed(slot(name + "-content")?.getAnimations() ?? []).length) animated = true;
    }
    if (!animated || !workloads[name].check(active) || timed(document.getAnimations()).length) {
      throw new Error(name + " did not complete transition to " + active);
    }
  }
  performance.mark("eld:" + name + ":end");
  return { intervals };
}

Object.assign(window, { primitive: { run, reset, transition } });
