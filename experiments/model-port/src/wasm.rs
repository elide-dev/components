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
