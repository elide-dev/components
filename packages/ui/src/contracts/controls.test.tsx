import { expect, it, vi } from "vitest";
import { contractProps, fromComponentJson, toComponentJson } from "./index";
import { roundTrip } from "./test-helpers";

it("keeps zero thresholds, false switches and native option children", () => {
  const bindings = { change: vi.fn(), options: <option value="us">United States</option> };
  roundTrip("Separator", { orientation: "vertical", className: "divider" });
  roundTrip("ScrollArea", { overflowEdgeThreshold: 0, children: "Output" });
  roundTrip("ScrollArea", { overflowEdgeThreshold: { xStart: 0, yEnd: 10 } });
  roundTrip("ScrollBar", { orientation: "horizontal", keepMounted: false });
  roundTrip("Switch", {});
  roundTrip("Switch", {
    id: "ci", form: "settings", name: "build", value: "yes", uncheckedValue: "no",
    checked: false, disabled: false, size: "sm", required: true, onCheckedChange: bindings.change,
  }, bindings);
  const select = roundTrip("NativeSelect", {
    form: "settings", name: "region", multiple: true, defaultValue: ["us"], required: false,
    size: 1, children: bindings.options, onChange: bindings.change,
  }, bindings);
  expect(select.children).toBe(bindings.options);
});

it("distinguishes omitted, cleared and numeric tab selections, including a null variant", () => {
  const change = vi.fn();
  roundTrip("Tabs", { defaultValue: 0, orientation: "vertical" });
  roundTrip("Tabs", { value: null, onValueChange: change }, { change });
  roundTrip("TabsList", { variant: null, loopFocus: false });
  roundTrip("TabsList", { variant: "line", activateOnFocus: true });
  roundTrip("TabsTrigger", { value: 0, disabled: false, children: "Build" });
  roundTrip("TabsContent", { value: 0, keepMounted: true, children: "Build log" });
});

it("restores a shared array selection by identity across separately decoded tabs", () => {
  const route = ["docs", 3];
  const bindings = { route };
  for (const name of ["Tabs", "TabsTrigger", "TabsContent"] as const) {
    const json = toComponentJson(name, { value: route }, bindings);
    expect(json.value).toEqual({ binding: "route" });
    expect(fromComponentJson(name, json, bindings).value).toBe(route);
    expect(roundTrip(name, { value: route }, bindings).value).toBe(route);
  }
  expect(roundTrip("Select", { multiple: true, value: route }).value).not.toBe(route);
});

it("preserves empty and mixed accordion selections and locally bound actions", () => {
  const bindings = { change: vi.fn(), click: vi.fn(), open: vi.fn(), item: { id: "cache" } };
  roundTrip("Accordion", { value: [], multiple: false, hiddenUntilFound: true });
  roundTrip("Accordion", {
    defaultValue: [0, "cache", bindings.item], orientation: "horizontal", multiple: true,
    loopFocus: false, onValueChange: bindings.change,
  }, bindings);
  const item = roundTrip("AccordionItem", { value: bindings.item, onOpenChange: bindings.open }, bindings);
  expect(item.value).toBe(bindings.item);
  roundTrip("AccordionTrigger", { nativeButton: true, onClick: bindings.click, children: "Inspect" }, bindings);
  roundTrip("AccordionContent", { keepMounted: true, hiddenUntilFound: false, children: "Cache hits" });
});

it("supports option maps, ordered options and grouped host data without serializing application objects", () => {
  const group = [{ label: "Europe", items: [{ label: "London", value: "lon" }] }];
  const bindings = {
    group, title: <strong>London</strong>, city: { key: "lon", internal: 12 },
    change: vi.fn(), label: vi.fn(() => "London"), compare: vi.fn(() => true),
  };
  roundTrip("Select", { value: null, items: { lon: bindings.title, par: "Paris" }, open: false }, bindings);
  roundTrip("Select", { multiple: true, value: [], items: [] });
  roundTrip("Select", { multiple: true, value: [0, false], items: [{ label: "Zero", value: 0 }, { label: "No", value: false }] });
  const options = {
    name: "city", value: bindings.city, items: [{ label: bindings.title, value: bindings.city }],
    itemToStringLabel: bindings.label, isItemEqualToValue: bindings.compare, onValueChange: bindings.change,
  };
  const decoded = roundTrip("Select", options, bindings);
  expect(decoded.value).toBe(bindings.city);
  expect(toComponentJson("Select", options, bindings).value).toEqual({ binding: "city" });
  expect(roundTrip("Select", { items: group, defaultValue: "lon" }, bindings).items).toBe(group);
});

it("keeps select parts, arrow directions and alignment policy", () => {
  const render = <span />;
  roundTrip("SelectTrigger", { size: "default", disabled: false, children: "City" });
  roundTrip("SelectValue", { placeholder: "Choose a city", render }, { render });
  roundTrip("SelectGroup", { children: "Europe", className: "cities" });
  roundTrip("SelectLabel", { children: "Region" });
  roundTrip("SelectItem", { value: "lon", label: "London", disabled: false });
  roundTrip("SelectSeparator", { orientation: "horizontal" });
  roundTrip("SelectContent", { side: "inline-end", align: "start", alignOffset: -2, sideOffset: 0, alignItemWithTrigger: false });
  roundTrip("SelectScrollUpButton", { keepMounted: true });
  roundTrip("SelectScrollDownButton", { keepMounted: false });
});

it("keeps dialog and sheet trigger identity, modal policies and focus choices", () => {
  const bindings = { close: vi.fn(), change: vi.fn(), project: { id: "alpha" } };
  roundTrip("Dialog", {
    open: false, onOpenChange: bindings.change, modal: "trap-focus", triggerId: null, disablePointerDismissal: true,
  }, bindings);
  roundTrip("DialogTrigger", { id: "remove", payload: bindings.project, children: "Remove project" }, bindings);
  roundTrip("DialogPortal", { keepMounted: false, className: "overlay" });
  roundTrip("DialogOverlay", { forceRender: true });
  roundTrip("DialogContent", { showCloseButton: false, initialFocus: true, finalFocus: false });
  roundTrip("DialogHeader", { children: "Project settings" });
  roundTrip("DialogTitle", { children: "Remove project?" });
  roundTrip("DialogDescription", { children: "Removal requires confirmation." });
  roundTrip("DialogFooter", { showCloseButton: true });
  roundTrip("DialogClose", { onClick: bindings.close, children: "Cancel" }, bindings);
  roundTrip("Sheet", { defaultOpen: false, modal: true, defaultTriggerId: "settings" });
  roundTrip("SheetTrigger", { id: "settings", payload: 0, children: "Settings" });
  roundTrip("SheetContent", { side: "end", showCloseButton: true });
  roundTrip("SheetHeader", { className: "settings" });
  roundTrip("SheetTitle", { children: "Edit project" });
  roundTrip("SheetDescription", { children: "Change the default region." });
  roundTrip("SheetFooter", { children: "Save changes" });
  roundTrip("SheetClose", { nativeButton: true, onClick: bindings.close }, bindings);
});

it("resolves the anchored popover trigger locally and keeps independent tooltip timing", () => {
  const bindings = { trigger: <button>Details</button>, change: vi.fn() };
  const popover = roundTrip("AnchoredPopover", {
    trigger: bindings.trigger, title: "Memory", description: "Heap usage", onOpenChange: bindings.change,
    positioning: "floating", side: "top", sideOffset: 0, closeLabel: "Dismiss",
  }, bindings);
  expect(popover.trigger).toBe(bindings.trigger);
  roundTrip("Popover", { modal: false, open: false, triggerId: null, onOpenChange: bindings.change }, bindings);
  roundTrip("PopoverTrigger", { openOnHover: true, delay: 0, closeDelay: 100, children: "Size" });
  roundTrip("PopoverContent", { side: "inline-start", align: "center", initialFocus: false, finalFocus: true });
  roundTrip("PopoverHeader", { children: "Details" });
  roundTrip("PopoverTitle", { children: "Memory" });
  roundTrip("PopoverDescription", { children: "After garbage collection" });
  roundTrip("TooltipProvider", { delay: 0, closeDelay: 75, timeout: 300 });
  roundTrip("Tooltip", { trackCursorAxis: "x", disableHoverablePopup: true, defaultOpen: false });
  roundTrip("TooltipTrigger", { payload: false, closeOnClick: true, delay: 0, children: "Samples" });
  roundTrip("TooltipContent", { align: "end", side: "right", children: "7 samples" });
});

it("keeps distinct menu and submenu choices with exact checked, radio and disabled state", () => {
  const bindings = { click: vi.fn(), change: vi.fn(), highlight: vi.fn() };
  roundTrip("DropdownMenu", {
    open: false, triggerId: "file", loopFocus: false, modal: true, orientation: "vertical",
    onItemHighlighted: bindings.highlight,
  }, bindings);
  roundTrip("DropdownMenuTrigger", { payload: "file", delay: 0, openOnHover: false });
  roundTrip("DropdownMenuPortal", { keepMounted: true });
  roundTrip("DropdownMenuContent", { side: "bottom", align: "end", finalFocus: false });
  roundTrip("DropdownMenuGroup", { className: "actions" });
  roundTrip("DropdownMenuLabel", { inset: true, children: "File actions" });
  roundTrip("DropdownMenuItem", { variant: "destructive", label: "Delete", closeOnClick: false, onClick: bindings.click }, bindings);
  roundTrip("DropdownMenuShortcut", { children: "⌘D" });
  roundTrip("DropdownMenuSeparator", { orientation: "horizontal" });
  roundTrip("DropdownMenuCheckboxItem", { checked: false, onCheckedChange: bindings.change, children: "Wrap lines" }, bindings);
  roundTrip("DropdownMenuRadioGroup", { value: 0, disabled: false, onValueChange: bindings.change }, bindings);
  roundTrip("DropdownMenuRadioItem", { value: 0, label: "No indent", inset: false });
  roundTrip("DropdownMenuSub", { defaultOpen: false, closeParentOnEsc: false, loopFocus: true });
  roundTrip("DropdownMenuSubTrigger", { delay: 0, closeDelay: 70, openOnHover: true, label: "Export" });
  roundTrip("DropdownMenuSubContent", { side: "inline-end", sideOffset: 4, align: "start" });
});

it("preserves navigation selection and logical placement", () => {
  const change = vi.fn();
  roundTrip("NavigationMenu", { value: "docs", align: "start", orientation: "horizontal", onValueChange: change }, { change });
  roundTrip("NavigationMenuList", { children: "Sections" });
  roundTrip("NavigationMenuItem", { value: "docs" });
  roundTrip("NavigationMenuTrigger", { disabled: false, children: "Docs" });
  roundTrip("NavigationMenuContent", { keepMounted: false, children: "Reference" });
  roundTrip("NavigationMenuLink", { href: "/docs", active: true, closeOnClick: false });
  roundTrip("NavigationMenuIndicator", { className: "selected" });
  roundTrip("NavigationMenuPositioner", {
    positionMethod: "fixed", side: "inline-start", align: "center", sticky: true,
    arrowPadding: 0, disableAnchorTracking: false, collisionPadding: { top: 0, left: 6 },
    collisionAvoidance: { side: "flip", align: "shift", fallbackAxisSide: "end" },
  });
});

it("rejects malformed choices and missing host bindings at the affected control", () => {
  expect(() => fromComponentJson("NavigationMenuPositioner", {
    collisionAvoidance: { side: "COLLISION_STRATEGY_SHIFT", align: "COLLISION_STRATEGY_FLIP" },
  })).toThrow("NavigationMenuPositioner.collisionAvoidance.align");
  expect(() => fromComponentJson("TabsTrigger", {})).toThrow("TabsTrigger.value");
  expect(() => fromComponentJson("Select", { value: { binding: "city" } })).toThrow("Select.value");
  expect(() => fromComponentJson("Select", { items: { options: { items: [{ label: { text: "Missing value" } }] } } }))
    .toThrow(/Select.items.*value/);
  expect(() => fromComponentJson("PopoverContent", '{"side":"east"}')).toThrow(/east/);
  expect(() => fromComponentJson("Switch", '{"checked":true,"onClick":"run"}')).toThrow(/onClick/);
  expect(() => contractProps("AccordionItem", { value: { unknown: 1 } })).toThrow("AccordionItem.value");
  expect(() => fromComponentJson("Switch", { onCheckedChange: { name: "toString" } })).toThrow("Switch.onCheckedChange");
  expect(() => fromComponentJson("Switch", { onCheckedChange: { name: "action" } }, { action: "text" }))
    .toThrow("Switch.onCheckedChange");
});
