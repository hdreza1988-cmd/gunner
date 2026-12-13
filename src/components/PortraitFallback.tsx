import { Maximize2, RotateCw } from 'lucide-react';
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

  // Attempt automatic orientation lock once on mobile when first mounted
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
      className="fixed inset-0 z-[100] bg-[#091326]/96 overflow-y-auto flex items-center justify-center p-5 safe-area-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t.orientation.title}
    >
      <div className="w-full max-w-sm bg-[#101d36] border-2 border-cyan-400/75 rounded-xl p-6 text-center space-y-4 shadow-2xl my-auto">
        <div className="w-14 h-14 mx-auto rounded-full bg-cyan-500/15 border-2 border-cyan-400/60 flex items-center justify-center text-cyan-300">
          <RotateCw className="w-7 h-7 animate-pulse" />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-bold text-slate-100">{t.orientation.title}</h2>
          <p className="text-xs text-slate-300 leading-relaxed">{t.orientation.subtitle}</p>
        </div>

        <p
          className={`text-[11px] leading-relaxed bg-[#091326] border-2 rounded-lg p-3 transition-colors ${
            lockAttemptedMsg ? 'border-cyan-400/80 text-cyan-200 font-medium' : 'border-cyan-500/30 text-slate-300'
          }`}
        >
          {t.orientation.browserNote}
        </p>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleLockClick}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#083344] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
            <span>{t.orientation.lockLandscapeBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="w-full min-h-[44px] py-2 px-4 rounded-xl bg-[#091326] hover:bg-[#16284a] border border-cyan-500/35 text-slate-200 text-xs font-medium cursor-pointer"
          >
            {t.orientation.continueAnywayBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
