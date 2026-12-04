import { useLayoutEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import { useHoverPreview } from '@/features/exploration/hooks/useHoverPreview';
import { variationTokens, type VariationToken } from '@/features/engine/lib/variation';

interface EnginePrincipalVariationProps {
  fen: string;
  pvMoves: string[];
  routeId?: string;
  compact?: boolean;
  status?: string;
}

export default function EnginePrincipalVariation({
  fen,
  pvMoves,
  routeId = '',
  compact = false,
  status,
}: EnginePrincipalVariationProps) {
  const tokens = useMemo(() => variationTokens(fen, pvMoves, routeId), [fen, pvMoves, routeId]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      return;
    }

    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const focusedIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex: number;

    if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = buttons.length - 1;
    } else {
      const step = event.key === 'ArrowLeft' ? -1 : 1;
      nextIndex = Math.max(0, Math.min(buttons.length - 1, focusedIndex + step));
    }

    event.preventDefault();
    const next = buttons[nextIndex];
    next?.focus({ preventScroll: true });
    if (event.currentTarget.scrollWidth > event.currentTarget.clientWidth) {
      next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  return (
    <div className="gt-engine-pv" data-compact={compact}>
      {status && (
        <span className="gt-engine-status" role="status">
          {status}
        </span>
      )}
      <div
        className="gt-engine-pv-body"
        role="group"
        tabIndex={-1}
        aria-label="Suggested line previews"
        data-own-navigation
        onKeyDown={handleKeyDown}
      >
        {tokens.map((token, index) => (
          <VariationMove key={token.id} token={token} primary={index === 0} />
        ))}
        {pvMoves.length > tokens.length && (
          <span className="gt-engine-pv-ellipsis" aria-label="Suggested line shortened">
            …
          </span>
        )}
        {!tokens.length && !status && (
          <span className="gt-engine-pv-empty">No line available yet</span>
        )}
      </div>
    </div>
  );
}

function VariationMove({ token, primary }: { token: VariationToken; primary: boolean }) {
  // A new line can remove the focused move during live analysis.
  const { enter, leave, cancel } = useHoverPreview(200, 200);
  const button = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const element = button.current;

    return () => {
      if (element === document.activeElement) {
        element?.parentElement?.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <button
      ref={button}
      type="button"
      data-id={token.id}
      data-primary={primary}
      className="gt-engine-pv-token"
      aria-label={`Preview ${token.prefix ? `${token.prefix} ` : ''}${token.san}`}
      onMouseEnter={(event) => {
        if (!event.currentTarget.parentElement?.contains(document.activeElement)) {
          enter(token.id);
        }
      }}
      onMouseLeave={(event) => {
        if (!event.currentTarget.parentElement?.contains(document.activeElement)) {
          leave();
        }
      }}
      onFocus={() => enter(token.id, 0)}
      onBlur={cancel}
      onClick={() => enter(token.id, 0)}
    >
      <span className="gt-engine-pv-move-number">{token.prefix}</span>
      <span className="gt-engine-pv-san">{token.san}</span>{' '}
    </button>
  );
}
