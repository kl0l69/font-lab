import { useEffect } from 'react';
import { loadItem } from './loadItem';
import type { FontItem } from './types';

/** يحمّل خط عنصر عند تغيّره — للعيّنات في الأقسام التانية. */
export function useFontLoad(item: FontItem | undefined | null, weights: number[] = [400]): void {
  const key = item ? `${item.id}:${weights.join(',')}` : '';
  useEffect(() => {
    if (!item) return;
    void loadItem(item, weights);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
