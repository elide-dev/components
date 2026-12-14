# Native desktop replay

Phase 6c of [#78](https://github.com/elide-dev/components/issues/78) exercises a native Rust window on Linux X11. After `bun install --frozen-lockfile`, use stable Rust and run from the repository root.

```sh
# Interactive, with DISPLAY set
cargo +stable run --locked --manifest-path experiments/desktop/Cargo.toml

# Isolated Xvfb display, including input and screen comparisons
bun run test:desktop
```

Use ↑ and ↓ or click a row. T switches theme, L switches between English and Arabic, M toggles the meter, and Escape closes the window. Resizing centers the 640 × 352 image at device resolution. A larger window adds margins.

## Boundaries

- At build time Bun compiles the same [plot](../meter/PLOT.md) and [meter](../meter/README.md) display lists as the browser tests. The plot hashes and row hit regions must match the checked-in manifest. The executable embeds commands and runs without Bun, fonts, a browser or a GPU.
- The fixture model handles selection and calls the existing Rust rasterizer. The winit adapter forwards input, translates window coordinates and presents through softbuffer. It waits between events and reuses the last pixels for exposure and resize.
- This checks native presentation and fixture navigation. The twelve pre-shaped plot states have fixed layout. Native accessibility, Wayland, high DPI, other operating systems and a Wasmtime host are outside this experiment.

## CI budget and evidence

The independent Desktop (Xvfb) job has a three-minute timeout including checkout, workspace setup, compilation and tests. It uses the Ubuntu runner's stable Rust, Xvfb, xauth and X11 libraries, with `libxkbcommon-x11-0` installed explicitly for keyboard input. The job skips browser installation, Wasm targets and release optimization. Only tiny-skia gets extra optimization in the development profile.

The test starts a private 24-bit Xvfb server without a window manager. XTEST sends real key and pointer events to the focused window. Screen readback polls for exact RGB matches, with a bounded deadline and first mismatch coordinates. Expectations come from all twelve committed plot PNGs and the light and dark r4-2x regions in the meter atlas. Additional checks cover resize, hit testing after resize, restore and clean exit.

The test logs development binary size, process launch and key-to-screen timings including polling and comparison, idle CPU ticks, peak and resident memory and redraw count. The idle check allows three process ticks in 400 ms to catch busy loops. These measurements describe the test machine and include instrumentation overhead.
