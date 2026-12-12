import { CodeScene } from "../components/code-scene";
import { polyglotDebugScene } from "../stories/fixtures/scenes";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { AppNav } from "../components/app-nav";
import { Breadcrumbs } from "../components/breadcrumbs";
import { MobileNav } from "../components/mobile-nav";
import { PageFooterNav } from "../components/page-footer-nav";
import { SectionTabs } from "../components/section-tabs";
import { Sidebar } from "../components/sidebar";
import { TableOfContents } from "../components/table-of-contents";
import { I18nProvider, MessagesProvider } from "./provider";
import { en } from "./messages";
import ar from "./locales/ar";
import ja from "./locales/ja";

it.each([true, false])("renders stable navigation hooks with translateLandmarks=%s", translate => {
  const catalog = translate ? ar : en;
  const html = renderToString(
    <I18nProvider locale="ar" messages={ar} translateLandmarks={translate}>
      <AppNav links={[]} />
      <Breadcrumbs segments={[{ label: "API" }]} />
      <SectionTabs items={[]} />
      <Sidebar sections={[{ id: "api", title: "API" }]} activeSectionId="api" groups={[]} />
      <TableOfContents items={[]} activeId="api" />
      <PageFooterNav next={{ href: "/api", label: "API" }} />
    </I18nProvider>,
  );
  const root = new DOMParser().parseFromString(html, "text/html");
  for (const [hook, key] of [
    ["app-nav", "appNav"], ["breadcrumbs", "breadcrumbs"], ["section-tabs", "sectionTabs"],
    ["sidebar", "sidebar"], ["table-of-contents", "tableOfContents"], ["page-footer-nav", "pageFooterNav"],
  ] as const) {
    expect(root.querySelector(`nav[data-eld-landmark="${hook}"]`)?.getAttribute("aria-label")).toBe(catalog[key].navLabel);
  }
  expect(root.body.textContent).toContain(ar.tableOfContents.title);
  expect(root.body.textContent).toContain(ar.pageFooterNav.next);
});

it("inherits the policy across locales and allows provider and explicit name overrides", () => {
  render(<MessagesProvider translateLandmarks={false}>
    <I18nProvider locale="ja" messages={ja}>
      <Breadcrumbs segments={[]} />
      <MessagesProvider translateLandmarks><Breadcrumbs segments={[]} /></MessagesProvider>
      <Breadcrumbs segments={[]} aria-label="Custom" />
    </I18nProvider>
  </MessagesProvider>);
  for (const name of [en.breadcrumbs.navLabel, ja.breadcrumbs.navLabel, "Custom"]) {
    expect(screen.getByRole("navigation", { name })).toHaveAttribute("data-eld-landmark", "breadcrumbs");
  }
});

it("keeps a portaled mobile landmark stable and its dialog localized", async () => {
  render(<I18nProvider locale="ar" messages={ar} translateLandmarks={false}>
    <MobileNav open groups={[]} />
  </I18nProvider>);
  expect(await screen.findByRole("navigation", { name: en.mobileNav.navLabel })).toHaveAttribute("data-eld-landmark", "mobile-nav");
  expect(screen.getByRole("dialog")).toHaveAccessibleName(ar.mobileNav.dialogLabel);
});

it("keeps debugger region names stable while translating their visible headings", () => {
  render(<I18nProvider locale="ja" messages={ja} translateLandmarks={false}>
    <CodeScene scene={polyglotDebugScene} initialStep={2} />
  </I18nProvider>);
  for (const [key, hook] of [["locals", "code-locals"], ["callStack", "code-call-stack"]] as const) {
    const region = screen.getByRole("region", { name: en.codeScene[key] });
    expect(region).toHaveAttribute("data-eld-landmark", hook);
    expect(region).toHaveTextContent(ja.codeScene[key]);
  }
});
