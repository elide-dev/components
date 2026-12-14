// Fixture navigation is independent of the window system.
include!(concat!(env!("OUT_DIR"), "/fixtures.rs"));

#[derive(Default, Clone, Copy, PartialEq, Debug)]
pub struct Model {
    row: usize,
    arabic: bool,
    dark: bool,
    meter: bool,
}

pub enum Event {
    Next,
    Previous,
    Language,
    Theme,
    Meter,
    Click(u32, u32),
}

impl Model {
    pub fn dispatch(&mut self, event: Event) -> bool {
        let before = *self;
        let n = REGIONS.len();
        match event {
            Event::Meter => self.meter = !self.meter,
            Event::Theme => self.dark = !self.dark,
            _ if self.meter => (),
            Event::Next => self.row = (self.row + 1) % n,
            Event::Previous => self.row = (self.row + n - 1) % n,
            Event::Language => self.arabic = !self.arabic,
            Event::Click(x, y) => {
                if let Some(row) = REGIONS
                    .iter()
                    .position(|&[l, t, w, h]| (l..l + w).contains(&x) && (t..t + h).contains(&y))
                {
                    self.row = row;
                }
            }
        }
        before != *self
    }

    pub fn render(&self) -> Vec<u32> {
        let list = if self.meter {
            METER
        } else {
            PLOTS[(2 * self.arabic as usize + self.dark as usize) * REGIONS.len() + self.row]
        };
        let w = u16::from_le_bytes([list[4], list[5]]) as usize;
        let h = u16::from_le_bytes([list[6], list[7]]) as usize;
        let bg = if self.dark { 0x18181b } else { 0xf8f8f8 };
        let mut frame = vec![bg; (SIZE.0 * SIZE.1) as usize];
        let stride = SIZE.0 as usize;
        let offset = (SIZE.1 as usize - h) / 2 * stride + (stride - w) / 2;
        // tiny-skia emits premultiplied RGBA. Match the meter atlas rounding.
        let pixels = meter_raster::raster(list).expect("valid recorded commands");
        for (i, p) in pixels.as_chunks::<4>().0.iter().enumerate() {
            let channel = |c: u8, shift: u32| {
                c as u32 + (((bg >> shift) & 255u32) * (255 - p[3] as u32) + 127) / 255
            };
            frame[offset + i / w * stride + i % w] =
                channel(p[0], 16) << 16 | channel(p[1], 8) << 8 | channel(p[2], 0);
        }
        frame
    }
}

#[test]
fn selection() {
    use Event::*;
    let mut model = Model::default();
    assert!(!model.dispatch(Click(18, 152)));
    assert!(model.dispatch(Previous));
    assert_eq!(model.row, 2);
    assert!(!model.dispatch(Click(18, 252)));
    assert!(model.dispatch(Next));
    assert_eq!(model, Model::default());
}
