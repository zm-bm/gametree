import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { exploration } from '@/features/exploration/model';
import { useState, type ChangeEvent, type KeyboardEvent } from 'react';

function useNumericDraft(
  value: number,
  apply: (value: number) => void,
  normalize: (value: number) => number,
) {
  const [draft, setDraft] = useState<string | null>(null);

  return {
    value: draft ?? value,

    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      setDraft(input.value);

      if (Number.isFinite(input.valueAsNumber)) {
        const next = normalize(input.valueAsNumber);

        if (next !== value) {
          apply(next);
        }
      }
    },

    onBlur: () => setDraft(null),

    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        setDraft(null);
      }
    },
  };
}

export default function MoveFilters() {
  const dispatch = useAppDispatch();
  const minimum = useAppSelector((state) => state.exploration.treeMinFrequencyPct);
  const limit = useAppSelector((state) => state.exploration.treeMoveLimit);
  const minimumField = useNumericDraft(
    minimum,
    (value) => dispatch(exploration.actions.setTreeMinFrequencyPct(value)),
    (value) => Math.min(20, Math.max(0, value)),
  );
  const limitField = useNumericDraft(
    limit,
    (value) => dispatch(exploration.actions.setTreeMoveLimit(value)),
    (value) => Math.max(0, Math.floor(value)),
  );

  return (
    <fieldset className="gt-move-filters">
      <legend className="sr-only">Tree filters</legend>
      <label>
        Min play %
        <input
          type="number"
          inputMode="decimal"
          aria-label="Minimum play rate percentage"
          aria-describedby="tree-filter-help"
          min={0}
          max={20}
          step={0.5}
          {...minimumField}
        />
      </label>
      <label>
        Max moves
        <input
          type="number"
          inputMode="numeric"
          aria-label="Maximum moves per position"
          aria-describedby="tree-filter-help"
          min={0}
          step={1}
          {...limitField}
        />
      </label>
      <small id="tree-filter-help">Tree only · 0 = off</small>
    </fieldset>
  );
}
