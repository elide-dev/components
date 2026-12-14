#![cfg(target_os = "linux")]

use std::{
    fs,
    io::BufReader,
    process::{Child, Command},
    thread::sleep,
    time::{Duration, Instant},
};
use x11rb::{
    connection::Connection,
    protocol::{xproto::*, xtest::ConnectionExt as _},
    rust_connection::RustConnection,
    CURRENT_TIME,
};

struct Process(Child);
impl Drop for Process {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn until<T>(mut check: impl FnMut() -> Option<T>) -> T {
    let start = Instant::now();
    loop {
        if let Some(result) = check() {
            return result;
        }
        assert!(
            start.elapsed() < Duration::from_secs(5),
            "X11 condition timed out"
        );
        sleep(Duration::from_millis(5));
    }
}

fn reference(name: &str) -> Vec<u32> {
    let file = fs::File::open(format!("../../apps/storybook/public/{name}.png")).unwrap();
    let mut reader = png::Decoder::new(BufReader::new(file)).read_info().unwrap();
    let mut data = vec![0; reader.output_buffer_size().unwrap()];
    let info = reader.next_frame(&mut data).unwrap();
    assert_eq!(info.color_type, png::ColorType::Rgba);
    data.as_chunks::<4>()
        .0
        .iter()
        .map(|p| u32::from_be_bytes([0, p[0], p[1], p[2]]))
        .collect()
}

struct Display {
    conn: RustConnection,
    root: Window,
    window: Window,
}
impl Display {
    fn send(&self, kind: u8, detail: u8, x: i16, y: i16) {
        self.conn
            .xtest_fake_input(kind, detail, CURRENT_TIME, self.root, x, y, 0)
            .unwrap()
            .check()
            .unwrap();
    }

    fn key(&self, keysym: u32) {
        let first = self.conn.setup().min_keycode;
        let keys = self
            .conn
            .get_keyboard_mapping(first, self.conn.setup().max_keycode - first + 1)
            .unwrap()
            .reply()
            .unwrap();
        let code = first
            + keys
                .keysyms
                .chunks_exact(keys.keysyms_per_keycode as usize)
                .position(|row| row[0] == keysym)
                .unwrap() as u8;
        self.send(KEY_PRESS_EVENT, code, 0, 0);
        self.send(KEY_RELEASE_EVENT, code, 0, 0);
    }

    fn click(&self, x: i16, y: i16) {
        self.send(MOTION_NOTIFY_EVENT, 0, x, y);
        self.send(BUTTON_PRESS_EVENT, 1, 0, 0);
        self.send(BUTTON_RELEASE_EVENT, 1, 0, 0);
    }

    // Read Xvfb's 24-bit screen, including the complete window at (0,0).
    fn expect(&self, name: &str, width: u16, height: u16, expected: &[u32]) {
        assert_eq!(expected.len(), width as usize * height as usize);
        let start = Instant::now();
        loop {
            let image = self
                .conn
                .get_image(
                    ImageFormat::Z_PIXMAP,
                    self.root,
                    0,
                    0,
                    width,
                    height,
                    u32::MAX,
                )
                .unwrap()
                .reply()
                .unwrap();
            assert_eq!(image.depth, 24);
            assert_eq!(image.data.len(), expected.len() * 4);
            let diff = image
                .data
                .as_chunks::<4>()
                .0
                .iter()
                .zip(expected)
                .position(|(p, &v)| u32::from_le_bytes([p[0], p[1], p[2], 0]) != v);
            let Some(i) = diff else { break };
            assert!(
                start.elapsed() < Duration::from_secs(4),
                "{name}: mismatch at ({},{}), BGRX {:?}, expected #{:06x}",
                i % width as usize,
                i / width as usize,
                &image.data[i * 4..][..4],
                expected[i]
            );
            sleep(Duration::from_millis(5));
        }
        println!("{name}: exact");
    }

    fn resize(&self, w: u32, h: u32) {
        self.conn
            .configure_window(self.window, &ConfigureWindowAux::new().width(w).height(h))
            .unwrap()
            .check()
            .unwrap();
    }
}

fn ticks(pid: u32) -> u64 {
    let stat = fs::read_to_string(format!("/proc/{pid}/stat")).unwrap();
    stat.split_whitespace()
        .skip(13)
        .take(2)
        .map(|v| v.parse::<u64>().unwrap())
        .sum()
}

#[test]
#[ignore = "requires an isolated Xvfb screen, use scripts/test-desktop.sh"]
fn window() {
    let (conn, screen) = x11rb::connect(None).unwrap();
    let root = conn.setup().roots[screen].root;
    let path = env!("CARGO_BIN_EXE_desktop-replay");
    println!("binary: {} bytes", fs::metadata(path).unwrap().len());
    let initial = reference("plot/en-light-parse");
    let start = Instant::now();
    let mut app = Process(Command::new(path).spawn().unwrap());
    let window = until(|| {
        assert!(app.0.try_wait().unwrap().is_none());
        conn.query_tree(root)
            .unwrap()
            .reply()
            .unwrap()
            .children
            .into_iter()
            .find(|&id| {
                conn.get_window_attributes(id)
                    .unwrap()
                    .reply()
                    .is_ok_and(|a| a.map_state == MapState::VIEWABLE)
                    && conn
                        .get_geometry(id)
                        .unwrap()
                        .reply()
                        .is_ok_and(|g| g.width == 640 && g.height == 352)
            })
    });
    let d = Display { conn, root, window };
    d.expect("startup", 640, 352, &initial);
    println!("launch to verified screen: {:?}", start.elapsed());
    d.conn
        .set_input_focus(InputFocus::PARENT, window, CURRENT_TIME)
        .unwrap()
        .check()
        .unwrap();
    assert_eq!(
        d.conn.get_input_focus().unwrap().reply().unwrap().focus,
        window
    );
    let pid = app.0.id();
    let before = ticks(pid);
    sleep(Duration::from_millis(400));
    let idle = ticks(pid) - before;
    println!("idle CPU ticks over 400 ms: {idle}");
    assert!(idle <= 3, "possible busy loop");

    for (lang, theme, key) in [
        ("en", "light", None),
        ("en", "dark", Some(b't')),
        ("ar", "dark", Some(b'l')),
        ("ar", "light", Some(b't')),
    ] {
        if let Some(k) = key {
            d.key(k.into());
        }
        for row in ["parse", "resolve", "emit"] {
            let name = format!("plot/{lang}-{theme}-{row}");
            let expected = reference(&name);
            let now = Instant::now();
            match row {
                "resolve" => d.key(0xff54), // Down
                "emit" => d.click(120, 280),
                _ => (),
            }
            d.expect(&name, 640, 352, &expected);
            if row == "resolve" {
                println!("key to verified screen: {:?}", now.elapsed());
            }
        }
        d.key(0xff54); // wrap
    }
    d.resize(720, 432);
    let centered = |name| {
        let plot = reference(name);
        let mut padded = vec![plot[0]; 720 * 432];
        for (i, row) in plot.as_chunks::<640>().0.iter().enumerate() {
            let pos = (i + 40) * 720 + 40;
            padded[pos..pos + 640].copy_from_slice(row);
        }
        padded
    };
    d.expect("resized", 720, 432, &centered("plot/ar-light-parse"));
    d.click(60, 265); // resolve only with the new origin
    d.expect(
        "resized click",
        720,
        432,
        &centered("plot/ar-light-resolve"),
    );
    d.resize(640, 352);
    d.expect("restored", 640, 352, &reference("plot/ar-light-resolve"));

    let atlas = reference("meter/meters");
    d.key(b'm'.into());
    for (theme, top) in [("light", 112), ("dark", 304)] {
        if theme == "dark" {
            d.key(b't'.into())
        }
        let mut meter = vec![atlas[top * 352]; 640 * 352];
        for y in 0..16 {
            let from = (top + y) * 352 + 192;
            let to = (168 + y) * 640 + 250;
            meter[to..to + 140].copy_from_slice(&atlas[from..from + 140]);
        }
        d.expect(theme, 640, 352, &meter);
    }
    let status = fs::read_to_string(format!("/proc/{pid}/status")).unwrap();
    for line in status
        .lines()
        .filter(|s| s.starts_with("VmRSS") || s.starts_with("VmHWM"))
    {
        println!("{line}");
    }
    d.key(0xff1b); // Escape
    assert!(until(|| app.0.try_wait().unwrap()).success());
}
