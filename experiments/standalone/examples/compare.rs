use anyhow::{ensure, Result};
use elide_models::{
    evaluate,
    wire::{InstallBatch, InstallCheckpoint},
};
use elide_standalone::Host;
use prost::Message;
use std::{
    hint::black_box,
    io::{self, Read},
    time::Instant,
};

fn time<T>(n: usize, mut run: impl FnMut() -> T) -> f64 {
    let start = Instant::now();
    for _ in 0..n {
        black_box(run());
    }
    start.elapsed().as_secs_f64() * 1e6 / n as f64
}

fn stream(host: &mut Host, input: &[u8], expected: &[u8], reverse: bool) -> Result<()> {
    let batch = InstallBatch::decode(input)?;
    let base = batch.base.unwrap();
    let mut state = base.clone();
    let mut full = Vec::new();
    let mut events = Vec::new();
    let mut full_bytes = 0;
    for event in batch.records {
        events.push(event.encode_to_vec());
        let bytes = InstallBatch {
            base: Some(state),
            records: vec![event],
        }
        .encode_to_vec();
        let reply = host.call(1, &bytes)?;
        full_bytes += bytes.len() + reply.len();
        state = InstallCheckpoint::decode(reply.as_slice())?;
        full.push(bytes);
    }
    ensure!(state.encode_to_vec() == expected);
    let base = base.encode_to_vec();
    let mut measure = |incremental: bool| -> Result<(f64, usize)> {
        if incremental {
            ensure!(host.call(2, &base)? == base);
        }
        let mut transferred = 0;
        let messages = if incremental { &events } else { &full };
        let start = Instant::now();
        for bytes in messages {
            let reply = host.call(if incremental { 3 } else { 1 }, bytes)?;
            ensure!(!reply.is_empty());
            transferred += bytes.len() + reply.len();
            black_box(reply);
        }
        let us = start.elapsed().as_secs_f64() * 1e6 / messages.len() as f64;
        if incremental {
            ensure!(host.call(4, &[])? == expected);
            host.call(5, &[])?;
        } else {
            ensure!(transferred == full_bytes);
        }
        Ok((us, transferred))
    };
    measure(true)?;
    measure(false)?;
    let a = measure(reverse)?;
    let b = measure(!reverse)?;
    let (delta, checkpoint) = if reverse { (a, b) } else { (b, a) };
    println!("{} {} {} {}", checkpoint.0, delta.0, checkpoint.1, delta.1);
    Ok(())
}

fn main() -> Result<()> {
    let name = std::env::args().nth(1).unwrap();
    let reverse = std::env::args().nth(2).unwrap() == "1";
    let install = name != "directory";
    let mut input = Vec::new();
    io::stdin().read_to_end(&mut input)?;
    let start = Instant::now();
    let mut host = Host::load()?;
    let init_ms = start.elapsed().as_secs_f64() * 1e3;
    let expected = evaluate(&input, install).unwrap();
    ensure!(host.call(install as u8, &input)? == expected);
    let native = || evaluate(black_box(&input), install).unwrap();
    let mut guest = || host.call(install as u8, black_box(&input)).unwrap();
    time(50, native);
    time(50, &mut guest);
    let (n, w) = if reverse {
        let w = time(200, guest);
        (time(200, native), w)
    } else {
        (time(200, native), time(200, guest))
    };
    println!("{init_ms} {n} {w} {}", host.capacity());
    if name == "burst" {
        stream(&mut host, &input, &expected, reverse)?;
    }
    Ok(())
}
