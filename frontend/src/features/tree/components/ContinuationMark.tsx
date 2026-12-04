type ContinuationMarkKind = 'filtered' | 'unrecorded' | 'failed';

// A 12×12 symbol identifying a branch tip independently of its outcome color.
export function ContinuationMark({ kind }: { kind: ContinuationMarkKind }) {
  return (
    <g
      aria-hidden="true"
      pointerEvents="none"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === 'filtered' ? (
        <path d="M1 2h10L7 6.5V10l-2 1V6.5Z" />
      ) : kind === 'unrecorded' ? (
        <circle cx={6} cy={6} r={3.5} />
      ) : (
        <>
          <path d="M6 1.5v5" />
          <circle cx={6} cy={9.5} r={0.8} fill="currentColor" stroke="none" />
        </>
      )}
    </g>
  );
}
