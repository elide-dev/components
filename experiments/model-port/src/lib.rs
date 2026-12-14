mod coverage;
mod install;
#[cfg(target_arch = "wasm32")]
mod wasm;

pub mod wire {
    include!(concat!(env!("OUT_DIR"), "/elide.surfaces.v1.rs"));
}

pub const MAX_BYTES: usize = 1 << 20;

pub fn evaluate(input: &[u8], install: bool) -> Option<Vec<u8>> {
    if install {
        install::evaluate(input)
    } else {
        coverage::evaluate(input)
    }
}
