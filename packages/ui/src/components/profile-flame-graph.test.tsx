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
