import { Check, CheckCircle2, Crosshair, KeyRound, Layers, Package, Shield, ShoppingCart, Sparkles, X, Zap } from 'lucide-react';
import { useState } from 'react';
import { EQUIPMENT_TEMPLATES, RARITY_COLORS } from '../data/equipment';
import { STORE_PACKAGES, StorePackage } from '../data/packages';
import { WEAPON_LIST } from '../data/weapons';
import { getTranslations } from '../i18n';
import { EquipmentItem, KeyType, Rarity, SaveData, StatModifiers } from '../types/game';
import {
  SciFiCoinIcon,
  SciFiGemIcon,
  SciFiKeyIcon,
  SciFiMaterialsIcon,
  SciFiSetBadgeIcon,
  SciFiSlotIcon,
  SciFiStatIcon,
  SciFiWeaponArt,
  StatIconKind,
} from './SciFiIcons';

interface StoreModalProps {
  save: SaveData;
  onClose?: () => void;
  embedded?: boolean;
  onBuyWeapon: (weaponId: string) => void;
  onBuyEquipment: (templateId: string) => void;
  onBuyPackage: (pkg: StorePackage) => { summary: string; items: EquipmentItem[] } | null;
  onBuyKey: (keyType: KeyType, gemCost: number) => void;
}

function oddsColorFromLabel(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('mythic')) return RARITY_COLORS.Mythic;
  if (lower.includes('legendary')) return RARITY_COLORS.Legendary;
  if (lower.includes('epic')) return RARITY_COLORS.Epic;
  if (lower.includes('rare')) return RARITY_COLORS.Rare;
  if (lower.includes('uncommon')) return RARITY_COLORS.Uncommon;
  return '#F59E0B';
}

function getEquipStatList(mods: StatModifiers): Array<{ stat: StatIconKind; text: string }> {
  const list: Array<{ stat: StatIconKind; text: string }> = [];
  if (mods.armor) list.push({ stat: 'armor', text: `+${mods.armor}` });
  if (mods.maxHealth) list.push({ stat: 'health', text: `+${mods.maxHealth}` });
  if (mods.attackDamagePct) list.push({ stat: 'damage', text: `+${Math.round(mods.attackDamagePct * 100)}%` });
  if (mods.fireRatePct) list.push({ stat: 'fireRate', text: `+${Math.round(mods.fireRatePct * 100)}%` });
  if (mods.movementSpeedPct) list.push({ stat: 'moveSpeed', text: `+${Math.round(mods.movementSpeedPct * 100)}%` });
  if (mods.reloadSpeedPct) list.push({ stat: 'reload', text: `+${Math.round(mods.reloadSpeedPct * 100)}%` });
  if (mods.accuracyBonus) list.push({ stat: 'accuracy', text: `+${Math.round(mods.accuracyBonus * 100)}%` });
  if (mods.critChanceBonus) list.push({ stat: 'crit', text: `+${Math.round(mods.critChanceBonus * 100)}%` });
  if (mods.damageReduction) list.push({ stat: 'defensePower', text: `+${Math.round(mods.damageReduction * 100)}%` });
  return list.slice(0, 3);
}

function PackageLeadIcon({ rewardType }: { rewardType: StorePackage['rewardType'] }) {
  if (rewardType === 'weapon_crate') return <Crosshair className="w-5 h-5 text-sky-400" />;
  if (rewardType === 'equipment_crate') return <Shield className="w-5 h-5 text-emerald-400" />;
  if (rewardType === 'elite_crate') return <Sparkles className="w-5 h-5 text-amber-400" />;
  if (rewardType === 'coins') return <SciFiCoinIcon className="w-5 h-5" />;
  if (rewardType === 'special_crate') return <SciFiKeyIcon keyType="classified" className="w-5 h-5" />;
  return <Layers className="w-5 h-5 text-amber-300" />;
}

export function StoreModal({
  save,
  onClose,
  embedded = false,
  onBuyWeapon,
  onBuyEquipment,
  onBuyPackage,
  onBuyKey,
}: StoreModalProps) {
  const [section, setSection] = useState<'packages' | 'weapons' | 'equipment' | 'special'>('packages');
  const [lastOpenResult, setLastOpenResult] = useState<{ summary: string; items: EquipmentItem[] } | null>(null);

  const t = getTranslations(save.settings.language);
  const storeWeapons = WEAPON_LIST.filter((w) => !w.ruinExclusive || w.purchaseCostGems);
  const storeEquipment = EQUIPMENT_TEMPLATES.filter((e) => !e.ruinExclusive && e.purchaseCostCoins > 0);

  const panelContent = (
    <div
      dir={t.meta.dir}
      className={
        embedded
          ? 'w-full h-full scifi-panel border-2 border-slate-600/60 rounded-xl flex flex-col overflow-hidden'
          : 'w-full max-w-6xl h-[94dvh] scifi-panel border-2 border-slate-600/65 rounded-xl flex flex-col overflow-hidden'
      }
    >
      {/* Header */}
      <div className="px-3 sm:px-5 py-2 sm:py-3 border-b border-slate-700/60 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0b0e14] border border-amber-400/50 flex items-center justify-center text-amber-400">
            <ShoppingCart className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-3 text-xs font-mono-num" dir="ltr">
            <span className="flex items-center gap-1 text-amber-300 font-bold">
              <SciFiCoinIcon className="w-4 h-4" />
              {save.coins.toLocaleString()}
            </span>
            <span className="flex items-center gap-1 text-sky-300 font-bold">
              <SciFiGemIcon className="w-4 h-4" />
              {save.gems.toLocaleString()}
            </span>
          </div>
        </div>
        {onClose && !embedded && (
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Section Icon Tabs */}
      <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#090c11] border-b border-slate-700/60 flex items-center gap-1.5 sm:gap-2 overflow-x-auto shrink-0">
        {(
          [
            { id: 'packages', label: t.store.tabPackages, icon: Package },
            { id: 'weapons', label: t.store.tabWeapons, icon: Crosshair },
            { id: 'equipment', label: t.store.tabEquipment, icon: Shield },
            { id: 'special', label: t.store.tabSpecial, icon: KeyRound },
          ] as const
        ).map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              aria-label={s.label}
              className={`min-h-[40px] min-w-[54px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center cursor-pointer ${
                section === s.id
                  ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_2px_0_#451a03]'
                  : 'bg-[#121721] text-slate-200 border border-slate-600/50 hover:border-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </div>

      {/* Store Body */}
      <div className="flex-1 overflow-y-auto tactical-scroll p-2.5 sm:p-5 space-y-4">
        {lastOpenResult && (
          <div className="bg-[#0b0e14] border-2 border-emerald-400/80 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <button
                type="button"
                onClick={() => setLastOpenResult(null)}
                aria-label={t.store.dismiss}
                className="p-1 rounded-lg bg-[#121721] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {lastOpenResult.items.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {lastOpenResult.items.map((it) => (
                  <div
                    key={it.instanceId}
                    className="bg-[#121721] border-2 rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs font-mono-num"
                    style={{ borderColor: RARITY_COLORS[it.rarity] }}
                    dir="ltr"
                  >
                    <SciFiSlotIcon slot={it.slot} className="w-4 h-4" color={RARITY_COLORS[it.rarity]} />
                    <SciFiSetBadgeIcon setId={it.setId} className="w-4 h-4" />
                    <span className="flex items-center gap-0.5 font-bold text-slate-100">
                      <Zap className="w-3 h-3 text-sky-400" />
                      {it.powerRating}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === 'packages' && (
          <div className="space-y-4">
            <div className="scifi-card border-2 border-slate-700/60 rounded-xl overflow-hidden flex h-32 sm:h-36">
              <img
                src="/assets/scifi/vfx/armory_crate.png"
                alt=""
                referrerPolicy="no-referrer"
                className="flex-1 min-w-0 h-full object-cover"
              />
              <div className="hidden md:flex w-44 shrink-0 h-full bg-[#0b0e14] items-center justify-center p-3 border-s border-slate-700/60">
                <img
                  src="/assets/scifi/weapons/tactical_case.png"
                  alt=""
                  className="w-28 h-20 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {STORE_PACKAGES.map((pkg) => {
                const canAfford = save.gems >= pkg.gemCost;
                const pLoc = t.catalog.packages[pkg.id];
                const gearCount = pkg.rewardType === 'equipment_crate' ? 2 : pkg.rewardType === 'set_crate' ? 3 : pkg.rewardType === 'coins' ? 0 : 1;
                return (
                  <div
                    key={pkg.id}
                    aria-label={pLoc?.name ?? pkg.name}
                    className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-[#0b0e14] border border-slate-600/60 flex items-center justify-center">
                          <PackageLeadIcon rewardType={pkg.rewardType} />
                        </div>
                        <div className="flex items-center gap-2 text-xs font-mono-num font-bold" dir="ltr">
                          {gearCount > 0 && (
                            <span className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-700 text-emerald-300 flex items-center gap-1">
                              <Shield className="w-3.5 h-3.5" />×{gearCount}
                            </span>
                          )}
                          {pkg.coinAmount && (
                            <span className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-700 text-amber-300 flex items-center gap-1">
                              <SciFiCoinIcon className="w-3.5 h-3.5" />+{pkg.coinAmount.toLocaleString()}
                            </span>
                          )}
                          {pkg.rewardType === 'elite_crate' && (
                            <SciFiKeyIcon keyType="vault" className="w-5 h-5" />
                          )}
                          {pkg.rewardType === 'special_crate' && (
                            <SciFiKeyIcon keyType="classified" className="w-5 h-5" />
                          )}
                          <span className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-700 text-slate-200 flex items-center gap-1">
                            <SciFiMaterialsIcon className="w-3.5 h-3.5" />+{pkg.materialsBonus}
                          </span>
                        </div>
                      </div>

                      {/* Rarity Drop Odds Swatches + Percentages */}
                      <div className="pt-2 border-t border-slate-700/55 flex flex-wrap items-center gap-2 font-mono-num text-[11px]" dir="ltr">
                        {pkg.oddsDisclosure.map((o, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-700/60 flex items-center gap-1.5 text-slate-200 font-bold"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: oddsColorFromLabel(o.label) }}
                            />
                            <span>{o.chancePct}%</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        const res = onBuyPackage(pkg);
                        if (res) setLastOpenResult(res);
                      }}
                      aria-label={t.store.purchaseGems}
                      className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold text-xs cursor-pointer font-mono-num flex items-center justify-center gap-1.5"
                      dir="ltr"
                    >
                      <SciFiGemIcon className="w-4 h-4" />
                      <span>{pkg.gemCost}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {section === 'weapons' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {storeWeapons.map((w) => {
              const owned = Boolean(save.ownedWeapons[w.id]);
              const usesGems = Boolean(w.purchaseCostGems);
              const cost = usesGems ? w.purchaseCostGems! : w.purchaseCostCoins;
              const canAfford = usesGems ? save.gems >= cost : save.coins >= cost;
              const wLoc = t.catalog.weapons[w.id];
              return (
                <div
                  key={w.id}
                  aria-label={wLoc?.name ?? w.name}
                  className="scifi-card border-2 rounded-xl p-4 flex flex-col justify-between gap-3"
                  style={{ borderColor: `${RARITY_COLORS[w.rarity]}88` }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className="w-28 h-16 rounded-xl bg-[#0b0e14] border-2 p-1.5 flex items-center justify-center shrink-0"
                      style={{ borderColor: RARITY_COLORS[w.rarity] }}
                    >
                      <SciFiWeaponArt weaponId={w.id} className="w-full h-full" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono-num flex-1" dir="ltr">
                      <span className="bg-[#0b0e14] rounded-lg px-2 py-1 flex items-center justify-between text-slate-200">
                        <SciFiStatIcon stat="damage" className="w-3.5 h-3.5" />
                        {w.damage}
                      </span>
                      <span className="bg-[#0b0e14] rounded-lg px-2 py-1 flex items-center justify-between text-slate-200">
                        <SciFiStatIcon stat="fireRate" className="w-3.5 h-3.5" />
                        {w.fireRate}/s
                      </span>
                      <span className="bg-[#0b0e14] rounded-lg px-2 py-1 flex items-center justify-between text-slate-200">
                        <SciFiStatIcon stat="magazine" className="w-3.5 h-3.5" />
                        {w.magazineCapacity}
                      </span>
                      <span className="bg-[#0b0e14] rounded-lg px-2 py-1 flex items-center justify-between text-slate-200">
                        <SciFiStatIcon stat="range" className="w-3.5 h-3.5" />
                        {w.effectiveRange}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-700/55 flex justify-end">
                    {owned ? (
                      <span
                        aria-label={t.store.ownedArmory}
                        className="px-3 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-500/50 text-emerald-400 flex items-center justify-center"
                      >
                        <Check className="w-4 h-4" />
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyWeapon(w.id)}
                        aria-label={t.store.buyBtn}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold font-mono-num cursor-pointer disabled:bg-slate-800 disabled:text-slate-600 flex items-center gap-1.5 ${
                          usesGems ? 'bg-sky-400 hover:bg-sky-300 text-slate-950' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        }`}
                        dir="ltr"
                      >
                        {usesGems ? <SciFiGemIcon className="w-4 h-4" /> : <SciFiCoinIcon className="w-4 h-4" />}
                        <span>{cost.toLocaleString()}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {section === 'equipment' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {storeEquipment.map((tpl) => {
              const canAfford = save.coins >= tpl.purchaseCostCoins;
              const eLoc = t.catalog.equipment[tpl.templateId];
              const statBadges = getEquipStatList(tpl.baseStats);
              return (
                <div
                  key={tpl.templateId}
                  aria-label={eLoc?.name ?? tpl.name}
                  className="scifi-card border-2 border-slate-700/60 rounded-xl p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-[#0b0e14] border border-slate-600/65 flex items-center justify-center">
                        <SciFiSlotIcon slot={tpl.slot} className="w-5 h-5" color={RARITY_COLORS.Common} />
                      </div>
                      <SciFiSetBadgeIcon setId={tpl.setId} className="w-5 h-5" />
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs font-mono-num" dir="ltr">
                      {statBadges.map((sb, i) => (
                        <span
                          key={i}
                          className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-700/60 flex items-center gap-1 text-slate-200 font-bold"
                        >
                          <SciFiStatIcon stat={sb.stat} className="w-3.5 h-3.5" />
                          <span>{sb.text}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyEquipment(tpl.templateId)}
                    aria-label={t.store.buyBtn}
                    className="w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold text-xs font-mono-num cursor-pointer flex items-center justify-center gap-1.5"
                    dir="ltr"
                  >
                    <SciFiCoinIcon className="w-4 h-4" />
                    <span>{tpl.purchaseCostCoins}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {section === 'special' && (
          <div className="space-y-4">
            <div className="scifi-card border-2 border-slate-700/60 rounded-xl overflow-hidden h-36">
              <img
                src="/assets/scifi/vfx/vault_banner.jpg"
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {(
                [
                  { key: 'shelter', cost: 12 },
                  { key: 'weapon_storage', cost: 18 },
                  { key: 'vault', cost: 26 },
                  { key: 'classified', cost: 38 },
                ] as Array<{ key: KeyType; cost: number }>
              ).map((entry) => (
                <div
                  key={entry.key}
                  aria-label={t.enums.keys[entry.key]}
                  className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-xl bg-[#0b0e14] border border-slate-600/65 flex items-center justify-center">
                      <SciFiKeyIcon keyType={entry.key} className="w-7 h-7" />
                    </div>
                    <span className="text-sm font-mono-num font-bold text-slate-200" dir="ltr">
                      ×{save.keys[entry.key]}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={save.gems < entry.cost}
                    onClick={() => onBuyKey(entry.key, entry.cost)}
                    aria-label={t.store.acquireGems}
                    className="w-full py-2 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold text-xs font-mono-num cursor-pointer flex items-center justify-center gap-1.5"
                    dir="ltr"
                  >
                    <SciFiGemIcon className="w-4 h-4" />
                    <span>{entry.cost}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (embedded) return panelContent;

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#05070b]/86 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      {panelContent}
    </div>
  );
}
