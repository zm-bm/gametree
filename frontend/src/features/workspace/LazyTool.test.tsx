import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import LazyTool from './LazyTool';

it('contains a rejected download without remounting the workspace and explains reload', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});

  const failed = vi.fn();
  const load = vi.fn().mockRejectedValue(new Error('Download failed'));

  render(
    <>
      <input aria-label="Exploration state" defaultValue="kept" />
      <aside tabIndex={-1}>
        <LazyTool name="Theory" load={load} onFailure={failed} />
      </aside>
    </>,
  );

  const state = screen.getByRole('textbox');
  const reload = await screen.findByRole('button', { name: 'Reload app' });

  expect(reload).toHaveAttribute('title', expect.stringMatching(/clears your explored tree/));
  expect(failed).toHaveBeenCalledOnce();
  expect(screen.getByRole('textbox')).toBe(state);
  expect(state).toHaveValue('kept');
  expect(load).toHaveBeenCalledOnce();
});
