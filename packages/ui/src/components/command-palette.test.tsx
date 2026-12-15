import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { MessagesProvider } from "../i18n/provider";
import { CommandPalette, type CommandGroup } from "./command-palette";

function makeGroups(overrides?: {
  home?: () => void;
  docs?: () => void;
  python?: () => void;
}): CommandGroup[] {
  return [
    {
      heading: "Pages",
      items: [
        { id: "home", title: "Home", onSelect: overrides?.home },
        { id: "docs", title: "Docs", subtitle: "Read the docs", onSelect: overrides?.docs },
      ],
    },
    {
      heading: "Languages",
      items: [{ id: "py", title: "Python", keywords: "python snake", onSelect: overrides?.python }],
    },
  ];
}

describe("CommandPalette", () => {
  it("starts at the first command after closing and reopening", async () => {
    const user = userEvent.setup();
    const home = vi.fn();
    const groups = makeGroups({ home });
    const { rerender } = render(<CommandPalette open groups={groups} />);
    await user.click(screen.getByRole("textbox"));
    await user.keyboard("{ArrowDown}");
    rerender(<CommandPalette open={false} groups={groups} />);
    rerender(<CommandPalette open groups={groups} />);
    await user.click(screen.getByRole("textbox"));
    await user.keyboard("{Enter}");
    expect(home).toHaveBeenCalledOnce();
  });

  it("renders nothing while closed", () => {
    render(<CommandPalette open={false} groups={makeGroups()} />);
    expect(screen.queryByRole("button", { name: /Home/ })).not.toBeInTheDocument();
  });

  it("renders the search input, group headings, and items when open", () => {
    render(<CommandPalette open groups={makeGroups()} placeholder="Find anything" />);
    expect(screen.getByRole("textbox", { name: "Find anything" })).toBeInTheDocument();
    expect(screen.getByText("Pages")).toBeInTheDocument();
    expect(screen.getByText("Languages")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Home/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Python/ })).toBeInTheDocument();
  });

  it("filters items as the user types", async () => {
    const user = userEvent.setup();
    render(<CommandPalette open groups={makeGroups()} />);

    await user.type(screen.getByRole("textbox"), "python");

    expect(screen.getByRole("button", { name: /Python/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Home/ })).not.toBeInTheDocument();
    // The empty "Pages" group is dropped entirely.
    expect(screen.queryByText("Pages")).not.toBeInTheDocument();
  });

  it("refreshes normalized matches when the locale or commands change mid-query", async () => {
    const user = userEvent.setup();
    const groups = [{ heading: "Commands", items: [{ id: "i", title: "Inspect" }] }];
    const palette = (locale: string, options = groups) => (
      <MessagesProvider locale={locale}>
        <CommandPalette open groups={options} emptyMessage="Nothing here" />
      </MessagesProvider>
    );
    const { rerender } = render(palette("en"));
    await user.type(screen.getByRole("textbox"), "in");
    expect(screen.getByText("Inspect")).toBeInTheDocument();
    rerender(palette("tr"));
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    rerender(palette("tr", [{ heading: "Commands", items: [{ id: "i", title: "İncele" }] }]));
    expect(screen.getByText("İncele")).toBeInTheDocument();
  });

  it("shows the empty message when nothing matches", async () => {
    const user = userEvent.setup();
    render(<CommandPalette open groups={makeGroups()} emptyMessage="Nothing here" />);

    await user.type(screen.getByRole("textbox"), "zzzzz");

    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("fires the item's onSelect and requests close when clicked", async () => {
    const user = userEvent.setup();
    const home = vi.fn();
    const onOpenChange = vi.fn();
    render(<CommandPalette open onOpenChange={onOpenChange} groups={makeGroups({ home })} />);

    await user.click(screen.getByRole("button", { name: /Home/ }));

    expect(home).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("selects the item under the keyboard cursor on Enter", async () => {
    const user = userEvent.setup();
    const home = vi.fn();
    const docs = vi.fn();
    render(<CommandPalette open groups={makeGroups({ home, docs })} />);
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());

    // Cursor starts on the first item (Home); ArrowDown moves to Docs.
    await user.keyboard("{ArrowDown}{Enter}");

    expect(docs).toHaveBeenCalledTimes(1);
    expect(home).not.toHaveBeenCalled();
  });

  it("wraps to the last item on ArrowUp from the top", async () => {
    const user = userEvent.setup();
    const python = vi.fn();
    render(<CommandPalette open groups={makeGroups({ python })} />);
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());

    await user.keyboard("{ArrowUp}{Enter}");

    expect(python).toHaveBeenCalledTimes(1);
  });

  it("continues keyboard navigation from the hovered row across groups", async () => {
    const user = userEvent.setup();
    const docs = vi.fn();
    const python = vi.fn();
    render(<CommandPalette open groups={makeGroups({ docs, python })} />);
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());

    await user.hover(screen.getByRole("button", { name: /Docs/ }));
    await user.keyboard("{ArrowDown}{Enter}");

    expect(python).toHaveBeenCalledTimes(1);
    expect(docs).not.toHaveBeenCalled();
  });

  it("uses the current selection and close callbacks after props change", async () => {
    const user = userEvent.setup();
    const previousHome = vi.fn();
    const home = vi.fn();
    const previousClose = vi.fn();
    const close = vi.fn();
    const { rerender } = render(
      <CommandPalette open groups={makeGroups({ home: previousHome })} onOpenChange={previousClose} />,
    );
    rerender(<CommandPalette open groups={makeGroups({ home })} onOpenChange={close} />);

    await user.click(screen.getByRole("button", { name: /Home/ }));

    expect(home).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledWith(false);
    expect(previousHome).not.toHaveBeenCalled();
    expect(previousClose).not.toHaveBeenCalled();
  });
});

it("lets a host rank remote links, announce status and operate the footer independently", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const select = vi.fn();
  const more = vi.fn();
  const groups = [{ heading: "Results", items: [{ id: "one", title: "Result", href: "#result", onSelect: select }] }];
  render(<CommandPalette open query="query" filter={false} onQueryChange={change} groups={groups}
    label="Inventory" inputLabel="Find" closeLabel="Close" status="One match"
    footer={<button type="button" onClick={more}>More</button>} />);
  const input = screen.getByRole("textbox", { name: "Find" });
  await user.type(input, "x");
  expect(change).toHaveBeenCalledWith("queryx");
  expect(input).toHaveValue("query");
  expect(screen.getByRole("status")).toHaveTextContent("One match");
  expect(screen.getByRole("link")).toHaveAttribute("href", "#result");
  await user.keyboard("{Enter}");
  expect(select).toHaveBeenCalledOnce();
  screen.getByRole("button", { name: "More" }).focus();
  await user.keyboard("{Enter}");
  expect(more).toHaveBeenCalledOnce();
  expect(select).toHaveBeenCalledOnce();
});

it("resets the cursor when a remote refresh removes the active row", async () => {
  const user = userEvent.setup();
  const select = vi.fn();
  const palette = (groups: CommandGroup[]) => <CommandPalette open query="query" filter={false} groups={groups} />;
  const { rerender } = render(palette(makeGroups()));
  await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
  await user.keyboard("{ArrowDown}");
  rerender(palette([{ heading: "Results", items: [{ id: "one", title: "Only result", onSelect: select }] }]));
  await user.keyboard("{Enter}");
  expect(select).toHaveBeenCalledOnce();
});
