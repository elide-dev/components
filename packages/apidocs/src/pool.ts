/** Bound parallel work. A single worker preserves order for stateful renderers. */
export async function pool<T>(items: readonly T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  const pending = items.values();
  // On failure, let in-flight writes finish before returning the first error.
  let failure: { error: unknown } | undefined;
  async function next(): Promise<void> {
    if (failure) return;
    const item = pending.next();
    if (item.done) return;
    try {
      await work(item.value);
    } catch (error) {
      failure ??= { error };
      return;
    }
    return next();
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, next));
  if (failure) throw failure.error;
}
