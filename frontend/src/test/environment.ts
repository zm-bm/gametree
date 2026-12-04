import { builtinEnvironments, type Environment } from 'vitest/environments';

// Node supplies fetch/Request. Node 24 validates signal identity, so keep its
// abort primitives too rather than stripping cancellation from every request.
export default {
  ...builtinEnvironments.jsdom,
  name: 'gametree-jsdom',

  async setup(global, options) {
    const nativeController = global.AbortController;
    const nativeSignal = global.AbortSignal;
    const environment = await builtinEnvironments.jsdom.setup(global, options);

    global.AbortController = nativeController;
    global.AbortSignal = nativeSignal;

    return environment;
  },
} satisfies Environment;
