/** Bound parallel work. A single worker preserves order for stateful renderers. */
export async function pool<T>(items: readonly T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  const pending = items.values();
  async function next(): Promise<void> {
    const item = pending.next();
    if (item.done) return;
    await work(item.value);
    return next();
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, next));
}
