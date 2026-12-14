use elide_coverage::{evaluate, MAX_BYTES};
use std::io::{self, Read, Write};

fn main() -> io::Result<()> {
    let mut input = Vec::new();
    io::stdin()
        .lock()
        .take(MAX_BYTES as u64 + 1)
        .read_to_end(&mut input)?;
    let Some(response) = evaluate(&input) else {
        std::process::exit(2)
    };
    io::stdout().lock().write_all(&response)
}
