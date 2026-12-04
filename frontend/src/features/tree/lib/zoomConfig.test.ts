import { describe, expect, it } from 'vitest';
import { isZoomWheel, treeZoomConfig } from './zoomConfig';

describe('tree wheel intent', () => {
  it.each([
    { deltaX: 160, deltaY: 0 },
    { deltaX: -160, deltaY: 0 },
    { deltaX: 0, deltaY: 0 },
    { deltaX: 160, deltaY: 1 },
    { deltaX: -160, deltaY: -1 },
    { deltaX: 160, deltaY: 160 },
    { deltaX: 0, deltaY: 160, shiftKey: true },
    { deltaX: 160, deltaY: 0, ctrlKey: true },
  ])('ignores horizontal/ambiguous input without inventing a scale change: %j', (init) => {
    const event = new WheelEvent('wheel', init);

    expect(isZoomWheel(event)).toBe(false);
    expect(treeZoomConfig.wheelDelta(event)).toEqual({ scaleX: 1, scaleY: 1 });
  });

  it.each([0, 1, 2])('preserves vertical zoom direction and step in deltaMode %i', (deltaMode) => {
    for (const deltaY of [-160, 160]) {
      const event = new WheelEvent('wheel', { deltaX: 1, deltaY, deltaMode });

      expect(isZoomWheel(event)).toBe(true);

      const factor = deltaY < 0 ? 1.06 : 0.94;

      expect(treeZoomConfig.wheelDelta(event)).toEqual({ scaleX: factor, scaleY: factor });
    }
  });

  it('lets Ctrl-wheel pinch use vertical movement independently of horizontal noise', () => {
    expect(isZoomWheel(new WheelEvent('wheel', { deltaX: 160, deltaY: -1, ctrlKey: true }))).toBe(
      true,
    );
  });
});
