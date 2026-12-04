import type { EngineOutput } from '@/features/engine/types';

function readInteger(line: string, pattern: RegExp): number | undefined {
  const match = line.match(pattern);

  if (!match) {
    return undefined;
  }

  const value = Number(match[1]);

  return Number.isFinite(value) ? value : undefined;
}

export function parseEngineOutput(line: string): EngineOutput {
  const pvStart = line.indexOf(' pv ');
  const info = pvStart >= 0 ? line.slice(0, pvStart) : line;
  const pv = pvStart >= 0 ? line.slice(pvStart + 4) : '';

  return {
    depth: readInteger(info, /(?:^|\s)depth\s+(\d+)(?=\s|$)/) ?? 0,
    cp: readInteger(info, /(?:^|\s)score cp\s+(-?\d+)(?=\s|$)/),
    mate: readInteger(info, /(?:^|\s)score mate\s+(-?\d+)(?=\s|$)/),
    pv: pv.match(/\b[a-h][1-8][a-h][1-8][qrnb]?\b/g) ?? [],
  };
}
