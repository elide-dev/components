import { expect, it, vi } from "vitest";
import { contractProps, fromComponentJson } from "./index";
import { roundTrip } from "./test-helpers";

it("retains ordered routes, optional destinations and the host router", () => {
  const bindings = {
    brand: <strong>Elide</strong>, search: vi.fn(), theme: vi.fn(), locale: vi.fn(), route: vi.fn(),
  };
  const guide = { label: "Guide", href: "/guide" };
  const links = [{ ...guide, active: false }, { label: "API", href: "/api", active: true }];
  const nav = roundTrip("AppNav", {
    links, logo: bindings.brand, searchPlaceholder: "Search", locale: "EN",
    installHref: "/setup", changelogHref: "/news", onSearchClick: bindings.search,
    onThemeToggle: bindings.theme, onLocaleClick: bindings.locale, className: "top",
  }, bindings);
  expect(nav.logo).toBe(bindings.brand);
  roundTrip("Breadcrumbs", { segments: [guide, { label: "Install" }] });
  roundTrip("PageFooterNav", { next: guide });
  const tabs = roundTrip("SectionTabs", {
    items: links, version: { label: "1.7", status: "beta" }, onSelect: bindings.route,
  }, bindings);
  tabs.onSelect?.(tabs.items[0]!.href);
  expect(bindings.route).toHaveBeenCalledWith("/guide");
});

it("restores shared sidebar items, nested slots and the controlled mobile drawer", () => {
  const bindings = {
    icon: <span>λ</span>, content: <main>Start</main>, route: vi.fn(), section: vi.fn(), open: vi.fn(), search: vi.fn(),
  };
  const section = { title: "Runtime", subtitle: "Reference", icon: bindings.icon };
  const sections = [{ ...section, id: "runtime" }];
  const item = { label: "Types", href: "/types", active: true, external: false, onSelect: bindings.route };
  const group = { label: "API", items: [item, { label: "Workers", comingSoon: true }] };
  roundTrip("SectionSwitcher", { sections, activeId: "runtime", onSectionChange: bindings.section }, bindings);
  roundTrip("SidebarItem", item, bindings);
  roundTrip("SidebarGroup", { ...group, className: "sidebar" }, bindings);
  const sidebar = roundTrip("Sidebar", {
    sections, activeSectionId: "runtime", onSectionChange: bindings.section, groups: [group],
  }, bindings);
  expect(sidebar.groups[0]!.items[0]!.onSelect).toBe(bindings.route);
  const mobile = roundTrip("MobileNav", {
    groups: [{ label: "API", items: [{ label: "Types", href: "/types", active: false }] }],
    section, logo: "Elide", children: bindings.content, onSearch: bindings.search,
    open: false, onOpenChange: bindings.open, changelogHref: "/news", searchPlaceholder: "",
  }, bindings);
  expect(mobile.children).toBe(bindings.content);
});

it("distinguishes scroll tracking, an explicitly empty selection and a pinned target", () => {
  const items = [{ id: "v1", label: "Release", detail: "Release story", depth: 0, date: { label: "June 2", dateTime: "2026-06-02" } }];
  roundTrip("TableOfContents", { items });
  roundTrip("TableOfContents", { items, activeId: null, activationOffset: 0, variant: "default" });
  const select = vi.fn();
  roundTrip("TableOfContents", {
    items, activeId: "v1", title: "Releases", variant: "release", activation: "section", onSelect: select,
  }, { select });
});

it("binds rich commands and assistant actions without transferring executable code", () => {
  const bindings = { mark: <span>↗</span>, name: <b>Install</b>, copy: vi.fn(), open: vi.fn() };
  const item = {
    id: "install", title: bindings.name, icon: bindings.mark, keywords: "setup", subtitle: "Guide", onSelect: bindings.copy,
  };
  const groups = [{ heading: "Pages", items: [item] }];
  roundTrip("CommandPalette", {
    groups, open: false, onOpenChange: bindings.open, filter: false, placeholder: "Search", emptyMessage: "No pages",
  }, bindings);
  roundTrip("AiActions", {
    title: "Export", markdown: "# Guide", actions: [
      { label: "ChatGPT", href: "/chat", assistant: "chatgpt", external: true, icon: bindings.mark },
      { label: "Copy", mark: bindings.mark, onClick: bindings.copy },
    ],
  }, bindings);
  roundTrip("AiActions", {});
  roundTrip("AiActions", { actions: [] });
  expect(() => contractProps("CommandPalette", { groups })).toThrow("CommandPalette.groups[0].items[0].title");
  expect(() => fromComponentJson("CommandPalette", { groups: [{ heading: "Pages", items: [{ id: "bare" }] }] }))
    .toThrow("CommandPalette.groups[0].items[0].title");
});

it("keeps named parameter slots and examples shared across reference views", () => {
  const bindings = { example: <code>read(path)</code>, open: vi.fn() };
  const param = { name: "path", type: "string", description: "Input file", className: "param" };
  roundTrip("ParamRow", param);
  roundTrip("ApiMethod", {
    signature: "read(path)", status: "implemented", description: "Read a file",
    params: [param], example: bindings.example, anchorId: "read",
  }, bindings);
  roundTrip("ApiMethod", { signature: bindings.example, params: [] }, bindings);
  roundTrip("FeatureCard", {
    title: "Filesystem", description: "File access", icon: bindings.example,
    href: "/fs", badge: 0, external: false, onSelect: bindings.open,
  }, bindings);
});

it("preserves zero, explicit null and false in slots and omitted versus empty column overrides", () => {
  roundTrip("StatStrip", {
    stats: [{ label: "Methods", value: 0, emphasis: false }, { label: "Types", value: false }], columns: 2,
  });
  const bindings = { method: <code>read()</code> };
  const rows = [
    { method: bindings.method, status: "partial" as const, notes: null },
    { method: "close()", status: "yes" as const },
    { method: "remove()", status: "no" as const, notes: "Pending" },
  ];
  roundTrip("SupportMatrix", { rows }, bindings);
  roundTrip("SupportMatrix", { rows, columns: [] }, bindings);
  roundTrip("SupportMatrix", {
    rows, caption: "File support", columns: [
      { key: "method", label: "Method", align: "start" }, { key: "status", label: "Status", align: "center" },
      { key: "notes", label: "Notes", align: "left" },
    ],
  }, bindings);
});
