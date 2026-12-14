use tiny_skia::{FillRule, Paint, PathBuilder, Pixmap, Transform};

pub const LIMIT: usize = 256 * 1024;

fn take<const N: usize>(bytes: &mut &[u8]) -> Option<[u8; N]> {
    let (head, tail) = bytes.split_first_chunk::<N>()?;
    *bytes = tail;
    Some(*head)
}

fn point(bytes: &mut &[u8]) -> Option<(f32, f32)> {
    let x = i32::from_le_bytes(take(bytes)?);
    let y = i32::from_le_bytes(take(bytes)?);
    if x.unsigned_abs() > 2048 * 256 || y.unsigned_abs() > 2048 * 256 {
        return None;
    }
    Some((x as f32 / 256., y as f32 / 256.))
}

// PL01 contains resolved outlines. No text, SVG parsing or plot rules here.
pub fn render(mut bytes: &[u8]) -> Option<Vec<u8>> {
    if bytes.len() > LIMIT || take::<4>(&mut bytes)? != *b"PL01" {
        return None;
    }
    let w = u16::from_le_bytes(take(&mut bytes)?) as u32;
    let h = u16::from_le_bytes(take(&mut bytes)?) as u32;
    let fills = u16::from_le_bytes(take(&mut bytes)?);
    if w > 1024 || h > 1024 || !(1..=512).contains(&fills) {
        return None;
    }
    let mut image = Pixmap::new(w, h)?;
    for _ in 0..fills {
        let [r, g, b, a] = take(&mut bytes)?;
        let count = u16::from_le_bytes(take(&mut bytes)?);
        let mut path = PathBuilder::new();
        let mut open = false;
        for _ in 0..count {
            let [op] = take(&mut bytes)?;
            if op == b'Z' && open {
                path.close();
                open = false;
                continue;
            }
            let (x, y) = point(&mut bytes)?;
            match op {
                b'M' if !open => {
                    path.move_to(x, y);
                    open = true;
                }
                b'L' if open => path.line_to(x, y),
                b'Q' if open => {
                    let (a, b) = point(&mut bytes)?;
                    path.quad_to(x, y, a, b);
                }
                b'C' if open => {
                    let (a, b) = point(&mut bytes)?;
                    let (c, d) = point(&mut bytes)?;
                    path.cubic_to(x, y, a, b, c, d);
                }
                _ => return None,
            }
        }
        if open {
            return None;
        }
        let mut paint = Paint::default();
        paint.set_color_rgba8(r, g, b, a);
        paint.anti_alias = true;
        image.fill_path(
            &path.finish()?,
            &paint,
            FillRule::Winding,
            Transform::identity(),
            None,
        );
    }
    bytes.is_empty().then(|| image.take())
}
