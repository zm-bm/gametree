type NavigationDirection = 'parent' | 'child' | 'previous-sibling' | 'next-sibling';

const directions: Readonly<Record<string, NavigationDirection>> = {
  arrowleft: 'parent',
  h: 'parent',
  arrowright: 'child',
  l: 'child',
  arrowup: 'previous-sibling',
  k: 'previous-sibling',
  arrowdown: 'next-sibling',
  j: 'next-sibling',
};

type KeyIntent = Pick<KeyboardEvent, 'key' | 'defaultPrevented' | 'altKey' | 'ctrlKey' | 'metaKey'>;

export function navigationDirection(event: KeyIntent): NavigationDirection | null {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
    return null;
  }

  return directions[event.key.toLowerCase()] ?? null;
}
