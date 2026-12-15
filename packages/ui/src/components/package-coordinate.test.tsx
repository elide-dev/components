import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { gson, scoped } from "../stories/fixtures/engineering";
import { PackageCoordinate } from "./package-coordinate";

it("copies the producer's exact encoded PURL and distinguishes the request from the artifact", async () => {
  const user = userEvent.setup();
  render(<PackageCoordinate {...roundTrip("PackageCoordinate", scoped)} />);
  await user.click(screen.getByRole("button", { name: "Copy PURL" }));
  expect(await navigator.clipboard.readText()).toBe(scoped.purl);
  await user.click(screen.getByText(scoped.coordinate));
  expect(screen.getByText("^1.2.0")).toBeVisible();
  expect(screen.getByText("report-renderer-1.2.3.tgz")).toBeVisible();
  expect(screen.getByText("report-ui, renderer")).toBeVisible();
  expect(screen.getByText(scoped.integrity!)).toBeVisible();
});

it("keeps missing provenance unknown and preserves supplied destinations", async () => {
  const user = userEvent.setup();
  render(<PackageCoordinate {...gson} />);
  await user.click(screen.getByText(gson.coordinate));
  expect(screen.getAllByText("Unknown")).toHaveLength(4);
  expect(screen.getByRole("link", { name: "Manifest" })).toHaveAttribute("href", gson.links[0]!.href);
});
