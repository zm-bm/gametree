import type { TreeSource } from '../types';

export function gameSourceLabel(source: TreeSource, format: 'short' | 'full' = 'short') {
  return source === 'online' ? 'Online' : format === 'full' ? 'Tournament (OTB)' : 'OTB';
}
