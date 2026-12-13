import { ArrowRight, Check, Sparkles, Zap } from 'lucide-react';
import { getTranslations } from '../i18n';
import { LanguageCode, TempUpgradeOption } from '../types/game';
import { SciFiStatIcon, SciFiTempUpgradeIcon } from './SciFiIcons';

interface TempUpgradeModalProps {
  language: LanguageCode;
  options: TempUpgradeOption[];
  onSelect: (option: TempUpgradeOption) => void;
}

function getUpgradeBadges(opt: TempUpgradeOption) {
  const badges: Array<{ stat: Parameters<typeof SciFiStatIcon>[0]['stat']; value: string }> = [];
  if (opt.healPct) badges.push({ stat: 'health', value: `+${Math.round(opt.healPct * 100)}%` });
  if (opt.modifiers.maxHealth) badges.push({ stat: 'health', value: `+${opt.modifiers.maxHealth}` });
  if (opt.modifiers.attackDamagePct) badges.push({ stat: 'damage', value: `+${Math.round(opt.modifiers.attackDamagePct * 100)}%` });
  if (opt.modifiers.fireRatePct) badges.push({ stat: 'fireRate', value: `+${Math.round(opt.modifiers.fireRatePct * 100)}%` });
  if (opt.modifiers.reloadSpeedPct) badges.push({ stat: 'reload', value: `+${Math.round(opt.modifiers.reloadSpeedPct * 100)}%` });
  if (opt.modifiers.magazineBonus) badges.push({ stat: 'magazine', value: `+${opt.modifiers.magazineBonus}` });
  if (opt.modifiers.movementSpeedPct) badges.push({ stat: 'moveSpeed', value: `+${Math.round(opt.modifiers.movementSpeedPct * 100)}%` });
  if (opt.modifiers.accuracyBonus) badges.push({ stat: 'accuracy', value: `+${Math.round(opt.modifiers.accuracyBonus * 100)}%` });
  if (opt.modifiers.armor) badges.push({ stat: 'armor', value: `+${opt.modifiers.armor}` });
  if (opt.modifiers.damageReduction) badges.push({ stat: 'defensePower', value: `+${Math.round(opt.modifiers.damageReduction * 100)}%` });
  if (opt.modifiers.critChanceBonus) badges.push({ stat: 'crit', value: `+${Math.round(opt.modifiers.critChanceBonus * 100)}%` });
  return badges;
}

export function TempUpgradeModal({ language, options, onSelect }: TempUpgradeModalProps) {
  const t = getTranslations(language);

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-40 bg-[#05070b]/86 flex items-center justify-center p-2 sm:p-4 safe-area-overlay">
      <div className="w-full max-w-2xl max-h-[94dvh] overflow-y-auto tactical-scroll scifi-panel border-2 border-slate-600/65 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
          <div className="flex items-center gap-2.5 text-amber-400">
            <Zap className="w-6 h-6 shrink-0" />
            <Sparkles className="w-5 h-5 text-sky-400 shrink-0" />
          </div>
          <div className="flex items-center gap-1.5 text-xs font-mono-num text-emerald-400 font-bold" dir="ltr">
            <span>×3</span>
            <ArrowRight className="w-4 h-4" />
            <span>1</span>
          </div>
        </div>

        <div className="grid grid-cols-1 min-[560px]:grid-cols-3 gap-3">
          {options.map((opt) => {
            const loc = t.catalog.tempUpgrades[opt.id];
            const badges = getUpgradeBadges(opt);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt)}
                aria-label={loc?.title ?? opt.title}
                className="min-h-[124px] p-4 rounded-xl scifi-card hover:bg-[#18202c] border-2 border-slate-600/60 hover:border-amber-400 transition-colors flex flex-col items-center justify-between gap-3 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-[#0b0e14] border border-slate-600/70 flex items-center justify-center">
                  <SciFiTempUpgradeIcon id={opt.id} className="w-6 h-6" />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 font-mono-num" dir="ltr">
                  {badges.map((b, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-700/70 text-xs font-bold text-slate-100 flex items-center gap-1"
                    >
                      <SciFiStatIcon stat={b.stat} className="w-3.5 h-3.5 shrink-0" />
                      <span>{b.value}</span>
                    </span>
                  ))}
                </div>

                <div className="w-full pt-2 border-t border-slate-700/50 flex items-center justify-center text-emerald-400">
                  <Check className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
