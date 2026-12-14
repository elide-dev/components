use tiny_skia::{FillRule, Paint, PathBuilder, Pixmap, Transform};

// Experimental DisplayList v1. Eight-byte header and two ordered fills.
// Coordinates are unsigned device pixels in 1/256 units, little endian.
pub const FRAME_SIZE: usize = 8 + 2 * 16;

#[cfg(feature = "paths")]
mod paths;

#[cfg(feature = "paths")]
pub const LIMIT: usize = paths::LIMIT;
#[cfg(not(feature = "paths"))]
pub const LIMIT: usize = FRAME_SIZE;

pub fn raster(bytes: &[u8]) -> Option<Vec<u8>> {
    #[cfg(feature = "paths")]
    if bytes.starts_with(b"PL01") {
        return paths::render(bytes);
    }
    if bytes.len() != FRAME_SIZE || &bytes[..4] != b"MT01" {
        return None;
    }
    let word = |p: &[u8], i| u16::from_le_bytes([p[i], p[i + 1]]);
    let width = word(bytes, 4) as u32;
    let height = word(bytes, 6) as u32;
    if width > 256 || height > 64 {
        return None;
    }
    let mut pixmap = Pixmap::new(width, height)?;
    for op in bytes[8..].as_chunks::<16>().0 {
        if op[0] != 1 || op[1] != 0 {
            return None;
        }
        let coord = |i| word(op, i) as f32 / 256.;
        let (x, y, w, h, r) = (coord(2), coord(4), coord(6), coord(8), coord(10));
        if w == 0. || h == 0. || r * 2. > w.min(h) || x + w > width as f32 || y + h > height as f32
        {
            return None;
        }
        let mut path = PathBuilder::new();
        let (right, bottom) = (x + w, y + h);
        // Standard quarter-circle cubic control point offset from the corner.
        let k = r * (1. - 0.552_284_8);
        path.move_to(x + r, y);
        path.line_to(right - r, y);
        path.cubic_to(right - k, y, right, y + k, right, y + r);
        path.line_to(right, bottom - r);
        path.cubic_to(right, bottom - k, right - k, bottom, right - r, bottom);
        path.line_to(x + r, bottom);
        path.cubic_to(x + k, bottom, x, bottom - k, x, bottom - r);
        path.line_to(x, y + r);
        path.cubic_to(x, y + k, x + k, y, x + r, y);
        path.close();
        let mut paint = Paint::default();
        paint.set_color_rgba8(op[12], op[13], op[14], op[15]);
        paint.anti_alias = true;
        pixmap.fill_path(
            &path.finish()?,
            &paint,
            FillRule::Winding,
            Transform::identity(),
            None,
        );
    }
    Some(pixmap.take())
}

#[cfg(target_arch = "wasm32")]
mod wasm {
    use std::cell::RefCell;
    thread_local! {
        static FRAME: RefCell<[u8; super::LIMIT]> = const { RefCell::new([0; super::LIMIT]) };
        static IMAGE: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    }

    #[no_mangle]
    pub extern "C" fn input() -> *mut u8 {
        FRAME.with_borrow_mut(|v| v.as_mut_ptr())
    }

    #[no_mangle]
    pub extern "C" fn draw() -> usize {
        replay(super::FRAME_SIZE)
    }

    #[no_mangle]
    pub extern "C" fn replay(len: usize) -> usize {
        IMAGE.with_borrow_mut(|pixels| {
            *pixels = FRAME
                .with_borrow(|v| v.get(..len).and_then(super::raster))
                .unwrap_or_default();
            pixels.len()
        })
    }

    #[no_mangle]
    pub extern "C" fn output() -> *const u8 {
        IMAGE.with_borrow(|v| v.as_ptr())
    }
}

#[test]
fn rejects_bad_frames() {
    let mut bytes = [0; FRAME_SIZE];
    bytes[..8].copy_from_slice(b"MT01\x46\0\x08\0");
    for op in bytes[8..].as_chunks_mut::<16>().0 {
        op[0] = 1;
        op[7] = 70;
        op[9] = 8;
        op[11] = 4;
        op[15] = 255;
    }
    assert!(raster(&bytes).is_some());
    assert!(raster(&bytes[..12]).is_none());
    bytes[8] = 9;
    assert!(raster(&bytes).is_none());
    bytes[8] = 1;
    bytes[19] = 9;
    assert!(raster(&bytes).is_none());
}
