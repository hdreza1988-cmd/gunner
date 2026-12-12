import { Zap } from 'lucide-react';
import { getTranslations } from '../i18n';
import { LanguageCode, TempUpgradeOption } from '../types/game';

interface TempUpgradeModalProps {
  language: LanguageCode;
  options: TempUpgradeOption[];
  onSelect: (option: TempUpgradeOption) => void;
}

export function TempUpgradeModal({ language, options, onSelect }: TempUpgradeModalProps) {
  const t = getTranslations(language);

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-40 bg-[#050a14]/82 flex items-center justify-center p-3 sm:p-4 safe-area-overlay">
      <div className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto tactical-scroll bg-[#101d36] border-2 border-cyan-500/55 rounded-xl p-4 sm:p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b-2 border-cyan-500/25 pb-3">
          <div>
            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-cyan-300">
              {t.checkpoint.title}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">{t.checkpoint.subtitle}</p>
          </div>
          <Zap className="w-6 h-6 text-emerald-400 shrink-0" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {options.map((opt) => {
            const loc = t.catalog.tempUpgrades[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt)}
                className="text-start p-3.5 sm:p-4 rounded-xl bg-[#091326] hover:bg-[#16284a] border-2 border-cyan-500/40 hover:border-cyan-400 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="text-sm sm:text-base font-bold text-cyan-300">{loc?.title ?? opt.title}</div>
                  <p className="text-xs text-slate-200 leading-relaxed">{loc?.desc ?? opt.description}</p>
                </div>
                <div className="text-xs font-bold text-emerald-300 pt-2 border-t border-cyan-500/20">
                  {t.checkpoint.selectBtn}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
