import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { CopyCommand } from "./copy-command";

describe("CopyCommand", () => {
  it("renders the command and the default prompt glyph", () => {
    render(<CopyCommand command="curl elide.sh | bash" />);
    const code = screen.getByText((_, el) => el?.tagName === "CODE" && el.textContent === "curl elide.sh | bash");
    expect(code).toBeInTheDocument();
    // A command with a prompt is highlighted as shell: the program name is its own token.
    expect(code.querySelector(".sh-command")?.textContent).toBe("curl");
    expect(screen.getByText("$")).toBeInTheDocument();
  });

  it("supports a custom prompt glyph", () => {
    render(<CopyCommand command="elide run app.ts" prompt=">" />);
    expect(screen.getByText(">")).toBeInTheDocument();
  });

  it("gives the copy button an accessible name", () => {
    render(<CopyCommand command="curl elide.sh | bash" />);
    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
  });

  it("copies the command to the clipboard when the copy button is clicked", async () => {
    // `userEvent.setup()` installs its own clipboard stub as a getter-only
    // property, so it must be overridden *after* setup (and via
    // `defineProperty`, since plain assignment fails against the getter).
    const user = userEvent.setup();
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    render(<CopyCommand command="curl elide.sh | bash" />);
    await user.click(screen.getByRole("button", { name: "Copy" }));

    expect(writeText).toHaveBeenCalledWith("curl elide.sh | bash");
  });
  it("does not announce success when clipboard access is denied", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockRejectedValue(new Error("Permission denied")) },
      configurable: true,
    });
    render(<CopyCommand command="elide run app.ts" label="Copy" />);
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copied" })).not.toBeInTheDocument();
  });


  it("shows context lines around the command and leaves them out of Copy", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<CopyCommand command='"npm:clsx@2.1.1"' prompt="" lang="pkl" before="dependencies {" after="}" />);
    const code = screen.getByText((_, el) => el?.tagName === "CODE");
    expect(code.textContent).toBe('dependencies {  "npm:clsx@2.1.1"}');
    await user.click(screen.getByRole("button", { name: "Copy" }));
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('"npm:clsx@2.1.1"'));
  });
});
