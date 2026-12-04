import type { OpeningsQueryError } from '@/features/exploration/api';

interface TreeOverlayProps {
  hasTree: boolean;
  isError: boolean;
  isFetching: boolean;
  error?: OpeningsQueryError;
  onRetry: () => void;
}

const initialLoadErrorMessage = (error?: OpeningsQueryError): string => {
  let code: number | null = null;

  if (error && 'status' in error) {
    if (typeof error.status === 'number') {
      code = error.status;
    } else if (error.status === 'PARSING_ERROR') {
      code = error.originalStatus;

      // A successful status with malformed content is a response-format failure.
      if (code >= 200 && code < 300) {
        return 'The openings service returned an invalid response.';
      }
    }
  }

  if (code === 429) {
    return 'The openings service is rate limiting requests. Please retry shortly.';
  }

  if (code === 401) {
    return 'The openings request was unauthorized.';
  }

  if (code === 403) {
    return 'The openings request was forbidden.';
  }

  if (code === 404) {
    return 'The openings endpoint was not found.';
  }

  if (code !== null && code >= 500) {
    return `The openings service returned a server error (${code}).`;
  }

  if (code !== null) {
    return `The openings request failed (${code}).`;
  }

  if (error && 'status' in error) {
    if (error.status === 'TIMEOUT_ERROR') {
      return 'The openings request timed out.';
    }

    if (error.status === 'FETCH_ERROR') {
      return 'The openings request failed. Please check your connection and retry.';
    }
  }

  return 'The openings request failed before the tree could load.';
};

export const TreeErrorOverlays = ({
  hasTree,
  isError,
  isFetching,
  error,
  onRetry,
}: TreeOverlayProps) => {
  // Once a tree exists, Next moves owns recovery and branch tips explain failures.
  if (hasTree || !isError || isFetching) {
    return null;
  }

  return (
    <div className="absolute inset-0 flex items-center justify-center p-4">
      <div className="gt-tree-panel w-full max-w-md p-4 text-center">
        <p className="text-sm font-medium">Unable to load tree</p>
        <p className="mt-1 text-xs opacity-80">{initialLoadErrorMessage(error)}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 gt-tree-panel px-2 py-1 text-xs gt-treeview-hoverable"
        >
          Retry
        </button>
      </div>
    </div>
  );
};
