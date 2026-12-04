import { useLayoutEffect, useRef, useState } from 'react';

export function useStableParentSize() {
  const parentRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = parentRef.current;
    if (!element) return;

    const measure = () => {
      if (document.hidden) return;
      const { width, height } = element.getBoundingClientRect();
      if (width && height) {
        setSize((last) =>
          last.width === width && last.height === height ? last : { width, height },
        );
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('pageshow', measure);
    document.addEventListener('visibilitychange', measure);
    window.addEventListener('focus', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('pageshow', measure);
      document.removeEventListener('visibilitychange', measure);
      window.removeEventListener('focus', measure);
    };
  }, []);

  return { parentRef, ...size };
}
