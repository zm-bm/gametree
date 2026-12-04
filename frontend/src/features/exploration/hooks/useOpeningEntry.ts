import { useEffect, useState } from 'react';

export function useOpeningEntry(currentId: string) {
  const [book, setBook] = useState<typeof import('@/shared/opening/eco')>();
  const needsBook = Boolean(currentId) && !book;

  useEffect(() => {
    if (needsBook) {
      void import('@/shared/opening/eco').then(setBook, () => {
        // The position heading remains usable if the book fails to download.
      });
    }
  }, [needsBook]);

  return book?.getECOByUciPath(currentId) ?? null;
}
