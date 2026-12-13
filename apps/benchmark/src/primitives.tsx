import React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger, AnchoredPopover, Badge, Button,
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator,
  DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
  NativeSelect, NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink,
  NavigationMenuList, NavigationMenuTrigger, Popover, PopoverContent, PopoverDescription, PopoverHeader,
  PopoverTitle, PopoverTrigger, ScrollArea, Select, SelectContent, SelectGroup, SelectItem,
  SelectLabel, SelectSeparator, SelectTrigger, SelectValue, Separator, Sheet, SheetClose, SheetContent,
  SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger, Switch, Tabs, TabsContent,
  TabsList, TabsTrigger, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@elide/ui";
import { steps, type Primitive } from "./primitive-names";
import "./style.css";

const container = document.getElementById("root")!;
const root = createRoot(container);
const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
const indices = (count: number) => Array.from({ length: count }, (_, i) => i);
const batch = indices(32);
const choices = indices(24);
const panels = ["Setup", "Build", "Test", "Deploy"];

type Workload = {
  render: (active: boolean) => React.ReactNode;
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
    render: active => batch.map(i => <Button key={i} variant={active ? "outline" : "primary"}
      disabled={active} render={i % 2 ? <button type="button" /> : undefined}>Build {i}</Button>),
    check: active => container.querySelectorAll("button").length === batch.length &&
      container.querySelectorAll(":disabled").length === (active ? batch.length : 0),
  },
  badge: {
    render: active => batch.map(i => <Badge key={i} dot={active} variant={active ? "supported" : "partial"}>
      {active ? "Passed" : "Running"} {i}
    </Badge>),
    check: active => container.children.length === batch.length && container.textContent.startsWith(active ? "Passed" : "Running"),
  },
  separator: {
    render: active => <div style={{ display: "flex", height: 320 }}>
      {batch.map(i => <Separator key={i} orientation={active ? "vertical" : "horizontal"} />)}
    </div>,
    check: active => container.querySelectorAll(active ? '[aria-orientation="vertical"]' : '[aria-orientation="horizontal"]').length === batch.length,
  },
  switch: {
    render: () => <Switch aria-label="Show details" />,
    interact: () => slot("switch")!.click(),
    check: active => slot("switch")?.getAttribute("aria-checked") === String(active),
  },
  "native-select": {
    render: active => <NativeSelect aria-label="Project" value={active ? 23 : 0} onChange={() => {}}>
      {choices.map(i => <option key={i} value={i}>Project {i}</option>)}
    </NativeSelect>,
    check: active => container.querySelector("select")?.selectedIndex === (active ? 23 : 0),
  },
  select: {
    render: active => <Select open={active} value={active ? "23" : "0"}>
      <SelectTrigger><SelectValue /></SelectTrigger>
      <SelectContent><SelectGroup>
        <SelectLabel>Projects</SelectLabel>
        {choices.map(i => <SelectItem key={i} value={String(i)}>Project {i}</SelectItem>)}
      </SelectGroup><SelectSeparator /><SelectItem value="all">All projects</SelectItem></SelectContent>
    </Select>,
    check: popup("select"),
  },
  accordion: {
    render: () => <Accordion>{panels.map(label => <AccordionItem key={label} value={label}>
      <AccordionTrigger>{label}</AccordionTrigger>
      <AccordionContent>Instructions for {label}</AccordionContent>
    </AccordionItem>)}</Accordion>,
    interact: () => slot("accordion-trigger")!.click(),
    check: active => slot("accordion-trigger")?.getAttribute("aria-expanded") === String(active),
  },
  tabs: {
    render: () => <Tabs defaultValue="Setup">
      <TabsList>{panels.map(label => <TabsTrigger key={label} value={label}>{label}</TabsTrigger>)}</TabsList>
      {panels.map(label => <TabsContent key={label} value={label}>Instructions for {label}</TabsContent>)}
    </Tabs>,
    interact: active => container.querySelectorAll<HTMLElement>('[role="tab"]')[active ? 3 : 0].click(),
    check: active => container.querySelector('[role="tab"][aria-selected="true"]')?.textContent === (active ? "Deploy" : "Setup"),
  },
  "scroll-area": {
    render: () => <ScrollArea style={{ height: 240 }}>
      {indices(160).map(i => <div key={i} style={{ height: 24 }}>Log line {i}</div>)}
    </ScrollArea>,
    interact: active => { slot("scroll-area-viewport")!.scrollTop = active ? 3200 : 0; },
    check: active => slot("scroll-area-viewport")?.scrollTop === (active ? 3200 : 0),
  },
  tooltip: {
    render: active => <TooltipProvider><Tooltip open={active}>
      <TooltipTrigger>Search</TooltipTrigger><TooltipContent>Open search</TooltipContent>
    </Tooltip></TooltipProvider>,
    check: popup("tooltip"),
  },
  popover: {
    render: active => <Popover open={active}>
      <PopoverTrigger>Preview</PopoverTrigger>
      <PopoverContent><PopoverHeader><PopoverTitle>Project</PopoverTitle>
        <PopoverDescription>Build and test settings</PopoverDescription></PopoverHeader>
      </PopoverContent>
    </Popover>,
    check: popup("popover"),
  },
  "anchored-popover": {
    render: active => <AnchoredPopover open={active} trigger={<button>Preview</button>}
      title="Project" description="Build and test settings" />,
    check: popup("anchored-popover"),
  },
  "dropdown-menu": {
    render: active => <DropdownMenu open={active}>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup><DropdownMenuLabel>Project</DropdownMenuLabel>
          <DropdownMenuItem>Build<DropdownMenuShortcut>⌘B</DropdownMenuShortcut></DropdownMenuItem>
          <DropdownMenuCheckboxItem checked>Cache</DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value="stable">
          <DropdownMenuRadioItem value="stable">Stable</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="next">Next</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSub><DropdownMenuSubTrigger>Export</DropdownMenuSubTrigger>
          <DropdownMenuSubContent><DropdownMenuItem>JSON</DropdownMenuItem></DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>,
    check: popup("dropdown-menu"),
  },
  "navigation-menu": {
    render: active => <NavigationMenu value={active ? "guide" : null}>
      <NavigationMenuList>
        <NavigationMenuItem value="guide"><NavigationMenuTrigger>Guide</NavigationMenuTrigger>
          <NavigationMenuContent>
            {panels.map(label => <NavigationMenuLink key={label} href={"#" + label}>{label}</NavigationMenuLink>)}
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>,
    check: popup("navigation-menu"),
  },
  dialog: {
    render: active => <Dialog open={active}>
      <DialogTrigger>Deploy</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Confirm deployment</DialogTitle>
          <DialogDescription>Publish the latest build?</DialogDescription></DialogHeader>
        <DialogFooter><DialogClose>Cancel</DialogClose><button>Deploy</button></DialogFooter>
      </DialogContent>
    </Dialog>,
    check: popup("dialog"),
  },
  sheet: {
    render: active => <Sheet open={active}>
      <SheetTrigger>Settings</SheetTrigger>
      <SheetContent>
        <SheetHeader><SheetTitle>Settings</SheetTitle><SheetDescription>Project preferences</SheetDescription></SheetHeader>
        <SheetFooter><SheetClose>Done</SheetClose></SheetFooter>
      </SheetContent>
    </Sheet>,
    check: popup("sheet"),
  },
};

async function run(name: Primitive) {
  const workload = workloads[name];
  const intervals = [];
  let last = await frame();
  performance.mark("eld:" + name + ":start");
  for (let step = 0; step < steps; step++) {
    // Four frames per state give portals, focus and layout effects time to settle.
    const active = Math.floor(step / 4) % 2 === 1;
    if (step % 4 === 0) {
      if (step && workload.interact) workload.interact(active);
      else flushSync(() => root.render(workload.render(active)));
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
  flushSync(() => root.render(null));
  await document.fonts.ready;
  await frame();
  await frame();
}

Object.assign(window, { primitive: { run, reset } });
