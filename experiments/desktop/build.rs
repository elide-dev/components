use std::{env, process::Command};

fn main() {
    // Reuse the browser's fixture compiler. Only display lists ship in the executable.
    for path in [
        "build.rs",
        "fixtures.mjs",
        "../meter/plot.json",
        "../meter/reference",
        "../../apps/storybook/scripts",
        "../../apps/storybook/stories/plot-data.ts",
        "../../apps/storybook/public/plot",
        "../../packages/code-core/src",
        "../../packages/brand/src",
        "../../packages/ui/src/lib/comparison-scale.ts",
        "../../bun.lock",
    ] {
        println!("cargo:rerun-if-changed={path}");
    }
    let status = Command::new("bun")
        .current_dir("../..")
        .args([
            "experiments/desktop/fixtures.mjs",
            &env::var("OUT_DIR").unwrap(),
        ])
        .status()
        .expect("Install Bun and run bun install --frozen-lockfile");
    assert!(status.success());
}
