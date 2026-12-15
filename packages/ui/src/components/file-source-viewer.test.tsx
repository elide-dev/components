import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { files } from "../stories/fixtures/navigation";
import { FileSourceViewer, type RepositoryFile } from "./file-source-viewer";

it("pins the renamed file and range across filters and restores focus after inspection", async () => {
  const user = userEvent.setup();
  render(<FileSourceViewer {...roundTrip("FileSourceViewer", files, { more: files.loadDirectory, source: files.loadSource })} />);
  await user.click(screen.getByRole("treeitem", { name: "catalog.ts" }));
  await user.click(screen.getByText("Changed"));
  expect(screen.getByText(/src\/plans.ts/)).toBeVisible();
  await user.click(screen.getByText("Coverage gaps"));
  const button = screen.getByText("Inspect source");
  await user.click(button);
  expect(screen.getByRole("link", { name: "src/catalog.ts" })).toHaveAttribute("href", "./examples/runtime-kit.html#abc123-L2-L3");
  await user.click(screen.getByText("Back to files"));
  expect(button).toHaveFocus();
  expect(screen.getByRole("treeitem", { selected: true })).toHaveTextContent("catalog.ts");
});

it("pages a lazily opened directory, then searches full loaded paths", async () => {
  const user = userEvent.setup();
  const loadDirectory = vi.fn(files.loadDirectory!);
  render(<FileSourceViewer {...files} loadDirectory={loadDirectory} />);
  await user.click(screen.getByRole("treeitem", { name: "generated" }));
  await user.keyboard("{ArrowRight}{Enter}");
  expect(await screen.findByText("Plan31.java")).toBeVisible();
  await user.click(screen.getByText("Load files"));
  expect(loadDirectory).toHaveBeenLastCalledWith("generated", "abc123", "32");
  await user.type(screen.getByRole("searchbox"), "generated/Plan63.java{ArrowDown}{Enter}");
  await user.click(await screen.findByText("Inspect source"));
  expect(screen.getByText("Generated class")).toBeVisible();
});

it("ignores late responses, rejects mismatched revisions and skips binary fetches", async () => {
  const user = userEvent.setup();
  const pending = Promise.withResolvers<RepositoryFile["source"]>();
  const loadSource = vi.fn(async (path: string) => {
    if (path === "first.ts") return await pending.promise ?? null;
    if (path === "other.ts") return { ...files.files[0]!.source!, path, revision: "old" };
    return null;
  });
  render(<FileSourceViewer {...files} files={[{ path: "first.ts" }, { path: "gone.ts" }, { path: "other.ts" }, { path: "file.jar", binary: true }]} loadSource={loadSource} />);
  await user.click(screen.getByText("first.ts"));
  await user.click(screen.getByText("gone.ts"));
  await act(async () => pending.resolve({ ...files.files[0]!.source!, path: "first.ts" }));
  expect(screen.getByRole("status")).toHaveTextContent("Source unavailable");
  await user.click(screen.getByText("other.ts"));
  expect(screen.getByRole("status")).toHaveTextContent("Source unavailable");
  await user.click(screen.getByText("file.jar"));
  expect(screen.getByRole("status")).toHaveTextContent("Binary file");
  expect(loadSource).toHaveBeenCalledTimes(3);
});
