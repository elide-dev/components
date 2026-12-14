use std::io::{self, Read, Write};
fn main() -> io::Result<()> {
    let mut bytes = Vec::new();
    io::stdin()
        .take((meter_raster::FRAME_SIZE + 1) as u64)
        .read_to_end(&mut bytes)?;
    let Some(pixels) = meter_raster::raster(&bytes) else {
        std::process::exit(2)
    };
    io::stdout().write_all(&pixels)
}
