import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { artifacts } from "../stories/fixtures/navigation";
import { BuildArtifactBrowser } from "./build-artifact-browser";

it("resolves duplicate filenames in their own build and returns to the class", async () => {
  const user = userEvent.setup();
  render(<BuildArtifactBrowser {...roundTrip("BuildArtifactBrowser", artifacts)} />);
  await user.type(screen.getByRole("searchbox"), "PlanCatalog{ArrowDown}{ArrowDown}{Enter}");
  const producer = screen.getByRole("button", { name: /jar-build-414/ });
  await user.click(producer);
  expect(screen.getByRole("link", { name: "runtime-kit.jar" })).toHaveAttribute("href", "./examples/runtime-kit.html#build-414-artifact-2");
  expect(screen.getByRole("link", { name: ":runtime:jar" })).toHaveAttribute("href", "./examples/runtime-kit.html#build-414-jar");
  expect(screen.getByRole("link", { name: /Build record/ })).toHaveAttribute("href", "./examples/runtime-kit.html#build-414");
  await user.click(screen.getByText("Back to classes"));
  await waitFor(() => expect(producer).toHaveFocus());
  expect(screen.getByRole("treeitem", { selected: true })).toHaveTextContent("build-414");
  expect(screen.getByRole("searchbox")).toHaveValue("PlanCatalog");
});

it("shows partial builds and missing artifacts without substituting another file", async () => {
  const user = userEvent.setup();
  render(<BuildArtifactBrowser {...artifacts} />);
  expect(screen.getByText(/Partial report/)).toHaveTextContent("build-414");
  await user.click(screen.getByRole("treeitem", { name: "RuntimeKitMain.class" }));
  expect(screen.getByRole("status")).toHaveTextContent("missing-jmod");
  expect(screen.queryByText("runtime-kit.jar")).toBeNull();
});
