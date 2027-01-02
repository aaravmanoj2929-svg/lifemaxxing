/** Run asynchronous operations in order, even when an earlier operation fails. */
export function createSerialQueue() {
  let tail: Promise<void> = Promise.resolve();
  return (operation: () => Promise<void>): Promise<void> => {
    const next = tail.then(operation, operation);
    tail = next.catch(() => {});
    return next;
  };
}
