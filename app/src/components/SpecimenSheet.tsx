import { useEffect, useState } from 'react';
import { FONTS } from '../data/fonts';
import { cssSnippet, customSnippet, nearest } from '../lib/fontload';
import { getFontFile } from '../lib/idb';
import { downloadFontFile, licenseInfo, providerPage } from '../lib/download';
import { loadItem } from '../lib/loadItem';
import type { FontItem } from '../lib/types';
import { copyText, cx, downloadFile, formatBytes } from '../lib/util';
import { useStore } from '../state/store';
import { IconCopy, IconDownload, IconEyeOff, IconHeart, IconTrash } from './Icons';
import { Modal } from './Modal';

const AR_GLYPHS = 'أ ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي ء ة ى';
const LA_GLYPHS = 'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z a b c d e f g h i j k l m n o p q r s t u v w x y z 0 1 2 3 4 5 6 7 8 9';

interface Props {
  item: FontItem | null;
  onClose: () => void;
}

export function SpecimenSheet({ item, onClose }: Props) {
  const { state, toggleFavorite, toggleHidden, removeCustomFont, patchProject, toast } = useStore();
  const [weight, setWeight] = useState<number>(400);
  const [size, setSize] = useState(64);

  useEffect(() => {
    if (!item) return;
    const initial = state.lab.weight === 'auto' ? nearest(item.weights, 400) : nearest(item.weights, state.lab.weight);
    setWeight(initial);
  }, [item, state.lab.weight]);

  useEffect(() => {
    if (!item) return;
    void loadItem(item, [weight]);
  }, [item, weight]);

  if (!item) return null;

  const sample = item.script === 'arabic' ? state.lab.ar : state.lab.la;
  const isFav = state.favorites.includes(item.id);
  const family = FONTS.find((f) => f.id === item.id);

  const copyCss = async () => {
    const code = family
      ? cssSnippet(family, weight)
      : customSnippet(
          { ...item, weight, format: 'woff2', fileName: item.name, sizeBytes: 0, addedAt: 0 },
          item.name.replace(/\s+/g, '-').toLowerCase() + '.woff2',
        );
    toast((await copyText(code)) ? 'اتنسخ كود الخط' : 'مش قادر أنسخ', 'ok');
  };

  const download = async () => {
    const custom = state.custom.find((c) => c.id === item.id);
    if (!custom) return;
    const data = await getFontFile(custom.id);
    if (!data) {
      toast('ملف الخط مش موجود في المتصفح', 'warn');
      return;
    }
    downloadFile(custom.fileName, new Blob([data]), 'font/woff2');
  };

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title={item.name}
      subtitle={
        item.custom
          ? `خطك · ${state.custom.find((c) => c.id === item.id)?.fileName || ''}`
          : `${item.designers} · ${item.source === 'google' ? 'Google Fonts' : 'Fontshare'}`
      }
      size="wide"
      footer={
        <>
          {licenseInfo(item).allowsFile ? (
            <button
              type="button"
              className="btn btn--primary"
              onClick={async () => {
                const res = await downloadFontFile(item, weight);
                toast(res.message, res.ok ? 'ok' : 'warn');
              }}
            >
              <IconDownload /> نزّل الخط ({weight})
            </button>
          ) : (
            <a className="btn btn--primary" href={providerPage(item)} target="_blank" rel="noreferrer">
              <IconDownload /> نزّل من Fontshare
            </a>
          )}
          <button type="button" className="btn btn--ghost" onClick={copyCss}>
            <IconCopy /> نسخ الكود
          </button>
          {item.custom ? (
            <>
              <button type="button" className="btn btn--ghost" onClick={download}>
                <IconDownload /> تنزيل الملف
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  removeCustomFont(item.id);
                  toast(`اتحذف ${item.name}`);
                  onClose();
                }}
              >
                <IconTrash /> حذف من الحقيبة
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                toggleHidden(item.id);
                toast(`اتشال ${item.name} من الشبكة`);
                onClose();
              }}
            >
              <IconEyeOff /> شيله من الشبكة
            </button>
          )}
          <button type="button" className={cx('btn', isFav ? 'btn--primary' : 'btn--ghost')} onClick={() => toggleFavorite(item.id)}>
            <IconHeart /> {isFav ? 'في المفضلة' : 'ضيف للمفضلة'}
          </button>
        </>
      }
    >
      <div className="spec-toolbar">
        <div className="weights">
          {item.weights.map((w) => (
            <button key={w} type="button" className={cx('w', w === weight && 'is-on')} onClick={() => setWeight(w)}>
              {w}
            </button>
          ))}
        </div>
        <label className="slider">
          <span>{size}px</span>
          <input type="range" min={24} max={140} value={size} onChange={(e) => setSize(Number(e.target.value))} />
        </label>
      </div>

      <div className="spec-stage" style={{ fontFamily: `"${item.family}"`, fontWeight: weight }} dir={item.script === 'arabic' ? 'rtl' : 'ltr'}>
        <p className="spec-line" style={{ fontSize: `${size}px` }}>
          {sample}
        </p>
        <p className="spec-line spec-line--mid" style={{ fontSize: `${Math.round(size * 0.55)}px` }}>
          {sample}
        </p>
        <p className="spec-line spec-line--small" style={{ fontSize: `${Math.round(size * 0.3)}px` }}>
          {sample}
        </p>
      </div>

      <div className="spec-glyphs" style={{ fontFamily: `"${item.family}"`, fontWeight: weight }}>
        {item.script === 'arabic' ? AR_GLYPHS : LA_GLYPHS}
      </div>

      <div className="spec-actions">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            patchProject({ headingId: item.id });
            toast(`${item.name} بقى خط العناوين في المشروع`);
          }}
        >
          خلّيه خط العناوين
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            patchProject({ bodyId: item.id });
            toast(`${item.name} بقى خط النصوص في المشروع`);
          }}
        >
          خلّيه خط النصوص
        </button>
        {item.custom ? (
          <span className="spec-note">
            {formatBytes(state.custom.find((c) => c.id === item.id)?.sizeBytes || 0)} · محفوظ في متصفحك
          </span>
        ) : (
          <span className={cx('spec-note', 'license', !licenseInfo(item).allowsFile && 'license--warn')}>
            <b>{licenseInfo(item).label}</b> · {licenseInfo(item).note}
          </span>
        )}
      </div>
    </Modal>
  );
}
