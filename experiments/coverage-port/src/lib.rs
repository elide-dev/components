pub mod wire {
    include!(concat!(env!("OUT_DIR"), "/elide.surfaces.v1.rs"));
}

#[cfg(target_arch = "wasm32")]
mod wasm;

use prost::Message;
use std::{cmp::Reverse, collections::HashSet};
use wire::{
    measurement::Kind, view::Effect, CoverageRequest, CoverageResponse, File, Measurement, Row,
    View,
};

pub const MAX_BYTES: usize = 65536;
const MAX_COUNT: u64 = (1 << 53) - 1;

fn missing() -> Measurement {
    Measurement {
        kind: Kind::Missing as i32,
        ..Default::default()
    }
}

fn measure(covered: u64, total: u64) -> Measurement {
    if total == 0 {
        return Measurement {
            kind: Kind::Empty as i32,
            ..Default::default()
        };
    }
    Measurement {
        kind: Kind::Value as i32,
        covered: Some(covered),
        total: Some(total),
        missed: Some(total - covered),
        fraction: Some(covered as f64 / total as f64),
    }
}

fn file_measurement(file: &File) -> Measurement {
    match (file.covered, file.total) {
        (Some(c), Some(t))
            if c >= 0. && c <= t && t <= MAX_COUNT as f64 && c.fract() == 0. && t.fract() == 0. =>
        {
            measure(c as u64, t as u64)
        }
        _ => missing(),
    }
}

fn report(files: &[File], directory: &str) -> Option<View> {
    let prefix = if files.iter().any(|f| f.path.starts_with(directory)) {
        directory
    } else {
        ""
    };
    let mut view = View {
        prefix: prefix.into(),
        ..Default::default()
    };
    let (mut covered, mut total) = (0, 0);
    // Preserve first occurrence for stable ties. At most 256 groups.
    let mut groups: Vec<(&str, u64, u64)> = Vec::new();
    for file in files {
        let Some(relative) = file.path.strip_prefix(prefix) else {
            continue;
        };
        let m = file_measurement(file);
        view.rows.push(Row {
            path: file.path.clone(),
            measurement: Some(m),
        });
        if m.kind() == Kind::Missing {
            view.missing += 1;
        }
        let (Some(c), Some(t)) = (m.covered, m.total) else {
            continue;
        };
        covered += c;
        total += t;
        if total > MAX_COUNT {
            return None;
        }
        let key = match relative.find('/') {
            Some(index) => &file.path[..prefix.len() + index + 1],
            None => &file.path[..],
        };
        if let Some(group) = groups.iter_mut().find(|group| group.0 == key) {
            group.1 += c;
            group.2 += t;
        } else {
            groups.push((key, c, t));
        }
    }
    view.rows
        .sort_by_key(|r| Reverse(r.measurement.and_then(|m| m.missed)));
    groups.sort_by_key(|g| Reverse(g.2));
    view.groups = groups
        .into_iter()
        .map(|(path, c, t)| Row {
            path: path.into(),
            measurement: Some(measure(c, t)),
        })
        .collect();
    view.partial = view.missing > 0 && total > 0;
    view.summary = Some(
        if total == 0 && (view.missing > 0 || view.rows.is_empty()) {
            missing()
        } else {
            measure(covered, total)
        },
    );
    Some(view)
}

/// Evaluate one complete trace. Reject invalid batches without partial output.
pub fn evaluate(bytes: &[u8]) -> Option<Vec<u8>> {
    if bytes.len() > MAX_BYTES {
        return None;
    }
    let request = CoverageRequest::decode(bytes).ok()?;
    let mut paths = HashSet::new();
    if request.version != 1
        || request.report_id.is_empty()
        || request.files.len() > 256
        || request.actions.len() > 32
        || (!request.directory.is_empty() && !request.directory.ends_with('/'))
        || request
            .files
            .iter()
            .any(|f| f.path.is_empty() || f.path.ends_with('/') || !paths.insert(&f.path))
    {
        return None;
    }
    let mut view = report(&request.files, &request.directory)?;
    view.selected_path = request.selected_path;
    let mut views = vec![view.clone()];
    for action in request.actions {
        let path = action.path?;
        if action.report_id.is_empty() {
            return None;
        }
        view.effect = None;
        if action.report_id == request.report_id {
            if path.is_empty() || path.ends_with('/') {
                if view.prefix.starts_with(&path) || view.groups.iter().any(|g| g.path == path) {
                    let selection = view.selected_path;
                    view = report(&request.files, &path)?;
                    view.selected_path = selection;
                    view.effect = Some(Effect::FocusTrail(true));
                }
            } else if view.rows.iter().any(|r| r.path == path) {
                if !request.controlled {
                    view.selected_path = Some(path.clone());
                }
                view.effect = Some(Effect::SelectPath(path));
            }
        }
        views.push(view.clone());
    }
    Some(CoverageResponse { views }.encode_to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn invalid_counts_are_missing() {
        for covered in [f64::NAN, f64::INFINITY, -1., 0.5, 2.] {
            let file = File {
                covered: Some(covered),
                total: Some(1.),
                ..Default::default()
            };
            assert_eq!(file_measurement(&file), missing());
        }
    }
}
