let queue: Promise<unknown> = Promise.resolve();

export function withDevice<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.catch(() => undefined);
  return result;
}
