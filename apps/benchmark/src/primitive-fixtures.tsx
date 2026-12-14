import React from "react";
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
} from "@elide-dev/components";
import type { Primitive } from "./primitive-names";

const indices = (count: number) => Array.from({ length: count }, (_, i) => i);
export const batch = indices(32);
const choices = indices(24);
const panels = ["Setup", "Build", "Test", "Deploy"];

export const fixtures: Record<Primitive, (active: boolean) => React.ReactNode> = {
  button: active => batch.map(i => <Button key={i} variant={active ? "outline" : "primary"}
    disabled={active} render={i % 2 ? <button type="button" /> : undefined}>Build {i}</Button>),
  badge: active => batch.map(i => <Badge key={i} dot={active} variant={active ? "supported" : "partial"}>
    {active ? "Passed" : "Running"} {i}
  </Badge>),
  separator: active => <div style={{ display: "flex", height: 320 }}>
    {batch.map(i => <Separator key={i} orientation={active ? "vertical" : "horizontal"} />)}
  </div>,
  switch: () => <Switch aria-label="Show details" />,
  "native-select": active => <NativeSelect aria-label="Project" value={active ? 23 : 0} onChange={() => {}}>
    {choices.map(i => <option key={i} value={i}>Project {i}</option>)}
  </NativeSelect>,
  select: active => <Select open={active} value={active ? "23" : "0"}>
    <SelectTrigger><SelectValue /></SelectTrigger>
    <SelectContent><SelectGroup>
      <SelectLabel>Projects</SelectLabel>
      {choices.map(i => <SelectItem key={i} value={String(i)}>Project {i}</SelectItem>)}
    </SelectGroup><SelectSeparator /><SelectItem value="all">All projects</SelectItem></SelectContent>
  </Select>,
  accordion: () => <Accordion>{panels.map(label => <AccordionItem key={label} value={label}>
    <AccordionTrigger>{label}</AccordionTrigger>
    <AccordionContent>Instructions for {label}</AccordionContent>
  </AccordionItem>)}</Accordion>,
  tabs: () => <Tabs defaultValue="Setup">
    <TabsList>{panels.map(label => <TabsTrigger key={label} value={label}>{label}</TabsTrigger>)}</TabsList>
    {panels.map(label => <TabsContent key={label} value={label}>Instructions for {label}</TabsContent>)}
  </Tabs>,
  "scroll-area": () => <ScrollArea style={{ height: 240 }}>
    {indices(160).map(i => <div key={i} style={{ height: 24 }}>Log line {i}</div>)}
  </ScrollArea>,
  tooltip: active => <TooltipProvider><Tooltip open={active}>
    <TooltipTrigger>Search</TooltipTrigger><TooltipContent>Open search</TooltipContent>
  </Tooltip></TooltipProvider>,
  popover: active => <Popover open={active}>
    <PopoverTrigger>Preview</PopoverTrigger>
    <PopoverContent><PopoverHeader><PopoverTitle>Project</PopoverTitle>
      <PopoverDescription>Build and test settings</PopoverDescription></PopoverHeader>
    </PopoverContent>
  </Popover>,
  "anchored-popover": active => <AnchoredPopover open={active} trigger={<button>Preview</button>}
    title="Project" description="Build and test settings" />,
  "dropdown-menu": active => <DropdownMenu open={active}>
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
  "navigation-menu": active => <NavigationMenu value={active ? "guide" : null}>
    <NavigationMenuList>
      <NavigationMenuItem value="guide"><NavigationMenuTrigger>Guide</NavigationMenuTrigger>
        <NavigationMenuContent>
          {panels.map(label => <NavigationMenuLink key={label} href={"#" + label}>{label}</NavigationMenuLink>)}
        </NavigationMenuContent>
      </NavigationMenuItem>
    </NavigationMenuList>
  </NavigationMenu>,
  dialog: active => <Dialog open={active}>
    <DialogTrigger>Deploy</DialogTrigger>
    <DialogContent>
      <DialogHeader><DialogTitle>Confirm deployment</DialogTitle>
        <DialogDescription>Publish the latest build?</DialogDescription></DialogHeader>
      <DialogFooter><DialogClose>Cancel</DialogClose><button>Deploy</button></DialogFooter>
    </DialogContent>
  </Dialog>,
  sheet: active => <Sheet open={active}>
    <SheetTrigger>Settings</SheetTrigger>
    <SheetContent>
      <SheetHeader><SheetTitle>Settings</SheetTitle><SheetDescription>Project preferences</SheetDescription></SheetHeader>
      <SheetFooter><SheetClose>Done</SheetClose></SheetFooter>
    </SheetContent>
  </Sheet>,
};
