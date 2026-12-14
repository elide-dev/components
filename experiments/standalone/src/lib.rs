// The only guest is our build-time artifact. No WASI, JS or host imports.
use anyhow::{ensure, Result};
use elide_models::MAX_BYTES;
use wasmtime::{Engine, Instance, Memory, Module, Store, TypedFunc};

pub struct Host {
    store: Store<()>,
    memory: Memory,
    reserve: TypedFunc<u32, u32>,
    output: TypedFunc<(), u32>,
    release: TypedFunc<(), ()>,
    run: TypedFunc<u32, u32>,
    session: TypedFunc<u32, u32>,
}

impl Host {
    pub fn load() -> Result<Self> {
        let engine = Engine::default();
        let module = Module::new(&engine, include_bytes!(env!("MODEL_WASM")))?;
        let mut store = Store::new(&engine, ());
        let guest = Instance::new(&mut store, &module, &[])?;
        Ok(Self {
            memory: guest.get_memory(&mut store, "memory").unwrap(),
            reserve: guest.get_typed_func(&mut store, "reserve")?,
            output: guest.get_typed_func(&mut store, "output_ptr")?,
            release: guest.get_typed_func(&mut store, "release")?,
            run: guest.get_typed_func(&mut store, "run")?,
            session: guest.get_typed_func(&mut store, "session")?,
            store,
        })
    }

    // Commands 0 and 1 are the v1 batch APIs. 2..=5 are session operations.
    // A rejection returns no bytes. On a runtime error discard the instance.
    pub fn call(&mut self, command: u8, input: &[u8]) -> Result<Vec<u8>> {
        ensure!(command <= 5, "unknown command");
        if input.len() > MAX_BYTES {
            return Ok(Vec::new());
        }
        let store = &mut self.store;
        let ptr = self.reserve.call(&mut *store, input.len() as u32)?;
        ensure!(ptr != 0);
        self.memory.write(&mut *store, ptr as usize, input)?;
        let len = if command < 2 {
            self.run.call(&mut *store, command.into())?
        } else {
            self.session.call(&mut *store, (command - 2).into())?
        } as usize;
        let offset = self.output.call(&mut *store, ())? as usize;
        let result = self
            .memory
            .data(&*store)
            .get(offset..offset + len)
            .ok_or_else(|| anyhow::anyhow!("invalid output range"))?
            .to_vec();
        self.release.call(store, ())?;
        Ok(result)
    }

    pub fn capacity(&self) -> usize {
        self.memory.data_size(&self.store)
    }
}
