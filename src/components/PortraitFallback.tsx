import { Maximize2, RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getTranslations } from '../i18n';
import { isMobileLikeViewport, isPortraitViewport, tryLockLandscape } from '../systems/orientation';
import { LanguageCode } from '../types/game';

interface PortraitFallbackProps {
  language: LanguageCode;
}

export function PortraitFallback({ language }: PortraitFallbackProps) {
  const [isPortrait, setIsPortrait] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [lockAttemptedMsg, setLockAttemptedMsg] = useState(false);
  const t = getTranslations(language);

  useEffect(() => {
    const check = () => {
      const mobile = isMobileLikeViewport();
      const portrait = isPortraitViewport();
      setIsPortrait(mobile && portrait);
      if (!portrait) {
        setDismissed(false);
        setLockAttemptedMsg(false);
      }
    };

    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    window.visualViewport?.addEventListener('resize', check);

    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
      window.visualViewport?.removeEventListener('resize', check);
    };
  }, []);

  // Attempt automatic orientation lock once on mobile when first mounted
  useEffect(() => {
    if (isMobileLikeViewport()) {
      tryLockLandscape().catch(() => {});
    }
  }, []);

  if (!isPortrait || dismissed) return null;

  const handleLockClick = async () => {
    const status = await tryLockLandscape();
    if (status !== 'locked') {
      setLockAttemptedMsg(true);
    }
  };

  return (
    <div
      dir={t.meta.dir}
      className="fixed inset-0 z-[100] bg-[#0B0E11]/96 overflow-y-auto flex items-center justify-center p-5 safe-area-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t.orientation.title}
    >
      <div className="w-full max-w-sm bg-[#14191F] border border-amber-500/70 rounded-md p-6 text-center space-y-4 shadow-2xl my-auto">
        <div className="w-14 h-14 mx-auto rounded-full bg-amber-500/15 border border-amber-500/60 flex items-center justify-center text-amber-400">
          <RotateCw className="w-7 h-7 animate-pulse" />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-bold text-stone-100">{t.orientation.title}</h2>
          <p className="text-xs text-stone-300 leading-relaxed">{t.orientation.subtitle}</p>
        </div>

        <p
          className={`text-[11px] leading-relaxed bg-[#0B0E11] border rounded p-3 transition-colors ${
            lockAttemptedMsg ? 'border-amber-500/80 text-amber-300 font-medium' : 'border-stone-800 text-stone-400'
          }`}
        >
          {t.orientation.browserNote}
        </p>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleLockClick}
            className="w-full py-2.5 px-4 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
            <span>{t.orientation.lockLandscapeBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="w-full py-2 px-4 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium cursor-pointer"
          >
            {t.orientation.continueAnywayBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
