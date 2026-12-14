// Use the same release library as the CLI, without repeated process startup.
use elide_models::evaluate;
use std::{
    hint::black_box,
    io::{self, Read},
    time::Instant,
};

fn main() {
    let install = std::env::args().nth(1).unwrap() == "install";
    let mut input = Vec::new();
    io::stdin().read_to_end(&mut input).unwrap();
    let run = || black_box(evaluate(black_box(&input), install).unwrap());
    for _ in 0..50 {
        run();
    }
    let start = Instant::now();
    for _ in 0..200 {
        run();
    }
    println!("{}", start.elapsed().as_secs_f64() * 1e6 / 200.);
}
