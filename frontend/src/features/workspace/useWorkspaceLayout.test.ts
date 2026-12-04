import { describe, expect, it } from 'vitest';
import { workspaceLayout } from './useWorkspaceLayout';

describe('workspace presentation boundaries', () => {
  it.each([
    [1280, 800, 'regular-sidebar', true],
    [1200, 800, 'regular-sidebar', true],
    [1199, 800, 'regular-sidebar', false],
    [800, 600, 'regular-sidebar', false],
    [800, 599, 'compact-sidebar', false],
    [844, 390, 'compact-sidebar', false],
    [667, 375, 'compact-sidebar', false],
    [568, 320, 'compact-sidebar', false],
    [560, 559, 'compact-sidebar', false],
    [559, 320, 'compact-top', false],
    [560, 600, 'compact-top', false],
    [799, 800, 'compact-top', false],
    [768, 1024, 'compact-top', false],
    [390, 844, 'compact-top', false],
    [320, 568, 'compact-top', false],
  ] as const)('derives %s×%s presentation once', (width, height, instruments, theoryDocked) => {
    expect(workspaceLayout(width, height)).toEqual({ instruments, theoryDocked });
  });
});
