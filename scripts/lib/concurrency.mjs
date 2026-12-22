export async function forEachConcurrently(items, concurrency, task) {
  const queue = [...items];
  let failed = false;
  const worker = async () => {
    while (!failed && queue.length) {
      try {
        await task(queue.shift());
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  const results = await Promise.allSettled(
    Array.from({ length: concurrency }, worker),
  );
  const rejection = results.find(({ status }) => status === "rejected");
  if (rejection) throw rejection.reason;
}
