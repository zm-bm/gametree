import { Component, lazy, Suspense, useMemo, type ComponentType, type ReactNode } from 'react';
import './LazyTool.css';

type ToolModule = { default: ComponentType<{ compact?: boolean }> };

type Props = {
  name: string;
  load: () => Promise<ToolModule>;
  compact?: boolean;
  onFailure?: () => void;
};

class ToolBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onFailure?: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure?.();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Failed module imports are cached by the browser; recovery requires an explicit reload. */
export default function LazyTool({ name, load, compact, onFailure }: Props) {
  const View = useMemo(() => lazy(load), [load]);

  return (
    <ToolBoundary
      onFailure={onFailure}
      fallback={
        <div className="gt-tool-failure" data-own-navigation>
          <p role="status">{name} unavailable.</p>
          <button
            type="button"
            title="Reload the app. This clears your explored tree."
            onClick={() => window.location.reload()}
          >
            Reload app
          </button>
        </div>
      }
    >
      <Suspense
        fallback={
          <p className="gt-tool-loading" role="status">
            Loading {name.toLowerCase()}…
          </p>
        }
      >
        <View compact={compact} />
      </Suspense>
    </ToolBoundary>
  );
}
