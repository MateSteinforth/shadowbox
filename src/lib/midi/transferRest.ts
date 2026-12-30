const REST_MS = 4_000;

let lastTransferAt = Number.NEGATIVE_INFINITY;

export function noteTransfer() {
  lastTransferAt = performance.now();
}

export async function waitForTransferRest() {
  while (true) {
    const remaining = lastTransferAt + REST_MS - performance.now();
    if (remaining <= 0) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}
