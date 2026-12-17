import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CodeBlock } from "./code-block";
import { CodeGroup } from "./code-group";
import { Terminal } from "./terminal";

const group = (props: { syncKey?: string; defaultValue?: string } = {}) => (
  <CodeGroup {...props}>
    <Terminal title="bun" code={"bun add @elide-dev/components"} />
    <Terminal title="npm" code={"npm install @elide-dev/components"} />
    <CodeBlock lang="ts" code={"import '@elide-dev/components';"} />
  </CodeGroup>
);

afterEach(() => localStorage.clear());

describe("CodeGroup", () => {
  it("labels tabs from children and keeps every panel in the document", () => {
    render(group());
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["bun", "npm", "ts"]);
    expect(screen.getByRole("tab", { name: "bun" })).toHaveAttribute("aria-selected", "true");
    expect(document.body).toHaveTextContent("npm install @elide-dev/components");
  });

  it("keeps hidden source text and mounts shell rows on first activation", async () => {
    const user = userEvent.setup();
    const { container } = render(<CodeGroup labels={["one", "two"]}>
      <CodeBlock lang="sh" code="echo one" />
      <CodeBlock lang="sh" code="echo two" />
    </CodeGroup>);
    expect(container.querySelector("[hidden] pre")).toHaveTextContent("echo two");
    expect(container.querySelectorAll(".eld-line")).toHaveLength(1);
    await user.click(screen.getByRole("tab", { name: "two" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("echo two");
    expect(container.querySelectorAll(".eld-line")).toHaveLength(2);
  });

  it("honors defaultValue", () => {
    render(group({ defaultValue: "npm" }));
    expect(screen.getByRole("tab", { name: "npm" })).toHaveAttribute("aria-selected", "true");
  });

  it("syncs groups sharing a key, and remembers the choice", async () => {
    const user = userEvent.setup();
    render(
      <>
        {group({ syncKey: "pm" })}
        {group({ syncKey: "pm" })}
      </>,
    );
    await user.click(screen.getAllByRole("tab", { name: "npm" })[0]!);
    for (const tab of screen.getAllByRole("tab", { name: "npm" })) expect(tab).toHaveAttribute("aria-selected", "true");
    expect(localStorage.getItem("elide:code-group:pm")).toBe("npm");
  });

  it("restores a remembered choice on mount, ignoring unknown values", () => {
    localStorage.setItem("elide:code-group:pm", "npm");
    const { unmount } = render(group({ syncKey: "pm" }));
    expect(screen.getByRole("tab", { name: "npm" })).toHaveAttribute("aria-selected", "true");
    unmount();
    localStorage.setItem("elide:code-group:pm", "yarn");
    render(group({ syncKey: "pm" }));
    expect(screen.getByRole("tab", { name: "bun" })).toHaveAttribute("aria-selected", "true");
  });

  it("follows changes made in other tabs (storage events)", () => {
    render(group({ syncKey: "pm" }));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "elide:code-group:pm", newValue: "ts" }));
    });
    expect(screen.getByRole("tab", { name: "ts" })).toHaveAttribute("aria-selected", "true");
  });

  it("puts the tabs in the window's title bar and moves focus with the choice", async () => {
    const user = userEvent.setup();
    const { container } = render(group());
    const bar = container.querySelector('[data-slot="code-surface-title"]:not([hidden] *)')!;
    expect(bar.querySelectorAll('[role="tab"]')).toHaveLength(3);
    screen.getByRole("tab", { name: "bun" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "npm" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("npm install");
  });

  it("shows a single choice as a plain label", () => {
    render(<CodeGroup labels={["bun"]}><Terminal code="bun add x" /></CodeGroup>);
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("tabpanel")).toBeNull();
    expect(screen.getByText("bun", { selector: "bdi" })).toBeVisible();
  });

  it("keeps a tab row above children that have no title bar", () => {
    render(<CodeGroup labels={["one", "two"]}><p>first</p><p>second</p></CodeGroup>);
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("first");
  });

  it("reports a copy with the choice that was showing", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.resolve() } });
    const calls: [string, string][] = [];
    render(<CodeGroup onCopyAction={(action, _button, label) => calls.push([action, label])}>
      <Terminal title="bun" code="bun add x" />
      <Terminal title="npm" code="npm install x" />
    </CodeGroup>);
    await user.click(screen.getByRole("tab", { name: "npm" }));
    await user.click(screen.getByRole("button", { name: "Copy" }));
    await vi.waitFor(() => expect(calls).toEqual([["attempt", "npm"], ["success", "npm"]]));
  });
});
