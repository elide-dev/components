import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeAll } from "vitest";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

// jsdom is missing several browser APIs Base UI's Select relies on.
beforeAll(() => {
  if (typeof window.PointerEvent === "undefined") {
    window.PointerEvent = class PointerEvent extends MouseEvent {} as typeof window.PointerEvent;
  }
  if (typeof window.ResizeObserver === "undefined") {
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof window.ResizeObserver;
  }
  Element.prototype.scrollIntoView = () => {};
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = () => {};
  }
});

function renderSelect(props?: React.ComponentProps<typeof Select>) {
  return render(
    <Select {...props}>
      <SelectTrigger>
        <SelectValue placeholder="Pick a fruit" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="apple">Apple</SelectItem>
        <SelectItem value="banana">Banana</SelectItem>
      </SelectContent>
    </Select>
  );
}

describe("Select", () => {
  it("renders a trigger showing the placeholder", () => {
    renderSelect();
    const trigger = screen.getByRole("combobox");
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveTextContent("Pick a fruit");
  });

  it("keeps the popup out of the DOM until opened", () => {
    renderSelect();
    expect(screen.queryByRole("option", { name: "Apple" })).not.toBeInTheDocument();
  });

  it("opens the popup and reveals the items on trigger click", async () => {
    const user = userEvent.setup();
    renderSelect();

    await user.click(screen.getByRole("combobox"));

    expect(await screen.findByRole("option", { name: "Apple" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Banana" })).toBeInTheDocument();
  });

  it("selects an item, firing onValueChange and updating the trigger", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    renderSelect({ onValueChange });

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Banana" }));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith("banana", expect.anything());
    // SelectValue renders the raw value (no `items` label map is supplied).
    expect(screen.getByRole("combobox")).toHaveTextContent("banana");
  });

  it("renders the selected value from defaultValue", () => {
    renderSelect({ defaultValue: "apple" });
    expect(screen.getByRole("combobox")).toHaveTextContent("apple");
  });

  it("carries the trigger data-slot and default size", () => {
    renderSelect();
    const trigger = screen.getByRole("combobox");
    expect(trigger).toHaveAttribute("data-slot", "select-trigger");
    expect(trigger).toHaveAttribute("data-size", "default");
  });

  it("merges a consumer className on the trigger", () => {
    render(
      <Select>
        <SelectTrigger className="my-trigger">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
      </Select>
    );
    expect(screen.getByRole("combobox")).toHaveClass("my-trigger");
  });

  it("keeps text labels and checkmarks current when a controlled list changes", () => {
    const list = (value: string, prefix: string, disabled = false) => (
      <Select open value={value}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          {[0, 1].map(id => (
            <SelectItem key={id} value={String(id)} disabled={disabled && id === 0}>
              {prefix} {id}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
    const { rerender } = render(list("0", "Project"));
    const first = screen.getByRole("option", { name: "Project 0" });
    const second = screen.getByRole("option", { name: "Project 1" });
    expect(first).toHaveAttribute("aria-selected", "true");
    expect(first.querySelector("[data-glyph]")).toBeInTheDocument();
    expect(second.querySelector("[data-glyph]")).toBeNull();

    rerender(list("1", "Project"));
    expect(first).toHaveAttribute("aria-selected", "false");
    expect(first.querySelector("[data-glyph]")).toBeNull();
    expect(second.querySelector("[data-glyph]")).toBeInTheDocument();

    rerender(list("1", "Team", true));
    expect(first).toHaveAccessibleName("Team 0");
    expect(first).toHaveAttribute("data-disabled");
    expect(second).toHaveAccessibleName("Team 1");
  });

  it("keeps the selection indicator in a caller-supplied option element", () => {
    render(<Select open value="apple">
      <SelectTrigger><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="apple" render={<div data-custom />}>Apple</SelectItem>
      </SelectContent>
    </Select>);
    const option = screen.getByRole("option", { name: "Apple" });
    expect(option).toHaveAttribute("data-custom");
    expect(option.querySelector("[data-glyph]")).toBeInTheDocument();
  });

  it("preserves rich option children and selects by keyboard", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Select defaultValue="apple" onValueChange={onValueChange}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="apple">Apple</SelectItem>
          <SelectItem value="banana">Fresh <strong>banana</strong></SelectItem>
        </SelectContent>
      </Select>
    );
    const trigger = screen.getByRole("combobox");
    trigger.focus();
    await user.keyboard("{Enter}");
    const banana = await screen.findByRole("option", { name: "Fresh banana" });
    expect(banana.querySelector("strong")).toHaveTextContent("banana");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenCalledWith("banana", expect.anything());
    expect(trigger).toHaveTextContent("banana");
  });
});
