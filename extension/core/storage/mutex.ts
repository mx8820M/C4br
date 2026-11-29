/**
 * A promise-chained mutex: one writer at a time.
 *
 * Two tabs trigger an action at the same instant; both read `count = 5`, both write 6, and
 * one action is never counted. Every read-modify-write of counters goes through `run`.
 * A failing task never blocks the queue: the chain continues with the next task.
 */
export class Mutex {
  private tail: Promise<unknown> = Promise.resolve();

  run<T>(task: () => Promise<T> | T): Promise<T> {
    const result = this.tail.then(task, task);
    this.tail = result.catch(() => undefined);
    return result;
  }
}
