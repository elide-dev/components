import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { profile } from "../stories/fixtures/investigation";
import { ProfileFlameGraph } from "./profile-flame-graph";

it("aggregates recursive call paths without losing empty or unknown stacks", async () => {
  const user = userEvent.setup();
  const { container } = render(<ProfileFlameGraph {...roundTrip("ProfileFlameGraph", profile)} />);
  expect(screen.getByText(/Total CPU/)).toHaveTextContent("100 ms");
  expect(screen.getByRole("button", { name: /main \/ Unknown · 0xff\s*10/ })).toHaveTextContent("10 ms");
  expect(screen.getByRole("button", { name: /^Unknown\s*5/ })).toBeVisible();
  const nested = screen.getByRole("button", { name: /main \/ load \/ parse \/ parse\s*32/ });
  nested.focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("status")).toHaveTextContent("Inclusive 32 ms · Self 11 ms");
  expect(screen.getByRole("link")).toHaveTextContent("Parser source");
  const tile = container.querySelector<HTMLButtonElement>('button[tabindex="-1"][aria-pressed="true"]')!;
  expect(tile.style.width).toBe("32%");
  expect(tile.style.bottom).toBe("90px");
  await user.click(screen.getByText("Zoom to frame"));
  expect(tile.style.width).toBe("100%");
  expect(screen.getByText(/Total CPU/)).toHaveTextContent("100 ms");
  await user.click(screen.getByText("Reset"));
  await user.click(screen.getByRole("button", { name: /parse · 45/ }));
  expect(screen.getByRole("status")).toHaveTextContent("Self 13 ms");
  await user.click(screen.getByRole("button", { name: /main \/ load \/ read\s*15/ }));
  expect(screen.getByRole("link")).toHaveTextContent("Read span");
});

it("coalesces duplicate stacks, ignores sample order and exposes no invented links", () => {
  const { rerender } = render(<ProfileFlameGraph {...profile} samples={[
    { stack: ["main"], weight: 2 }, { stack: ["main"], weight: 3 },
  ]} />);
  expect(screen.getByRole("status")).toHaveTextContent("Inclusive 5 ms · Self 5 ms");
  expect(screen.queryByRole("link")).toBeNull();
  rerender(<ProfileFlameGraph {...profile} samples={[...profile.samples].reverse()} />);
  expect(screen.getByRole("status")).toHaveTextContent("Inclusive 95 ms · Self 0 ms");
  rerender(<ProfileFlameGraph {...profile} samples={[]} />);
  expect(screen.getByText("No samples")).toBeVisible();
});

it("links a clicked flame to its exact row and leaves zoom when following a caller", async () => {
  const user = userEvent.setup();
  render(<ProfileFlameGraph {...profile} />);
  const tile = screen.getByRole("button", { name: "read" });
  await user.click(tile);
  expect(tile).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /main \/ load \/ read/ })).toHaveAttribute("aria-pressed", "true");
  await user.click(screen.getByText("Zoom to frame"));
  expect(tile.style.width).toBe("100%");
  await user.click(screen.getByRole("button", { name: /load · 60/ }));
  expect(screen.getByRole("status")).toHaveTextContent("Inclusive 60 ms");
  expect(screen.getByText("Reset")).toBeDisabled();
  expect(tile.style.width).toBe("15%");
});

it("reports invalid or overflowing capture weights without showing a partial total", () => {
  const { rerender } = render(<ProfileFlameGraph {...profile} samples={[...profile.samples, { stack: [], weight: -1 }]} />);
  expect(screen.getByRole("status")).toHaveTextContent(profile.labels.unknown);
  const large = { stack: ["main"], weight: Number.MAX_VALUE };
  rerender(<ProfileFlameGraph {...profile} samples={[large, large]} />);
  expect(screen.getByRole("status")).toHaveTextContent(profile.labels.unknown);
  expect(screen.queryByText(/Total CPU/)).toBeNull();
});

it("places equal-weight siblings consistently when samples arrive in reverse order", () => {
  const samples = ["read", "parse"].map(id => ({ stack: ["main", id], weight: 1 }));
  const { rerender } = render(<ProfileFlameGraph {...profile} samples={samples} />);
  const left = screen.getByRole("button", { name: "parse" });
  expect(left.style.left).toBe("0%");
  rerender(<ProfileFlameGraph {...profile} samples={[...samples].reverse()} />);
  expect(left).toBeInTheDocument();
  expect(left.style.left).toBe("0%");
  expect(screen.getByRole("button", { name: "read" }).style.left).toBe("50%");
});
