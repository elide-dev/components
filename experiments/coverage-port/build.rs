use std::{env, path::PathBuf, process::Command};

fn main() {
    let proto = "proto/elide/surfaces/v1/coverage.proto";
    println!("cargo:rerun-if-changed=../../{proto}");
    println!("cargo:rerun-if-changed=../../buf.yaml");
    let output = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("coverage.binpb");
    let status = Command::new("packages/ui/node_modules/.bin/buf")
        .current_dir("../..")
        .args(["build", "--as-file-descriptor-set", "--path", proto, "-o"])
        .arg(&output)
        .status()
        .expect("run bun install --frozen-lockfile at the workspace root");
    assert!(status.success(), "could not compile coverage contract");
    prost_build::Config::new()
        .file_descriptor_set_path(output)
        .skip_protoc_run()
        .compile_protos(&[proto], &["proto"])
        .unwrap();
}
