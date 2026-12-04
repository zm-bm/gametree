import { FiArrowLeft, FiBookOpen, FiCpu, FiSkipBack } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { navigateToId, navigateToParent } from '@/features/exploration/navigation';
import { selectCurrentId } from '@/features/exploration/selectors';
import { workspace } from './model';
import { selectEngineOpen, selectTheoryOpen } from './selectors';

export default function PositionToolbar() {
  const dispatch = useAppDispatch();
  const current = useAppSelector(selectCurrentId);
  const engineOpen = useAppSelector(selectEngineOpen);
  const theoryOpen = useAppSelector(selectTheoryOpen);

  return (
    <div className="gt-position-buttons">
      <div className="gt-history-navigation" role="group" aria-label="Position navigation">
        <button
          id="workspace-start"
          className="gt-history-start"
          type="button"
          aria-label="Start"
          title="Return to starting position"
          disabled={!current}
          onClick={() => dispatch(navigateToId(''))}
        >
          <FiSkipBack aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Previous move"
          title="Previous move"
          disabled={!current}
          onClick={() => dispatch(navigateToParent())}
        >
          <FiArrowLeft aria-hidden="true" />
        </button>
      </div>
      <div className="gt-board-hud-toolbar" role="group" aria-label="Board actions">
        {(['engine', 'theory'] as const).map((tool) => {
          const active = tool === 'engine' ? engineOpen : theoryOpen;
          const label = `${active ? 'Hide' : 'Show'} ${tool}`;
          const Icon = tool === 'engine' ? FiCpu : FiBookOpen;

          return (
            <button
              key={tool}
              type="button"
              id={`workspace-tool-${tool}`}
              aria-label={label}
              title={label}
              aria-pressed={active}
              aria-controls={`workspace-${tool}-panel`}
              onClick={() =>
                dispatch(
                  tool === 'engine'
                    ? workspace.actions.toggleEngine()
                    : workspace.actions.toggleTheory(),
                )
              }
            >
              <Icon aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
