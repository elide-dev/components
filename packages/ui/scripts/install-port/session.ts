import { fromBinary, toBinary } from "@bufbuild/protobuf";
import { InstallBatchSchema, InstallCheckpointSchema, InstallEventSchema, type InstallCheckpoint } from "../../src/contracts/gen/elide/surfaces/v1/install_pb";
import { InstallDeltaSchema } from "../../src/contracts/gen/elide/surfaces/v1/session_pb";

export const serialize = (state: InstallCheckpoint) => toBinary(InstallCheckpointSchema, state);

export function split(bytes: Uint8Array) {
  return fromBinary(InstallBatchSchema, bytes).records.map(event => toBinary(InstallEventSchema, event));
}

// Mirror only the wire changes. All transition decisions remain in the guest.
export function merge(state: InstallCheckpoint, bytes: Uint8Array) {
  const change = fromBinary(InstallDeltaSchema, bytes);
  if (change.position !== state.position + 1n) throw new Error("Noncontiguous delta");
  state.position = change.position;
  state.atMs = change.atMs;
  state.incomplete = change.incomplete;
  state.cache = change.cache;
  if (change.attempt) {
    const i = state.attempts.findIndex(a => a.attemptId === change.attempt?.attemptId);
    state.attempts[i < 0 ? state.attempts.length : i] = change.attempt;
  }
  if (change.dependency) state.dependencies.push(change.dependency);
  if (change.packageCoordinate !== undefined) state.packages.push(change.packageCoordinate);
}
