const disposers = new Set<() => void>();

export function registerTestDisposal(dispose: () => void) {
  disposers.add(dispose);
}

export function disposeTestStores() {
  try {
    for (const dispose of disposers) {
      dispose();
    }
  } finally {
    disposers.clear();
  }
}
