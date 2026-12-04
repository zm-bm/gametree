import { THEORY_PATH_VARIANTS, type TheoryPathVariant } from '@/features/theory/lib/constants';
import { Chess } from 'chess.js';

export const normalizeTheoryTitle = (title: string) => title.replace(/ /g, '_');

const stripSanAnnotation = (sanMove: string) => sanMove.replace(/[+#?!]/g, '');
const toTheoryToken = (sanMove: string) => stripSanAnnotation(sanMove).replace(/\s+/g, '_');

const buildTheoryTitle = (sanMoves: string[], variant: TheoryPathVariant) => {
  if (!sanMoves.length) {
    return 'Chess_Opening_Theory';
  }

  const segments = sanMoves.map((sanMove, idx) => {
    const token = toTheoryToken(sanMove);
    const moveNo = Math.floor(idx / 2) + 1;
    const isWhiteMove = idx % 2 === 0;

    if (isWhiteMove) {
      return variant.whiteUsesUnderscore ? `${moveNo}._${token}` : `${moveNo}.${token}`;
    }

    return variant.blackUsesUnderscore ? `${moveNo}..._${token}` : `${moveNo}...${token}`;
  });

  return `Chess_Opening_Theory/${segments.join('/')}`;
};

export const getExactTheoryTitles = (sanMoves: string[]) => {
  if (!sanMoves.length) {
    return ['Chess_Opening_Theory'];
  }

  const titles = new Set<string>();

  for (const variant of THEORY_PATH_VARIANTS) {
    titles.add(buildTheoryTitle(sanMoves, variant));
  }

  return Array.from(titles);
};

// A board diagram alone does not establish the same chess position.
export const getTheoryPositionKey = (nodeId: string) => {
  const chess = new Chess();

  nodeId
    .split(',')
    .filter(Boolean)
    .forEach((move) => chess.move(move));

  return chess.fen().split(' ').slice(0, 4).join(' ');
};

export const getPathIdFromTheoryTitle = (title: string): string | null => {
  const [root, ...segments] = normalizeTheoryTitle(title).split('/');

  if (root !== 'Chess_Opening_Theory') {
    return null;
  }

  const chess = new Chess();

  try {
    for (const [index, segment] of segments.entries()) {
      const match = /^(\d+)\.(\.\.)?_?(.+)$/.exec(segment);

      if (
        !match ||
        Number(match[1]) !== Math.floor(index / 2) + 1 ||
        Boolean(match[2]) !== Boolean(index % 2)
      ) {
        return null;
      }

      chess.move(stripSanAnnotation(match[3]).replace(/_/g, ''));
    }

    return chess
      .history({ verbose: true })
      .map((move) => move.lan)
      .join(',');
  } catch {
    return null;
  }
};
