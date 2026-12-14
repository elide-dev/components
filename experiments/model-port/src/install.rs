use crate::wire::{
    install_event::Payload, InstallAttempt, InstallBatch, InstallCheckpoint, InstallEdge,
    InstallEvent, InstallProgress,
};
use prost::Message;
use std::collections::HashMap;

const MAX_SAFE: u64 = (1 << 53) - 1;

fn valid_progress(p: &InstallProgress, inconsistent: bool) -> bool {
    let Some(value) = p.value else { return false };
    matches!(
        p.unit.as_str(),
        "bytes" | "percent" | "packages" | "tasks" | "units"
    ) && value.is_finite()
        && value >= 0.
        && match p.total {
            Some(total) => total.is_finite() && total >= 0. && (value > total) == inconsistent,
            None => !inconsistent,
        }
}

fn outcome(s: &str) -> bool {
    matches!(s, "passed" | "failed" | "skipped" | "ended")
}

fn cache(s: &str) -> bool {
    matches!(s, "cold" | "warm")
}

fn valid_payload(p: &Payload) -> bool {
    match p {
        Payload::Progress(progress) => valid_progress(progress, false),
        Payload::Inconsistent(progress) => valid_progress(progress, true),
        Payload::Cache(s) => cache(s),
        Payload::Finish(s) => outcome(s),
        Payload::Summary(count) => *count <= MAX_SAFE,
        _ => true,
    }
}

type Index = HashMap<String, usize>;

fn restore(state: &InstallCheckpoint) -> Option<Index> {
    if state.version != 1
        || state.session_id.is_empty()
        || state.position > MAX_SAFE
        || !state.at_ms.is_finite()
        || state.at_ms < 0.
        || state.cache.as_deref().is_some_and(|s| !cache(s))
        || (state.attempts.len() + state.dependencies.len() + state.packages.len()) as u64
            > state.position
        || (state.position == 0 && (state.at_ms != 0. || state.incomplete || state.cache.is_some()))
    {
        return None;
    }
    let mut index = Index::new();
    for (i, a) in state.attempts.iter().enumerate() {
        if a.attempt_id.is_empty()
            || a.operation_id.is_empty()
            || index.insert(a.attempt_id.clone(), i).is_some()
            || a.outcome.as_deref().is_some_and(|s| !outcome(s))
            || a.resolved_packages.is_some_and(|n| n > MAX_SAFE)
            || !a
                .progress
                .as_ref()
                .map_or(!a.inconsistent, |p| valid_progress(p, a.inconsistent))
        {
            return None;
        }
    }
    Some(index)
}

// Structural errors reject the batch. Admitted diagnostics and invalid
// transitions advance the cursor and preserve the last trustworthy facts.
fn apply(state: &mut InstallCheckpoint, index: &mut Index, event: InstallEvent) -> Option<()> {
    let payload = event.payload?;
    if event.session_id != state.session_id
        || event.position != state.position + 1
        || event.position > MAX_SAFE
        || !event.at_ms.is_finite()
        || event.at_ms < state.at_ms
        || event.producer_id.is_empty()
        || !(1..=MAX_SAFE).contains(&event.sequence)
        || event.operation_id.is_empty()
        || event.attempt_id.is_empty()
        || event.source_ms.is_some_and(|ms| !ms.is_finite())
        || !valid_payload(&payload)
    {
        return None;
    }
    state.position = event.position;
    state.at_ms = event.at_ms;
    match event.diagnostic.as_deref() {
        Some("conflict" | "late") => {
            state.incomplete = true;
            return Some(());
        }
        Some("gap") => state.incomplete = true,
        Some(_) => return None,
        None => (),
    }
    let id = event.attempt_id;
    let op = event.operation_id;
    let current = index.get(&id).copied();
    if let Payload::Start(start) = payload {
        if current.is_some() {
            state.incomplete = true;
        } else {
            index.insert(id.clone(), state.attempts.len());
            state.attempts.push(InstallAttempt {
                attempt_id: id,
                operation_id: op,
                label: start.label,
                parent_id: start.parent_id,
                ..Default::default()
            });
        }
        return Some(());
    }
    let Some(attempt) = current
        .map(|i| &mut state.attempts[i])
        .filter(|a| a.operation_id == op && a.outcome.is_none())
    else {
        state.incomplete = true;
        return Some(());
    };
    let inconsistent = matches!(payload, Payload::Inconsistent(_));
    match payload {
        Payload::Progress(p) | Payload::Inconsistent(p) => {
            attempt.progress = Some(p);
            attempt.inconsistent = inconsistent;
        }
        Payload::Finish(s) => attempt.outcome = Some(s),
        Payload::Dependency(to) => state.dependencies.push(InstallEdge { from: op, to }),
        Payload::Cache(s) => state.cache = Some(s),
        Payload::TransfersComplete(_) => attempt.transfers_complete = true,
        Payload::Summary(count) => attempt.resolved_packages = Some(count),
        Payload::PackageCoordinate(s) => state.packages.push(s),
        Payload::Activity(_) => (),
        Payload::Loss(_) | Payload::Disconnect(_) | Payload::Truncated(_) => {
            state.incomplete = true
        }
        Payload::Start(_) => unreachable!(),
    }
    Some(())
}

pub fn evaluate(input: &[u8]) -> Option<Vec<u8>> {
    if input.len() > crate::MAX_BYTES {
        return None;
    }
    let batch = InstallBatch::decode(input).ok()?;
    if batch.records.len() > 256 {
        return None;
    }
    let mut state = batch.base?;
    let mut index = restore(&state)?;
    for event in batch.records {
        apply(&mut state, &mut index, event)?;
    }
    (state.encoded_len() <= crate::MAX_BYTES).then(|| state.encode_to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_unknown_payload_cannot_be_silently_skipped() {
        let mut bytes = InstallEvent {
            session_id: "demo".into(),
            producer_id: "p".into(),
            sequence: 1,
            position: 1,
            attempt_id: "a".into(),
            operation_id: "op".into(),
            ..Default::default()
        }
        .encode_to_vec();
        bytes.extend([0xc2, 0x01, 0x00]); // Future empty message at field 24.
        let event = InstallEvent::decode(bytes.as_slice()).unwrap();
        let mut state = InstallCheckpoint {
            session_id: "demo".into(),
            version: 1,
            ..Default::default()
        };
        assert!(apply(&mut state, &mut Index::new(), event).is_none());
        assert_eq!(state.position, 0);
    }
}

// One admitted event can affect at most one attempt and append at most
// one edge or package. Reduce just that projection before committing.
#[cfg(all(target_arch = "wasm32", feature = "session"))]
pub(crate) mod session {
    use super::*;
    use crate::wire::InstallDelta;

    pub struct Session {
        state: InstallCheckpoint,
        index: Index,
    }

    impl Session {
        pub fn open(bytes: &[u8]) -> Option<Self> {
            let state = InstallCheckpoint::decode(bytes).ok()?;
            let index = restore(&state)?;
            (state.encoded_len() <= crate::MAX_BYTES).then_some(Self { state, index })
        }

        pub fn snapshot(&self) -> Vec<u8> {
            self.state.encode_to_vec()
        }

        pub fn push(&mut self, bytes: &[u8]) -> Option<Vec<u8>> {
            let event = InstallEvent::decode(bytes).ok()?;
            let s = &mut self.state;
            let current = self.index.get(&event.attempt_id).copied();
            let mut partial = InstallCheckpoint {
                session_id: s.session_id.clone(),
                position: s.position,
                at_ms: s.at_ms,
                cache: s.cache.clone(),
                incomplete: s.incomplete,
                ..Default::default()
            };
            let mut index = Index::new();
            if let Some(i) = current {
                partial.attempts.push(s.attempts[i].clone());
                index.insert(event.attempt_id.clone(), 0);
            }
            apply(&mut partial, &mut index, event)?;
            let delta = InstallDelta {
                position: partial.position,
                at_ms: partial.at_ms,
                incomplete: partial.incomplete,
                cache: partial.cache,
                attempt: partial.attempts.pop(),
                dependency: partial.dependencies.pop(),
                package_coordinate: partial.packages.pop(),
            };
            // All corresponding field tags fit in one byte. This conservative
            // bound keeps both the delta and the next snapshot exportable.
            if s.encoded_len() + delta.encoded_len() > crate::MAX_BYTES {
                return None;
            }
            let output = delta.encode_to_vec();
            s.position = delta.position;
            s.at_ms = delta.at_ms;
            s.incomplete = delta.incomplete;
            s.cache = delta.cache;
            if let Some(a) = delta.attempt {
                if let Some(i) = current {
                    s.attempts[i] = a;
                } else {
                    self.index.insert(a.attempt_id.clone(), s.attempts.len());
                    s.attempts.push(a);
                }
            }
            s.dependencies.extend(delta.dependency);
            s.packages.extend(delta.package_coordinate);
            Some(output)
        }
    }
}
