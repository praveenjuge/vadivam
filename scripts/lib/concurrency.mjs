export async function forEachConcurrently(items, concurrency, task) {
  const queue = [...items];
  const errors = [];
  const worker = async () => {
    while (!errors.length && queue.length) {
      try {
        await task(queue.shift());
      } catch (error) {
        errors.push(error);
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  if (errors.length) throw errors[0];
}
