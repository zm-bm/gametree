import PositionInstruments from '@/features/workspace/PositionInstruments';
import { useKeyboardActions } from '@/features/workspace/useKeyboardActions';
import Workspace from '@/features/workspace/Workspace';
import EngineEvaluationBar from '@/features/engine/components/EngineEvaluationBar';
import HelpLayer from '@/features/workspace/help/HelpLayer';
import { useWorkspaceLayout } from '@/features/workspace/useWorkspaceLayout';
import './App.css';

function App() {
  useKeyboardActions();

  const layout = useWorkspaceLayout();

  return (
    <div className="gt-app">
      <div className="gt-app-shell">
        <main className="gt-treeview">
          <div
            className="gt-app-workspace"
            data-instrument-layout={layout.instruments}
            data-testid="app-workspace"
          >
            <Workspace layout={layout} />
            <PositionInstruments layout={layout} />
            <EngineEvaluationBar />
          </div>
          <HelpLayer />
        </main>
      </div>
    </div>
  );
}

export default App;
