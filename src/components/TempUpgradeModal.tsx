import { Zap } from 'lucide-react';
import { TempUpgradeOption } from '../types/game';

interface TempUpgradeModalProps {
  options: TempUpgradeOption[];
  onSelect: (option: TempUpgradeOption) => void;
}

export function TempUpgradeModal({ options, onSelect }: TempUpgradeModalProps) {
  return (
    <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#14191F] border border-stone-700 rounded-md p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-stone-100">
              FIELD CHECKPOINT UPGRADE
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Select one tactical enhancement for the remainder of this stage.
            </p>
          </div>
          <Zap className="w-6 h-6 text-amber-400" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt)}
              className="text-left p-4 rounded-md bg-[#0B0E11] hover:bg-stone-900 border border-stone-700/80 hover:border-amber-500 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-2">
                <div className="text-base font-semibold text-amber-400">{opt.title}</div>
                <p className="text-xs text-stone-300 leading-relaxed">{opt.description}</p>
              </div>
              <div className="text-xs font-semibold text-stone-100 pt-2 border-t border-stone-800">
                Select Enhancement
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
