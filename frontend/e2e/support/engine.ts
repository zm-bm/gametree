import type { Page } from '@playwright/test';

declare global {
  interface Window {
    engineCommands: string[];
    emitEngineLine: (line: string) => void;
  }
}

// Exercise the real client/store/UI while replacing only the Worker boundary.
// The separate smoke scenario continues to load bundled Stockfish.
export async function mockEngine(
  page: Page,
  {
    failFirst = false,
    line = 'info depth 21 score cp 40 pv e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6',
  }: { failFirst?: boolean; line?: string | null } = {},
) {
  await page.addInitScript(
    ({ failFirst, line }) => {
      let workers = 0;
      const commands: string[] = [];

      Object.assign(window, { engineCommands: commands });

      class ProtocolWorker {
        onmessage: ((event: MessageEvent<string>) => void) | null = null;
        onerror: ((event: ErrorEvent) => void) | null = null;
        private terminated = false;
        private number = ++workers;

        constructor() {
          window.emitEngineLine = (line) => {
            if (!this.terminated) {
              this.onmessage?.(new MessageEvent('message', { data: line }));
            }
          };
        }

        postMessage(command: string) {
          commands.push(command);

          const emit = (line: string) =>
            queueMicrotask(() => {
              if (!this.terminated) {
                this.onmessage?.(new MessageEvent('message', { data: line }));
              }
            });

          if (command === 'uci') {
            emit('uciok');
          }

          if (command === 'isready') {
            emit('readyok');
          }

          if (command === 'stop') {
            emit('bestmove e2e4');
          }

          if (command.startsWith('go ')) {
            if (failFirst && this.number === 1) {
              queueMicrotask(() =>
                this.onerror?.(new ErrorEvent('error', { message: 'Test worker failed' })),
              );
            } else if (line) {
              emit(line);
            }
          }
        }

        terminate() {
          this.terminated = true;
        }
      }

      window.Worker = ProtocolWorker as unknown as typeof Worker;
    },
    { failFirst, line },
  );
}
