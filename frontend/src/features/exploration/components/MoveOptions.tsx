import { useAppDispatch, useAppSelector } from '@/app/hooks';
import type { MoveOptionsControls } from '../hooks/useMoveOptions';
import { exploration } from '../model';
import { gameSourceLabel } from '../lib/gameSource';
import { selectWinGapBaseline } from '../selectors';
import type { TreeSource, WinGapBaseline } from '../types';
import MoveFilters from './MoveFilters';
import { FiChevronDown } from 'react-icons/fi';
import './MoveOptions.css';

export function MoveOptionsButton({ options }: { options: MoveOptionsControls }) {
  return (
    <button
      ref={options.button}
      id="workspace-move-options"
      type="button"
      className="gt-options-toggle"
      data-move-options
      aria-label="Move options"
      aria-expanded={options.expanded}
      aria-controls="move-options"
      onClick={options.toggle}
    >
      Options <FiChevronDown aria-hidden="true" />
    </button>
  );
}

export function MoveOptionsEditor({ options }: { options: MoveOptionsControls }) {
  const dispatch = useAppDispatch();
  const baseline = useAppSelector(selectWinGapBaseline);

  return (
    options.expanded && (
      <div id="move-options" className="gt-move-options-editor" data-move-options>
        <div className="gt-options-fields">
          <label>
            Source
            <select
              ref={options.firstSetting}
              aria-label="Game source"
              value={options.source}
              onChange={(event) =>
                dispatch(exploration.actions.setTreeSource(event.currentTarget.value as TreeSource))
              }
            >
              {(['otb', 'online'] as const).map((source) => (
                <option key={source} value={source} title={gameSourceLabel(source, 'full')}>
                  {gameSourceLabel(source)}
                </option>
              ))}
            </select>
          </label>
          <MoveFilters />
          <label>
            Color vs.
            <select
              value={baseline}
              onChange={(event) =>
                dispatch(
                  exploration.actions.setWinGapBaseline(
                    event.currentTarget.value as WinGapBaseline,
                  ),
                )
              }
            >
              <option value="parent">Parent</option>
              <option value="equal">Equal wins</option>
            </select>
          </label>
        </div>
      </div>
    )
  );
}
