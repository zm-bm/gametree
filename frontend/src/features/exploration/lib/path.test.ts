import { expect, it } from 'vitest';
import { getChildPathId, getParentPathId, getPathIds } from './path';

it('builds route prefixes and appends moves without inventing a root separator', () => {
  expect(getPathIds('e2e4,e7e5,g1f3')).toEqual(['', 'e2e4', 'e2e4,e7e5', 'e2e4,e7e5,g1f3']);
  expect(getChildPathId('', { lan: 'e2e4' })).toBe('e2e4');
  expect(getChildPathId('e2e4', { lan: 'e7e5' })).toBe('e2e4,e7e5');
});

it('finds the preceding position and distinguishes it from the root', () => {
  expect(getParentPathId('e2e4,e7e5,g1f3')).toBe('e2e4,e7e5');
  expect(getParentPathId('e2e4')).toBe('');
  expect(getParentPathId('')).toBeNull();
});
