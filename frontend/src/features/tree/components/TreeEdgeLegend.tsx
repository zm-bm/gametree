import '@/features/tree/components/TreeEdgeLegend.css';
import { treeEdgeWidth } from '@/features/tree/lib/treeMetrics';
import { encodeWinGap, WIN_GAP_SCALE_POINTS } from '@/features/tree/lib/outcomeEncoding';
import { useAppSelector } from '@/app/hooks';
import {
  selectTreeMinFrequencyPct,
  selectTreeMoveLimit,
  selectTreeSource,
  selectWinGapBaseline,
} from '@/features/exploration/selectors';
import { gameSourceLabel } from '@/features/exploration/lib/gameSource';

export function TreeEdgeLegend() {
  const source = useAppSelector(selectTreeSource);
  const baseline = useAppSelector(selectWinGapBaseline);
  const minimum = useAppSelector(selectTreeMinFrequencyPct);
  const limit = useAppSelector(selectTreeMoveLimit);
  const relative = baseline === 'parent';
  const scale = WIN_GAP_SCALE_POINTS[baseline];
  const ramp = [-scale, 0, scale].map((points) => encodeWinGap(points, baseline).color).join(', ');
  const filters = [
    minimum > 0 ? `Minimum move frequency ${minimum} percent.` : '',
    limit > 0 ? `Maximum ${limit} ${limit === 1 ? 'move' : 'moves'} per position.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const colorKey = relative
    ? 'Color shows the win gap change from the parent position in percentage points. Blue shifts toward White, pink toward Black, and gray means no change.'
    : 'Color shows the win gap in percentage points. Blue means White wins more often, pink means Black wins more often, and gray means equal win rates.';
  const description = `${gameSourceLabel(source, 'full')} games.${filters ? ` ${filters}` : ''} ${colorKey} Width shows move frequency.`;

  return (
    <div className="gt-tree-edge-key" role="img" aria-label={description} title={description}>
      <div className="gt-key-content">
        <strong>{gameSourceLabel(source)}</strong>
        {filters && (
          <span className="gt-key-filters">
            {minimum > 0 && <span title={`Minimum move frequency: ${minimum}%`}>≥{minimum}%</span>}
            {limit > 0 && <span title={`Maximum moves per position: ${limit}`}>≤{limit}</span>}
          </span>
        )}
        <span className="gt-key-metric">
          <span className="gt-key-compact">{relative ? 'Gap change' : 'Win gap'}</span>
          <span className="gt-key-detail">{relative ? 'Win gap change' : 'Win gap'} (pp)</span>
        </span>
        <span className="gt-key-detail">Black −{scale}</span>
        <i
          className="gt-balance-ramp"
          style={{ backgroundImage: `linear-gradient(to right in srgb, ${ramp})` }}
        />
        <span className="gt-key-detail">+{scale} White</span>
        <span>
          Freq<span className="gt-key-detail">uency</span>
        </span>
        {[1, 10, 50].map((percent) => (
          <span className="gt-key-sample" key={percent}>
            <i style={{ height: treeEdgeWidth(percent / 100) }} />
            <span className="gt-key-detail">{percent}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}
