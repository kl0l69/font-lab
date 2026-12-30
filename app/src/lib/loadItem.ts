import { FONTS } from '../data/fonts';
import { ensureCustomFont, ensureFamily } from './fontload';
import type { FontItem } from './types';

/** يحمّل خط عنصر واحد (من الحقيبة أو من خطوط المستخدم) عند الحاجة. */
export function loadItem(item: FontItem, weights: number[]): Promise<void> {
  if (item.custom) {
    return ensureCustomFont({ id: item.id, family: item.family, weight: item.weights[0] || 400 });
  }
  const fam = FONTS.find((f) => f.id === item.id);
  return fam ? ensureFamily(fam, weights) : Promise.resolve();
}
