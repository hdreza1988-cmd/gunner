import { Check, Maximize2, RotateCw, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getTranslations } from '../i18n';
import { tryEnterImmersiveFullscreen, isMobileLikeViewport, isPortraitViewport, tryLockLandscape } from '../systems/orientation';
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

  useEffect(() => {
    if (isMobileLikeViewport()) {
      tryLockLandscape().catch(() => {});
    }
  }, []);

  if (!isPortrait || dismissed) return null;

  const handleLockClick = async () => {
    const status = await tryEnterImmersiveFullscreen();
    if (status !== 'locked') {
      setLockAttemptedMsg(true);
    }
  };

  return (
    <div
      dir={t.meta.dir}
      className="fixed inset-0 z-[100] bg-[#06080c]/96 overflow-y-auto flex items-center justify-center p-5 safe-area-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t.orientation.title}
    >
      <div className="w-full max-w-xs scifi-panel border-2 border-slate-600/65 rounded-xl p-6 text-center space-y-5 shadow-2xl my-auto">
        <div className="flex items-center justify-center gap-3">
          <div className="w-12 h-16 rounded-lg border-2 border-slate-600/70 bg-[#0b0e14] flex items-center justify-center text-slate-400">
            <Smartphone className="w-6 h-6" />
          </div>
          <RotateCw
            className={`w-7 h-7 ${lockAttemptedMsg ? 'text-amber-400' : 'text-sky-400'} animate-pulse`}
          />
          <div className="w-16 h-12 rounded-lg border-2 border-sky-400/75 bg-[#0b0e14] flex items-center justify-center text-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.2)]">
            <Smartphone className="w-6 h-6 rotate-90" />
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleLockClick}
            aria-label={t.orientation.lockLandscapeBtn}
            className="flex-1 min-h-[48px] py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#451a03] flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={t.orientation.continueAnywayBtn}
            className="min-w-[56px] min-h-[48px] py-3 px-4 rounded-xl bg-[#0e131b] hover:bg-[#1a2230] border-2 border-slate-600/60 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <Check className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
