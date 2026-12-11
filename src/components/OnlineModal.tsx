import { CloudOff, ShieldCheck, Trophy, X } from 'lucide-react';
import { EQUIPMENT_SETS } from '../data/equipment';
import { WEAPONS_CATALOG } from '../data/weapons';
import { computePlayerStats } from '../systems/statCalculator';
import { SaveData } from '../types/game';

interface OnlineModalProps {
  save: SaveData;
  onClose: () => void;
}

export function OnlineModal({ save, onClose }: OnlineModalProps) {
  const stats = computePlayerStats(save);
  const weapon = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
  const activeSetText =
    stats.activeSets.length > 0 ? stats.activeSets.map((s) => `${s.name} (${s.count}/5)`).join(' · ') : 'Mixed / Standard Issue';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[88vh] bg-[#14191F] border border-stone-700 rounded-md flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-800 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold tracking-wide text-stone-100">OPERATOR PROFILE & RECORDS</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
            aria-label="Close Records"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto tactical-scroll p-5 space-y-5 text-xs">
          {/* Operator Profile Summary */}
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src="/src/assets/images/operator_portrait_1796998171525.jpg"
                alt="Operator Avatar"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded object-cover border border-stone-700"
              />
              <div>
                <div className="text-lg font-bold text-stone-100">{save.callsign}</div>
                <div className="text-stone-400 font-mono-num">
                  ID {save.playerId} <span aria-hidden="true">·</span> Highest Stage {save.highestCompletedStage}
                </div>
                <div className="text-amber-400 mt-1">
                  Weapon: {weapon.name} (PWR {stats.weaponPower}) · {activeSetText}
                </div>
              </div>
            </div>

            <div className="text-right font-mono-num">
              <div className="text-stone-400">COMPETITIVE SCORE</div>
              <div className="text-2xl font-bold text-emerald-400">{save.competitiveScore.toLocaleString()}</div>
            </div>
          </div>

          {/* Verified Local Career Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
              <div className="text-stone-400">Equipment Power</div>
              <div className="text-lg font-mono-num font-bold text-stone-100 mt-1">{stats.equipmentPower}</div>
            </div>
            <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
              <div className="text-stone-400">Total Eliminations</div>
              <div className="text-lg font-mono-num font-bold text-stone-100 mt-1">{save.records.totalKills.toLocaleString()}</div>
            </div>
            <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
              <div className="text-stone-400">Bosses Defeated</div>
              <div className="text-lg font-mono-num font-bold text-amber-400 mt-1">{save.records.totalBossesDefeated}</div>
            </div>
            <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
              <div className="text-stone-400">Hidden Ruins Opened</div>
              <div className="text-lg font-mono-num font-bold text-sky-400 mt-1">{save.openedRuins.length}</div>
            </div>
          </div>

          {/* Stage Records */}
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
            <div className="flex items-center gap-2 font-bold text-stone-100">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Personal Stage Records (IndexedDB Persisted)</span>
            </div>
            {Object.keys(save.records.bestStageScore).length === 0 ? (
              <p className="text-stone-500">Complete a timed stage to record verified completion times and competitive stage scores.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(save.records.bestStageScore).map(([stage, score]) => {
                  const sec = save.records.fastestStageClearSec[Number(stage)] ?? 0;
                  return (
                    <div key={stage} className="bg-[#14191F] border border-stone-800 rounded px-3 py-2 flex justify-between font-mono-num">
                      <span className="text-stone-200">Stage {stage}</span>
                      <span className="text-emerald-400">
                        {score.toLocaleString()} pts · {Math.floor(sec / 60)}m {String(sec % 60).padStart(2, '0')}s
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
              <CloudOff className="w-4 h-4" />
              <span>Cloud Save & Global Leaderboards — Local Mode Active</span>
            </div>
            <p className="text-stone-300 leading-relaxed">
              Your progression, inventory, ruins, missions, and settings are currently persisted locally in <strong>IndexedDB</strong>.
              Firebase Authentication (Google Sign-In), Cloud Firestore cross-device sync, and Global Leaderboards (Overall Score, Best Equipment, Best Weapons, Highest Stage) are scheduled for online provisioning—no simulated accounts or fake leaderboard entries are shown.
            </p>
            <div className="flex items-center gap-2 text-stone-400 pt-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Active Equipment Sets Supported: {Object.values(EQUIPMENT_SETS).filter((s) => s.id !== 'freelance').map((s) => s.name).join(' · ')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
