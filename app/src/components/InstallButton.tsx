import { useEffect, useState } from 'react';
import { canInstall, isIos, isStandalone, promptInstall } from '../lib/install';
import { useStore } from '../state/store';
import { IconInstall } from './Icons';

export function InstallButton({ compact = false }: { compact?: boolean }) {
  const { toast, setInstallDismissed } = useStore();
  const [available, setAvailable] = useState(canInstall());
  const [done, setDone] = useState(isStandalone());

  useEffect(() => {
    const refresh = () => setAvailable(canInstall());
    const installed = () => {
      setDone(true);
      setAvailable(false);
    };
    window.addEventListener('fl:installable', refresh);
    window.addEventListener('fl:installed', installed);
    return () => {
      window.removeEventListener('fl:installable', refresh);
      window.removeEventListener('fl:installed', installed);
    };
  }, []);

  if (done) {
    return <span className="install-badge">التطبيق مثبّت على جهازك</span>;
  }

  if (!available) {
    if (isIos()) {
      return (
        <p className="install-hint">
          للتثبيت على الآيفون: زر المشاركة <strong>ثم</strong> «إضافة إلى الشاشة الرئيسية».
        </p>
      );
    }
    return (
      <p className="install-hint">
        التثبيت مش متاح من المتصفح ده. من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت»، والموقع
        هيتفتح بعدها كتطبيق.
      </p>
    );
  }

  return (
    <button
      type="button"
      className={compact ? 'btn btn--ghost btn--sm' : 'btn btn--primary btn--block'}
      onClick={async () => {
        const result = await promptInstall();
        if (result === 'accepted') {
          setDone(true);
          toast('اتثبّت التطبيق');
        } else if (result === 'unavailable') {
          toast('التثبيت مش متاح من المتصفح ده — استخدم قائمة المتصفح «تثبيت»', 'warn');
        } else {
          setInstallDismissed(true);
        }
      }}
    >
      <IconInstall /> ثبّت التطبيق
    </button>
  );
}
