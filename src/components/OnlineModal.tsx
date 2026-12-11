import { CloudOff, ShieldCheck, Trophy, X } from 'lucide-react';
import { WEAPONS_CATALOG } from '../data/weapons';
import { getTranslations } from '../i18n';
import { computePlayerStats } from '../systems/statCalculator';
import { SaveData } from '../types/game';

interface OnlineModalProps {
  save: SaveData;
  onClose: () => void;
}

export function OnlineModal({ save, onClose }: OnlineModalProps) {
  const t = getTranslations(save.settings.language);
  const stats = computePlayerStats(save);
  const weapon = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
  const weaponName = t.catalog.weapons[weapon.id]?.name ?? weapon.name;
  const activeSetText =
    stats.activeSets.length > 0
      ? stats.activeSets.map((s) => `${t.catalog.sets[s.setId].name} (${s.count}/5)`).join(' · ')
      : t.catalog.sets.freelance.name;

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      <div className="w-full max-w-4xl max-h-[90dvh] bg-[#14191F] border border-stone-700 rounded-md flex flex-col overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-stone-800 flex items-center justify-between shrink-0">
          <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-stone-100">{t.records.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto tactical-scroll p-4 sm:p-5 space-y-5 text-xs">
          {/* Operator Profile Summary */}
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src="/src/assets/images/operator_portrait_1796998171525.jpg"
                alt="Operator Avatar"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded object-cover border border-stone-700 shrink-0"
              />
              <div>
                <div className="text-lg font-bold text-stone-100">{save.callsign}</div>
                <div className="text-stone-400 font-mono-num">
                  ID {save.playerId} <span aria-hidden="true">·</span> {t.records.highestStage} {save.highestCompletedStage}
                </div>
                <div className="text-amber-400 mt-1">
                  {t.title.weaponLabel}: {weaponName} ({t.common.power} {stats.weaponPower}) · {activeSetText}
                </div>
              </div>
            </div>

            <div className="text-end font-mono-num">
              <div className="text-stone-400 font-sans">{t.records.compScore}</div>
              <div className="text-2xl font-bold text-emerald-400">{save.competitiveScore.toLocaleString()}</div>
            </div>
          </div>

          {/* Verified Local Career Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
              <div className="text-stone-400">{t.records.equipPower}</div>
              <div className="text-lg font-mono-num font-bold text-stone-100 mt-1">{stats.equipmentPower}</div>
            </div>
            <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
              <div className="text-stone-400">{t.records.totalKills}</div>
              <div className="text-lg font-mono-num font-bold text-stone-100 mt-1">{save.records.totalKills.toLocaleString()}</div>
            </div>
            <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
              <div className="text-stone-400">{t.records.bossesDefeated}</div>
              <div className="text-lg font-mono-num font-bold text-amber-400 mt-1">{save.records.totalBossesDefeated}</div>
            </div>
            <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
              <div className="text-stone-400">{t.records.ruinsOpened}</div>
              <div className="text-lg font-mono-num font-bold text-sky-400 mt-1">{save.openedRuins.length}</div>
            </div>
          </div>

          {/* Stage Records */}
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
            <div className="flex items-center gap-2 font-bold text-stone-100">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>{t.records.stageRecordsTitle}</span>
            </div>
            {Object.keys(save.records.bestStageScore).length === 0 ? (
              <p className="text-stone-500">{t.records.noRecordsYet}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(save.records.bestStageScore).map(([stage, score]) => {
                  const sec = save.records.fastestStageClearSec[Number(stage)] ?? 0;
                  return (
                    <div key={stage} className="bg-[#14191F] border border-stone-800 rounded px-3 py-2 flex justify-between font-mono-num">
                      <span className="text-stone-200 font-sans">
                        {t.hud.stage} {stage}
                      </span>
                      <span className="text-emerald-400" dir="ltr">
                        {score.toLocaleString()} · {String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Firebase / Cloud Sync Status (Honest Reporting, Zero Fake Data) */}
          <div className="bg-[#0B0E11] border border-stone-700 rounded p-4 space-y-2">
            <div className="flex items-center gap-2 text-amber-400 font-bold">
              <CloudOff className="w-4 h-4 shrink-0" />
              <span>{t.records.cloudTitle}</span>
            </div>
            <p className="text-stone-300 leading-relaxed">{t.records.cloudDesc}</p>
            <div className="flex items-center gap-2 text-stone-400 pt-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {t.records.setsSupported}: {t.catalog.sets.assault.name} · {t.catalog.sets.recon.name} · {t.catalog.sets.heavy.name}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
