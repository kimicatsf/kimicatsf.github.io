// Geometry is generated from the same road used by the solver. Yield
// between whole map sections. An interrupted load can neither reorder
// samples from the random streams nor change the resulting geometry.
export function finish(work) {
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}
export async function assemble(work, breathe) {
  if (!breathe) return finish(work);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
    await breathe();
  }
}

export function budget(max = 12, now = () => performance.now(), pause = tick) {
  let start = now();
  return async () => {
    if (now() - start < max) return;
    await pause();
    start = now();
  };
}
function tick() {
  return new Promise((resolve) => {
    if (!globalThis.MessageChannel) {
      setTimeout(resolve, 0);
      return;
    }
    const { port1, port2 } = new globalThis.MessageChannel();
    port1.onmessage = () => {
      port1.close();
      port2.close();
      resolve();
    };
    port2.postMessage(0);
  });
}
