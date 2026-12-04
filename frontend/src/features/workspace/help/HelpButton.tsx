import { useAppDispatch } from '@/app/hooks';
import { workspace } from '../model';
import { FiHelpCircle } from 'react-icons/fi';

export default function HelpButton() {
  const dispatch = useAppDispatch();
  return (
    <button
      id="workspace-help"
      type="button"
      className="gt-help-opener"
      aria-label="Open help"
      title="Help"
      onClick={() => dispatch(workspace.actions.openHelp())}
    >
      <FiHelpCircle aria-hidden="true" />
    </button>
  );
}
