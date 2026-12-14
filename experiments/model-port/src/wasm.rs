use std::cell::RefCell;

thread_local! {
    static BUFFER: RefCell<Vec<u8>> = const {RefCell::new(Vec::new())};
}

#[no_mangle]
pub extern "C" fn reserve(len: usize) -> *mut u8 {
    if len > super::MAX_BYTES {
        return std::ptr::null_mut();
    }
    BUFFER.with_borrow_mut(|buf| {
        buf.resize(len, 0);
        buf.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn run(install: bool) -> usize {
    BUFFER.with_borrow_mut(|buf| {
        *buf = super::evaluate(buf, install).unwrap_or_default();
        buf.len()
    })
}

#[no_mangle]
pub extern "C" fn output_ptr() -> *const u8 {
    BUFFER.with_borrow(|buf| buf.as_ptr())
}

#[no_mangle]
pub extern "C" fn release() {
    BUFFER.with_borrow_mut(|buf| *buf = Vec::new());
}

#[cfg(feature = "session")]
mod persistent {
    use super::*;
    use crate::install::session::Session;

    thread_local! {
        static SESSION: RefCell<Option<Session>> = const { RefCell::new(None) };
    }

    // One owner per instance. 0 opens/restores, 1 advances a single event,
    // 2 exports a checkpoint, 3 discards state. Zero bytes means rejection.
    #[no_mangle]
    pub extern "C" fn session(command: u32) -> usize {
        SESSION.with_borrow_mut(|slot| {
            BUFFER.with_borrow_mut(|buf| {
                let output = match command {
                    0 => Session::open(buf).map(|s| {
                        let checkpoint = s.snapshot();
                        *slot = Some(s);
                        checkpoint
                    }),
                    1 => slot.as_mut().and_then(|s| s.push(buf)),
                    2 => slot.as_ref().map(Session::snapshot),
                    3 => {
                        *slot = None;
                        Some(vec![1])
                    }
                    _ => None,
                };
                *buf = output.unwrap_or_default();
                buf.len()
            })
        })
    }
}
