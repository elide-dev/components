import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { coldInstall, warmInstall } from "@elide-dev/code-core/fixtures/installs";
import { InstallRecording } from "./InstallRecording";

it("seeks to concurrent transfers, steps within the tie and replaces the recording", () => {
  const { rerender } = render(<InstallRecording key="cold" records={coldInstall} />);
  const slider = screen.getByRole("slider");
  fireEvent.change(slider, { target: { value: "1790" } });
  expect(screen.getByText("24 / 50")).toBeVisible();
  expect(screen.getAllByText("Inconsistent total ·")).toHaveLength(2);
  fireEvent.click(screen.getByText("Previous event"));
  expect(screen.getByText("23 / 50")).toBeVisible();
  expect(slider).toHaveValue("1790");
  expect(screen.getAllByText("Inconsistent total ·")).toHaveLength(1);
  fireEvent.change(slider, { target: { value: "0" } });
  expect(screen.getByText("No operations yet")).toBeVisible();
  rerender(<InstallRecording key="warm" records={warmInstall} />);
  expect(screen.getByText("skipped")).toBeVisible();
  expect(screen.queryByText(/Maven transfer/)).toBeNull();
});
