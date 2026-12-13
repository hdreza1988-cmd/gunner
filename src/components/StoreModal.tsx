import { KeyRound, Package, Shield, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { EQUIPMENT_TEMPLATES, RARITY_COLORS } from '../data/equipment';
import { STORE_PACKAGES, StorePackage } from '../data/packages';
import { WEAPON_LIST } from '../data/weapons';
import { getTranslations } from '../i18n';
import { EquipmentItem, KeyType, SaveData } from '../types/game';

interface StoreModalProps {
  save: SaveData;
  onClose?: () => void;
  embedded?: boolean;
  onBuyWeapon: (weaponId: string) => void;
  onBuyEquipment: (templateId: string) => void;
  onBuyPackage: (pkg: StorePackage) => { summary: string; items: EquipmentItem[] } | null;
  onBuyKey: (keyType: KeyType, gemCost: number) => void;
}

const WEAPON_ICON_MAP: Record<string, string> = {
  m9_service: '/assets/scifi/weapons/plasma_pistol.png',
  vx9_vector: '/assets/scifi/weapons/plasma_smg.png',
  mk18_carbine: '/assets/scifi/weapons/plasma_rifle.png',
  m870_breacher: '/assets/scifi/weapons/plasma_shotgun.png',
  sr25_marksman: '/assets/scifi/weapons/rail_sniper.png',
  arc7_railcarbine: '/assets/scifi/weapons/rail_sniper.png',
  m249_saw: '/assets/scifi/weapons/heavy_blaster.png',
};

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
          ? 'w-full h-full bg-[#101d36]/94 border-2 border-cyan-500/45 rounded-xl flex flex-col overflow-hidden shadow-xl'
          : 'w-full max-w-6xl h-[94dvh] bg-[#101d36] border-2 border-cyan-500/50 rounded-xl flex flex-col overflow-hidden shadow-2xl'
      }
    >
      {/* Header */}
      <div className="px-3 sm:px-5 py-2 sm:py-3 border-b-2 border-cyan-500/25 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-violet-300 truncate">{t.store.title}</h2>
          <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-mono-num shrink-0">
            <span className="text-amber-400 font-bold">
              {save.coins.toLocaleString()} {t.common.coins}
            </span>
            <span className="text-cyan-400 font-bold">
              {save.gems.toLocaleString()} {t.common.gems}
            </span>
          </div>
        </div>
        {onClose && !embedded && (
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#091326] hover:bg-[#182c52] border border-cyan-500/40 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

        {/* Section Tabs */}
        <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#091326] border-b border-cyan-500/25 flex items-center gap-1.5 sm:gap-2 overflow-x-auto shrink-0">
          {[
            { id: 'packages', label: t.store.tabPackages },
            { id: 'weapons', label: t.store.tabWeapons },
            { id: 'equipment', label: t.store.tabEquipment },
            { id: 'special', label: t.store.tabSpecial },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id as typeof section)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                section === s.id
                  ? 'bg-cyan-400 text-slate-950 border-2 border-slate-950 shadow-[0_2px_0_#083344]'
                  : 'bg-[#101d36] text-slate-200 border border-cyan-500/25 hover:bg-[#182c52]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Store Body */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-2.5 sm:p-5 space-y-4">
          {lastOpenResult && (
            <div className="bg-[#091326] border-2 border-emerald-400/80 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-400">
                  {t.store.delivered}: {lastOpenResult.summary}
                </span>
                <button
                  type="button"
                  onClick={() => setLastOpenResult(null)}
                  className="text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  {t.store.dismiss}
                </button>
              </div>
              {lastOpenResult.items.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {lastOpenResult.items.map((it) => (
                    <div key={it.instanceId} className="bg-[#101d36] border border-cyan-500/35 rounded-lg px-3 py-1.5 text-xs">
                      <span className="font-bold" style={{ color: RARITY_COLORS[it.rarity] }}>
                        [{t.enums.rarities[it.rarity]}] {t.catalog.equipment[it.templateId]?.name ?? it.name}
                      </span>{' '}
                      <span className="text-slate-300 font-mono-num">
                        {t.common.power} {it.powerRating}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'packages' && (
            <div className="space-y-4">
              <div className="bg-[#091326] border-2 border-cyan-500/35 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <img
                  src="/assets/scifi/vfx/armory_crate.png"
                  alt="Sci-Fi Supply Pod Crate"
                  referrerPolicy="no-referrer"
                  className="md:col-span-4 w-full h-40 md:h-full object-cover"
                />
                <div className="md:col-span-8 p-4 flex flex-col justify-center space-y-2">
                  <div className="text-xs text-cyan-400 font-bold">{t.store.oddsTitle}</div>
                  <h3 className="font-display text-xl font-bold text-slate-100">{t.store.packagesHeading}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{t.store.packagesSub}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {STORE_PACKAGES.map((pkg) => {
                  const canAfford = save.gems >= pkg.gemCost;
                  const pLoc = t.catalog.packages[pkg.id];
                  return (
                    <div key={pkg.id} className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-cyan-400 font-bold">{pLoc?.category ?? pkg.category}</span>
                          <Package className="w-4 h-4 text-violet-400" />
                        </div>
                        <div className="text-base font-bold text-slate-100">{pLoc?.name ?? pkg.name}</div>
                        <p className="text-xs text-slate-300 leading-relaxed">{pLoc?.desc ?? pkg.description}</p>
                        <div className="text-xs text-emerald-400 pt-1">{pLoc?.guaranteed ?? pkg.guaranteedText}</div>
                        <div className="pt-2 border-t border-cyan-500/20 space-y-1">
                          <div className="text-[11px] text-slate-400 font-semibold">{t.store.disclosedOdds}</div>
                          {pkg.oddsDisclosure.map((o, idx) => (
                            <div key={idx} className="flex justify-between text-[11px] text-slate-200 font-mono-num">
                              <span className="font-sans">{t.catalog.packageOdds[o.label] ?? o.label}</span>
                              <span>{o.chancePct}%</span>
                            </div>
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
                        className="w-full py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs cursor-pointer font-mono-num"
                      >
                        {t.store.purchaseGems} · {pkg.gemCost} {t.common.gems}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'weapons' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {storeWeapons.map((w) => {
                const owned = Boolean(save.ownedWeapons[w.id]);
                const usesGems = Boolean(w.purchaseCostGems);
                const cost = usesGems ? w.purchaseCostGems! : w.purchaseCostCoins;
                const canAfford = usesGems ? save.gems >= cost : save.coins >= cost;
                const wLoc = t.catalog.weapons[w.id];
                const iconUrl = WEAPON_ICON_MAP[w.id] ?? '/assets/scifi/weapons/plasma_rifle.png';
                return (
                  <div key={w.id} className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={iconUrl}
                            alt={wLoc?.name ?? w.name}
                            className="w-12 h-8 rounded-lg object-contain bg-[#101d36] border border-cyan-500/30 p-0.5 shrink-0"
                          />
                          <span className="text-sm font-bold text-slate-100 truncate">{wLoc?.name ?? w.name}</span>
                        </div>
                        <span className="text-xs font-bold shrink-0" style={{ color: RARITY_COLORS[w.rarity] }}>
                          {t.enums.rarities[w.rarity]} · {t.enums.weaponCategories[w.category]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{wLoc?.desc ?? w.description}</p>
                      <div className="grid grid-cols-4 gap-2 pt-2 text-[11px] font-mono-num text-slate-200" dir="ltr">
                        <div>DMG {w.damage}</div>
                        <div>ROF {w.fireRate}/s</div>
                        <div>MAG {w.magazineCapacity}</div>
                        <div>RNG {w.effectiveRange}</div>
                      </div>
                      <div className="text-[11px] text-violet-300">{wLoc?.special ?? w.specialAbility}</div>
                    </div>
                    <div className="pt-2 border-t border-cyan-500/20 flex justify-end">
                      {owned ? (
                        <span className="text-xs font-bold text-emerald-400">{t.store.ownedArmory}</span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyWeapon(w.id)}
                          className={`px-4 py-1.5 rounded-lg text-xs font-bold font-mono-num cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 ${
                            usesGems ? 'bg-violet-400 hover:bg-violet-300 text-slate-950' : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                          }`}
                        >
                          {t.store.buyBtn} · {cost.toLocaleString()} {usesGems ? t.common.gems : t.common.coins}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {section === 'equipment' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {storeEquipment.map((tpl) => {
                const canAfford = save.coins >= tpl.purchaseCostCoins;
                const eLoc = t.catalog.equipment[tpl.templateId];
                return (
                  <div key={tpl.templateId} className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-3.5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-cyan-400 font-bold">{t.enums.slots[tpl.slot]}</span>
                        <span className="text-slate-400">{t.catalog.sets[tpl.setId].name}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-100 mt-1 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{eLoc?.name ?? tpl.name}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{eLoc?.desc ?? tpl.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyEquipment(tpl.templateId)}
                      className="w-full py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs font-mono-num cursor-pointer"
                    >
                      {t.store.buyBtn} · {tpl.purchaseCostCoins} {t.common.coins}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {section === 'special' && (
            <div className="space-y-4">
              <div className="bg-[#091326] border-2 border-violet-400/40 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <img
                  src="/assets/scifi/vfx/vault_banner.jpg"
                  alt="Locked underground alien monolith vault"
                  referrerPolicy="no-referrer"
                  className="md:col-span-4 w-full h-40 md:h-full object-cover"
                />
                <div className="md:col-span-8 p-4 flex flex-col justify-center space-y-2">
                  <div className="text-xs text-violet-300 font-bold">{t.hud.keys}</div>
                  <h3 className="font-display text-xl font-bold text-slate-100">{t.store.keysHeading}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{t.store.keysSub}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(
                  [
                    { key: 'shelter', cost: 12 },
                    { key: 'weapon_storage', cost: 18 },
                    { key: 'vault', cost: 26 },
                    { key: 'classified', cost: 38 },
                  ] as Array<{ key: KeyType; cost: number }>
                ).map((entry) => (
                  <div key={entry.key} className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <KeyRound className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-mono-num text-slate-300">
                          {t.common.owned}: {save.keys[entry.key]}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-100 mt-2">{t.enums.keys[entry.key]}</div>
                      <p className="text-xs text-slate-400 mt-0.5">{t.catalog.ruinNames[entry.key][0]}</p>
                    </div>
                    <button
                      type="button"
                      disabled={save.gems < entry.cost}
                      onClick={() => onBuyKey(entry.key, entry.cost)}
                      className="w-full py-1.5 rounded-lg bg-violet-400 hover:bg-violet-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs font-mono-num cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {t.store.acquireGems} · {entry.cost} {t.common.gems}
                      </span>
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
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#050a14]/82 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      {panelContent}
    </div>
  );
}
