import type { SourceStats, WinGapBaseline } from '@/features/exploration/types';

// Each scale reaches 80% of its hue at the end of the legend, then tapers toward full color.
export const WIN_GAP_SCALE_POINTS = { parent: 8, equal: 15 } as const;
const LINEAR_STRENGTH = 0.8;
const TAIL = (1 - LINEAR_STRENGTH) / LINEAR_STRENGTH;

export function encodeWinGap(points: number, baseline: WinGapBaseline) {
  const magnitude = Math.abs(points) / WIN_GAP_SCALE_POINTS[baseline];
  const strength =
    magnitude <= 1
      ? LINEAR_STRENGTH * magnitude
      : LINEAR_STRENGTH + (1 - LINEAR_STRENGTH) * -Math.expm1(-(magnitude - 1) / TAIL);
  const hue = `var(--gt-tree-balance-${points > 0 ? 'white' : 'black'})`;
  const color =
    strength === 0
      ? 'var(--gt-tree-balance-neutral)'
      : `color-mix(in srgb, var(--gt-tree-balance-neutral), ${hue} ${strength * 100}%)`;

  return { points, strength, color };
}

export function treeOutcomeEncoding(
  baseline: WinGapBaseline,
  parent: SourceStats | undefined,
  move: SourceStats | undefined,
) {
  if (!move || move.total <= 0) {
    return null;
  }

  let gap = (move.white - move.black) / move.total;
  if (baseline === 'parent') {
    if (!parent || parent.total <= 0) {
      return null;
    }
    gap -= (parent.white - parent.black) / parent.total;
  }
  return encodeWinGap(gap * 100, baseline);
}
