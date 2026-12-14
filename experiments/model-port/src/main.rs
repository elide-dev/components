use elide_models::{evaluate, MAX_BYTES};
use std::io::{self, Read, Write};

fn main() -> io::Result<()> {
    let install = match std::env::args().nth(1).as_deref() {
        Some("install") => true,
        Some("coverage") => false,
        _ => std::process::exit(2),
    };
    let mut input = Vec::new();
    io::stdin()
        .lock()
        .take(MAX_BYTES as u64 + 1)
        .read_to_end(&mut input)?;
    let Some(response) = evaluate(&input, install) else {
        std::process::exit(2)
    };
    io::stdout().lock().write_all(&response)
}
