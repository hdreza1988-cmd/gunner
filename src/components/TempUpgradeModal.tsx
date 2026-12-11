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
    <div dir={t.meta.dir} className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-3 sm:p-4 safe-area-overlay">
      <div className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto tactical-scroll bg-[#14191F] border border-stone-700 rounded-md p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div>
            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-stone-100">
              {t.checkpoint.title}
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">{t.checkpoint.subtitle}</p>
          </div>
          <Zap className="w-6 h-6 text-amber-400 shrink-0" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {options.map((opt) => {
            const loc = t.catalog.tempUpgrades[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt)}
                className="text-start p-3.5 sm:p-4 rounded-md bg-[#0B0E11] hover:bg-stone-900 border border-stone-700/80 hover:border-amber-500 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="text-sm sm:text-base font-semibold text-amber-400">{loc?.title ?? opt.title}</div>
                  <p className="text-xs text-stone-300 leading-relaxed">{loc?.desc ?? opt.description}</p>
                </div>
                <div className="text-xs font-semibold text-stone-100 pt-2 border-t border-stone-800">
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
