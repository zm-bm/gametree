import { vi } from 'vitest';

// Drive the browser boundary; production hooks keep their real scheduling.
export function installResizeObserver() {
  const observers = new Set<ResizeObserverFake>();

  class ResizeObserverFake implements ResizeObserver {
    readonly elements = new Set<Element>();

    constructor(readonly callback: ResizeObserverCallback) {
      observers.add(this);
    }

    observe = (element: Element) => {
      this.elements.add(element);
    };
    unobserve = (element: Element) => {
      this.elements.delete(element);
    };
    disconnect = () => {
      this.elements.clear();
      observers.delete(this);
    };
  }

  vi.stubGlobal('ResizeObserver', ResizeObserverFake);

  return {
    resize(element: Element, contentRect: DOMRectReadOnly) {
      for (const observer of observers) {
        if (observer.elements.has(element)) {
          observer.callback([{ target: element, contentRect } as ResizeObserverEntry], observer);
        }
      }
    },

    get observedElements() {
      return [...observers].flatMap((observer) => [...observer.elements]);
    },
  };
}
