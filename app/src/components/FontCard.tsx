import { useEffect, useMemo, useState } from 'react';
import { nearest } from '../lib/fontload';
import { useInView } from '../lib/hooks';
import { loadItem } from '../lib/loadItem';
import { copyText, cx } from '../lib/util';
import { cssSnippet } from '../lib/fontload';
import { FONTS } from '../data/fonts';
import { useStore } from '../state/store';
import type { FontItem } from '../lib/types';
import { IconCopy, IconEyeOff, IconHeart } from './Icons';

const CAT_LABEL: Record<string, string> = {
  sans: 'سَنس',
  serif: 'سِريف',
  display: 'دِسبلاي',
  slab: 'سْلاب',
  script: 'سكريبت',
};

interface Props {
  item: FontItem;
  index: number;
  globalWeight: 'auto' | number;
  size: number;
  onOpen: (item: FontItem) => void;
}

export function FontCard({ item, index, globalWeight, size, onOpen }: Props) {
  const { state, toggleFavorite, toggleHidden, toast } = useStore();
  const { ref, inView } = useInView<HTMLElement>('800px 0px');
  const [ready, setReady] = useState(false);
  const [localWeight, setLocalWeight] = useState<number | null>(null);

  const weight = useMemo(() => {
    if (localWeight) return localWeight;
    if (globalWeight === 'auto') return nearest(item.weights, 400);
    return nearest(item.weights, globalWeight);
  }, [globalWeight, item.weights, localWeight]);

  const text = item.script === 'arabic' ? state.lab.ar : state.lab.la;

  useEffect(() => {
    if (!inView) return;
    let alive = true;
    void loadItem(item, [weight]).then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [inView, item, weight]);

  const isFav = state.favorites.includes(item.id);

  return (
    <article
      className={cx('card', ready && 'is-ready', item.custom && 'card--custom')}
      ref={ref}
      style={{ ['--fam' as string]: `"${item.family}"`, ['--w' as string]: weight }}
    >
      <div className="card-top">
        <span className="idx">{String(index + 1).padStart(2, '0')}</span>
        <button type="button" className="fname" onClick={() => onOpen(item)} title="افتح عيّنة الخط">
          {item.name}
        </button>
        <span className={cx('tag', item.custom && 'tag--mine')}>
          {item.custom ? 'خطك' : CAT_LABEL[item.category] || item.category}
        </span>
      </div>

      <button type="button" className="specimen" onClick={() => onOpen(item)} aria-label={`عيّنة ${item.name}`}>
        <span className="s1" dir={item.script === 'arabic' ? 'rtl' : 'ltr'} style={{ fontSize: `${size}px` }}>
          {text || (item.script === 'arabic' ? 'التصميم الجيد يُرى قبل أن يُقرأ' : 'The quick brown fox')}
        </span>
        <span className="s2" dir={item.script === 'arabic' ? 'rtl' : 'ltr'} style={{ fontSize: `${Math.max(14, size * 0.36)}px` }}>
          {text || (item.script === 'arabic' ? 'التصميم الجيد يُرى قبل أن يُقرأ' : 'The quick brown fox')}
        </span>
      </button>

      <div className="card-bot">
        <div className="weights">
          {item.weights.slice(0, 6).map((w) => (
            <button
              key={w}
              type="button"
              className={cx('w', w === weight && 'is-on')}
              onClick={() => setLocalWeight(w)}
            >
              {w}
            </button>
          ))}
        </div>
        <div className="acts">
          <button
            type="button"
            className={cx('act', isFav && 'is-on')}
            title={isFav ? 'شيل من المفضلة' : 'ضيف للمفضلة'}
            onClick={() => toggleFavorite(item.id)}
          >
            <IconHeart />
          </button>
          <button
            type="button"
            className="act"
            title="نسخ كود الخط"
            onClick={async () => {
              const fam = FONTS.find((f) => f.id === item.id);
              const code = fam ? cssSnippet(fam, weight) : `font-family: "${item.name}";`;
              toast((await copyText(code)) ? 'اتنسخ كود الخط' : 'مش قادر أنسخ', 'ok');
            }}
          >
            <IconCopy />
          </button>
          <button
            type="button"
            className="act"
            title="شيله من الشبكة (يرجع من الحقيبة)"
            onClick={() => {
              toggleHidden(item.id);
              toast(`اتشال ${item.name} من الشبكة — تقدر ترجّعه من الحقيبة`);
            }}
          >
            <IconEyeOff />
          </button>
        </div>
      </div>
    </article>
  );
}
