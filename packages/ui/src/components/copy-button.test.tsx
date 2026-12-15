import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CopyButton } from "./copy-button";
import { CopyCommand } from "./copy-command";

describe("copy actions", () => {
  it("reports the button and outcome without the command", async () => {
    const user = userEvent.setup();
    const onCopyAction = vi.fn();
    render(<CopyCommand command="private" onCopyAction={onCopyAction} />);
    const button = screen.getByRole("button");
    await user.click(button);
    expect(onCopyAction.mock.calls).toEqual([["attempt", button], ["success", button]]);
    expect(button).toHaveAccessibleName("Copied");
  });

  it.each(["denied", "unavailable"])("reports %s and preserves the localized retry label", async outcome => {
    const user = userEvent.setup();
    const onCopyAction = vi.fn();
    const clipboard = outcome === "denied"
      ? { writeText: vi.fn().mockRejectedValue(new DOMException("private", "NotAllowedError")) }
      : undefined;
    Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
    render(<CopyButton value="private" data-tracked-copy copyLabel="Kopieren" onCopyAction={onCopyAction} />);
    const button = screen.getByRole("button");
    await user.click(button);
    expect(onCopyAction.mock.calls).toEqual([["attempt", button], [outcome, button]]);
    expect(button).toHaveAccessibleName("Kopieren");
    expect(button).toHaveAttribute("data-tracked-copy");
  });
});
