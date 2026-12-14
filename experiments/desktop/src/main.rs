mod model;

use model::{Event, Model, SIZE};
use softbuffer::{Context, Surface};
use std::{num::NonZeroU32, rc::Rc, time::Instant};
use winit::{
    application::ApplicationHandler,
    dpi::PhysicalSize,
    event::{MouseButton, WindowEvent},
    event_loop::{ActiveEventLoop, ControlFlow, EventLoop},
    keyboard::{KeyCode, PhysicalKey},
    window::{Window, WindowId},
};

#[derive(Default)]
struct App {
    model: Model,
    view: Option<View>,
    cursor: Option<(u32, u32)>,
    frames: usize,
}

struct View {
    window: Rc<Window>,
    surface: Surface<Rc<Window>, Rc<Window>>,
    pixels: Vec<u32>,
}

fn origin(size: PhysicalSize<u32>) -> (u32, u32) {
    (
        size.width.saturating_sub(SIZE.0) / 2,
        size.height.saturating_sub(SIZE.1) / 2,
    )
}

impl View {
    fn present(&mut self) {
        let size = self.window.inner_size();
        let (Some(w), Some(h)) = (NonZeroU32::new(size.width), NonZeroU32::new(size.height)) else {
            return;
        };
        self.surface.resize(w, h).unwrap();
        let mut buffer = self.surface.buffer_mut().unwrap();
        let (x, y) = origin(size);
        let width = SIZE.0.min(size.width) as usize;
        buffer.fill(self.pixels[0]);
        for (row, src) in buffer
            .chunks_exact_mut(size.width as usize)
            .skip(y as usize)
            .zip(self.pixels.as_chunks::<{ SIZE.0 as usize }>().0)
        {
            row[x as usize..][..width].copy_from_slice(&src[..width]);
        }
        self.window.pre_present_notify();
        buffer.present().unwrap();
    }
}

impl ApplicationHandler for App {
    fn resumed(&mut self, event_loop: &ActiveEventLoop) {
        if self.view.is_some() {
            return;
        }
        let size = PhysicalSize::new(SIZE.0, SIZE.1);
        let attrs = Window::default_attributes()
            .with_title("Elide  ·  ↑↓ Select    T Theme    L Language    M Meter    Esc Quit")
            .with_inner_size(size)
            .with_min_inner_size(size);
        let window = Rc::new(event_loop.create_window(attrs).unwrap());
        let context = Context::new(window.clone()).unwrap();
        let surface = Surface::new(&context, window.clone()).unwrap();
        window.request_redraw();
        self.view = Some(View {
            window,
            surface,
            pixels: self.model.render(),
        });
    }

    fn window_event(&mut self, event_loop: &ActiveEventLoop, _: WindowId, event: WindowEvent) {
        let Some(view) = self.view.as_mut() else {
            return;
        };
        let action = match event {
            WindowEvent::CloseRequested => return event_loop.exit(),
            WindowEvent::RedrawRequested => {
                let start = Instant::now();
                view.present();
                self.frames += 1;
                if self.frames == 1 {
                    println!("first present call: {:?}", start.elapsed());
                }
                return;
            }
            WindowEvent::Resized(_) => return view.window.request_redraw(),
            WindowEvent::CursorMoved { position, .. } => {
                self.cursor = Some((position.x as u32, position.y as u32));
                return;
            }
            WindowEvent::CursorLeft { .. } => {
                self.cursor = None;
                return;
            }
            WindowEvent::MouseInput {
                state,
                button: MouseButton::Left,
                ..
            } if state.is_pressed() => {
                let Some((x, y)) = self.cursor else { return };
                let (l, t) = origin(view.window.inner_size());
                Event::Click(x.saturating_sub(l), y.saturating_sub(t))
            }
            WindowEvent::KeyboardInput {
                event,
                is_synthetic: false,
                ..
            } if event.state.is_pressed() && !event.repeat => {
                let PhysicalKey::Code(code) = event.physical_key else {
                    return;
                };
                match code {
                    KeyCode::Escape => return event_loop.exit(),
                    KeyCode::KeyT => Event::Theme,
                    KeyCode::KeyL => Event::Language,
                    KeyCode::KeyM => Event::Meter,
                    KeyCode::ArrowDown => Event::Next,
                    KeyCode::ArrowUp => Event::Previous,
                    _ => return,
                }
            }
            _ => return,
        };
        if self.model.dispatch(action) {
            view.pixels = self.model.render();
            view.window.request_redraw();
        }
    }
}

fn main() {
    let events = EventLoop::new().unwrap();
    events.set_control_flow(ControlFlow::Wait);
    let mut app = App::default();
    events.run_app(&mut app).unwrap();
    println!("{} redraws", app.frames);
}
