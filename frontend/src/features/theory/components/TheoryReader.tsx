import type { TheorySnippet } from '@/features/theory/types';
import { useAppSelector } from '@/app/hooks';
import { selectCurrentId } from '@/features/exploration/selectors';
import { theoryApi } from '@/features/theory/api';
import '@/features/theory/components/TheoryReader.css';
import { formatMoveLine, getSanHistoryFromPathId } from '@/shared/chess/path';
import { type MouseEvent, type ReactNode, createElement, useEffect, useRef } from 'react';

function renderSnippet(snippet: TheorySnippet, index: number) {
  if (snippet.kind === 'heading') {
    return createElement(
      `h${Math.min(6, (snippet.level ?? 2) + 1)}`,
      { key: index, className: 'gt-position-theory-heading' },
      snippet.text,
    );
  }

  const isList = snippet.kind === 'list';

  return createElement(isList ? 'div' : 'p', {
    key: index,
    className: isList ? 'gt-position-theory-list' : 'gt-position-theory-paragraph',
    dangerouslySetInnerHTML: { __html: snippet.html },
  });
}

export default function TheoryReader() {
  const nodeId = useAppSelector(selectCurrentId);
  const {
    currentData: theoryData,
    isFetching,
    isError,
    refetch,
  } = theoryApi.useGetTheoryByNodeQuery({ nodeId });
  const matches = theoryData?.requestedNodeId === nodeId;
  const loading = !isError && !matches && (isFetching || Boolean(theoryData));
  const source = !isError && matches ? theoryData : undefined;
  const reader = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Promote an already-focused reader panel when its lazy content arrives,
    // without stealing focus restored by Help or another workspace control.
    if (reader.current?.closest('aside') === document.activeElement) {
      reader.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    if (reader.current) {
      reader.current.scrollTop = 0;
    }
  }, [nodeId]);

  const routeDescription =
    source?.strategy === 'equivalent-position'
      ? `Equivalent position via ${formatMoveLine(getSanHistoryFromPathId(source.sourceNodeId ?? ''))}`
      : null;

  function retryNote(event: MouseEvent<HTMLButtonElement>) {
    if (event.currentTarget === document.activeElement) {
      reader.current?.focus({ preventScroll: true });
    }

    void refetch();
  }

  let content: ReactNode;

  if (loading) {
    content = <p role="status">Loading opening note…</p>;
  } else if (isError) {
    content = (
      <>
        <p role="status">Wikibooks note unavailable.</p>
        <button type="button" className="gt-theory-action" onClick={retryNote}>
          Retry note
        </button>
      </>
    );
  } else if (!source?.snippets.length) {
    content = <p role="status">No Wikibooks note for this position.</p>;
  } else {
    content = (
      <>
        <div className="gt-theory-source">
          {source.sourceUrl ? (
            <a
              className="gt-position-theory-source-link"
              href={source.sourceUrl}
              title={source.sourceTitle?.replace(/_/g, ' ')}
              target="_blank"
              rel="noreferrer"
            >
              Source: Wikibooks
            </a>
          ) : (
            <span>Source: Wikibooks</span>
          )}
          {routeDescription && <p className="gt-theory-source-context">{routeDescription}</p>}
        </div>
        <div className="gt-position-theory-snippets" data-testid="theory-snippets">
          {source.snippets.map(renderSnippet)}
        </div>
      </>
    );
  }

  return (
    <div className="gt-position-theory" aria-busy={isFetching} data-theory-node={nodeId}>
      <div
        ref={reader}
        className="gt-position-theory-scrollable gt-position-theory-scroll"
        role="region"
        aria-label="Opening note"
        tabIndex={0}
        data-own-navigation=""
      >
        <div className="gt-theory-reading-column">{content}</div>
      </div>
    </div>
  );
}
