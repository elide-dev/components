import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { roundTrip } from "../contracts/test-helpers";
import { handoff, matching, proposal } from "../stories/fixtures/investigation";
import { EvidenceHandoff } from "./evidence-handoff";
import { verdict } from "../lib/review";

it("exports only the previewed fields, with separate opt-in per snapshot", async () => {
  const user = userEvent.setup();
  const onApprove = vi.fn();
  const props = roundTrip("EvidenceHandoff", { ...handoff, onApprove }, { onApprove });
  const request = { ...props.request, secret: "local", history: ["local"], execute: vi.fn(),
    proposal: { ...proposal, origin: { ...proposal.origin, log: "local", source: { ...proposal.origin.source, secret: "local" } } } };
  const { rerender } = render(<EvidenceHandoff {...props} request={request} />);
  await user.click(screen.getByText("Preview JSON"));
  const preview = screen.getByRole("region").textContent;
  await user.click(screen.getByText("Open approved copy"));
  expect(onApprove).toHaveBeenCalledExactlyOnceWith(preview);
  expect(preview).not.toMatch(/local|excerpt|observations|execute|history/);
  expect(request.execute).not.toHaveBeenCalled();
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByText("Open approved copy"));
  expect(JSON.parse(onApprove.mock.calls[1]![0])).toStrictEqual(handoff.request);
  rerender(<EvidenceHandoff {...props} request={{ ...request, excerpt: "new excerpt" }} />);
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByRole("region", { hidden: true }).textContent).not.toContain("new excerpt");
});

it("keeps the origin pinned, explains access failures and blocks re-export", () => {
  const { rerender } = render(<EvidenceHandoff {...handoff} onApprove={vi.fn()} unavailable="denied" />);
  expect(screen.getByText(/Failed · strict/)).toBeVisible();
  expect(screen.getByText("Access denied")).toBeVisible();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByText(/exposeDefault/)).toBeNull();
  rerender(<EvidenceHandoff {...handoff} unavailable="expired" />);
  expect(screen.getByText("Reference expired")).toBeVisible();
});

it("appends reruns and verifies only the matching strict pass", () => {
  const { rerender } = render(<EvidenceHandoff {...handoff} observations={handoff.observations.slice(0, 2)} />);
  expect(screen.queryByText("Verified")).toBeNull();
  expect(screen.getByText(/Different build/)).toBeVisible();
  expect(screen.getByText(/Different case/)).toBeVisible();
  rerender(<EvidenceHandoff {...handoff} />);
  expect(screen.getByText("Verified")).toBeVisible();
  expect(screen.getByText(/Failed · strict/)).toBeVisible();
  expect(screen.getAllByText(/· passed/)).toHaveLength(3);
});

it.each([
  { run: proposal.origin.run }, { proposalId: "different" }, { caseId: "different" }, { environment: "other" },
  { suiteRevision: "other" }, { parameters: "other" }, { outcome: "failed" }, { builtFrom: undefined },
  { artifact: "other" }, { builtFrom: proposal.base },
])("rejects mismatched or incomplete evidence %j", change => {
  expect(verdict(proposal, { ...matching, ...change })).not.toBe("verified");
});

it("pins an independent case identifier while waiting for the first rerun", () => {
  const origin = { ...proposal.origin, caseId: "namespace:strict" };
  const request = { ...handoff.request, proposal: { ...proposal, origin } };
  render(<EvidenceHandoff {...handoff} request={request} observations={[]} />);
  expect(screen.getByText(origin.caseId)).toBeVisible();
  expect(screen.getByText(/#L31/)).toHaveTextContent(origin.source.path);
  expect(screen.getByText("Unverified")).toBeVisible();
});
