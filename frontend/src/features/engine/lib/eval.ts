import type { EngineOutput, NormalizedEngineScore } from '@/features/engine/types';

export const getNormalizedEngineScore = (
  engineOutput: EngineOutput,
  sideToMove: 'white' | 'black',
): NormalizedEngineScore => {
  const { cp, mate } = engineOutput;
  // UCI reports scores for the side to move; the app always shows White’s score.
  const multiplier = sideToMove === 'white' ? 1 : -1;

  if (cp !== undefined) {
    return { cp: cp * multiplier, mate: undefined };
  }

  if (mate !== undefined) {
    return { cp: undefined, mate: mate * multiplier };
  }

  return { cp: undefined, mate: undefined };
};

export const formatEngineEval = (
  engineOutput: EngineOutput | null,
  sideToMove: 'white' | 'black',
  locale?: string,
) => {
  if (!engineOutput) {
    return '-';
  }

  const { cp, mate } = getNormalizedEngineScore(engineOutput, sideToMove);

  if (cp !== undefined) {
    return Intl.NumberFormat(locale, {
      signDisplay: 'always',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(cp / 100);
  }

  if (mate !== undefined) {
    const sign = mate > 0 ? '' : '-';

    return `${sign}M${Math.abs(mate)}`;
  }

  return '-';
};

export const getEngineBarCp = (score: NormalizedEngineScore) => {
  if (score.mate !== undefined) {
    return score.mate > 0 ? 1000 : -1000;
  }

  return score.cp ?? 0;
};
