use anyhow::{ensure, Result};
use elide_models::{
    wire::{measurement::Kind, Activation, CoverageRequest, CoverageResponse, Measurement},
    MAX_BYTES,
};
use elide_standalone::Host;
use prost::Message;
use std::io::{self, BufRead, Read, Write};

fn frames(mut host: Host) -> Result<()> {
    let mut input = io::stdin().lock();
    let mut output = io::stdout().lock();
    let mut op = [0u8];
    while input.read(&mut op)? == 1 {
        let mut size = [0; 4];
        input.read_exact(&mut size)?;
        let len = u32::from_le_bytes(size) as usize;
        let result = if len > MAX_BYTES {
            let skipped = io::copy(&mut input.by_ref().take(len as u64), &mut io::sink())?;
            ensure!(skipped == len as u64);
            Vec::new()
        } else {
            let mut data = vec![0; len];
            input.read_exact(&mut data)?;
            host.call(op[0], &data)?
        };
        output.write_all(&(result.len() as u32).to_le_bytes())?;
        output.write_all(&result)?;
        output.flush()?;
    }
    Ok(())
}

fn display(m: Measurement) -> String {
    match m.kind() {
        Kind::Value => format!(
            "{} / {} lines  {:.0}%",
            m.covered.unwrap(),
            m.total.unwrap(),
            m.fraction.unwrap() * 100.
        ),
        Kind::Empty => "empty".into(),
        _ => "missing".into(),
    }
}

fn terminal(mut host: Host) -> Result<()> {
    let mut request = CoverageRequest::decode(&include_bytes!(env!("MODEL_DEMO"))[..])?;
    let mut lines = io::stdin().lock().lines();
    loop {
        let reply = host.call(0, &request.encode_to_vec())?;
        let mut response = CoverageResponse::decode(reply.as_slice())?;
        let view = response
            .views
            .pop()
            .ok_or_else(|| anyhow::anyhow!("coverage request rejected"))?;
        println!(
            "\nCOVERAGE   /{}   {}",
            view.prefix,
            display(view.summary.unwrap())
        );
        let mut choices = Vec::new();
        for row in view
            .groups
            .iter()
            .filter(|g| g.path.ends_with('/'))
            .chain(&view.rows)
        {
            choices.push(&row.path);
            let mark = if view.selected_path.as_ref() == Some(&row.path) {
                "*"
            } else {
                " "
            };
            println!(
                " {mark} {:>2}  {:<24} {}",
                choices.len(),
                row.path,
                display(row.measurement.unwrap())
            );
        }
        print!("Open number   / root   q quit  > ");
        io::stdout().flush()?;
        let Some(line) = lines.next() else { break };
        let line = line?;
        let path = match line.trim() {
            "q" => break,
            "/" => String::new(),
            n => {
                let Some(index) = n.parse::<usize>().ok().and_then(|i| i.checked_sub(1)) else {
                    continue;
                };
                let Some(path) = choices.get(index) else {
                    continue;
                };
                (*path).clone()
            }
        };
        request.directory = view.prefix;
        request.selected_path = view.selected_path;
        request.actions = vec![Activation {
            report_id: request.report_id.clone(),
            path: Some(path),
        }];
    }
    Ok(())
}

fn main() -> Result<()> {
    match std::env::args().nth(1).as_deref() {
        None => terminal(Host::load()?),
        Some("frames") => frames(Host::load()?),
        _ => anyhow::bail!("usage: elide-standalone [frames]"),
    }
}
