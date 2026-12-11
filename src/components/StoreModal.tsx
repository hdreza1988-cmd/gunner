import { KeyRound, Package, Shield, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { EQUIPMENT_TEMPLATES, RARITY_COLORS } from '../data/equipment';
import { STORE_PACKAGES, StorePackage } from '../data/packages';
import { WEAPON_LIST } from '../data/weapons';
import { getTranslations } from '../i18n';
import { EquipmentItem, KeyType, SaveData } from '../types/game';

interface StoreModalProps {
  save: SaveData;
  onClose: () => void;
  onBuyWeapon: (weaponId: string) => void;
  onBuyEquipment: (templateId: string) => void;
  onBuyPackage: (pkg: StorePackage) => { summary: string; items: EquipmentItem[] } | null;
  onBuyKey: (keyType: KeyType, gemCost: number) => void;
}

export function StoreModal({
  save,
  onClose,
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

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      <div className="w-full max-w-6xl h-[92dvh] bg-[#14191F] border border-stone-700 rounded-md flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-stone-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-stone-100 truncate">{t.store.title}</h2>
            <div className="flex items-center gap-3 text-xs font-mono-num shrink-0">
              <span className="text-amber-400 font-semibold">
                {save.coins.toLocaleString()} {t.common.coins}
              </span>
              <span className="text-sky-400 font-semibold">
                {save.gems.toLocaleString()} {t.common.gems}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-4 sm:px-5 py-2 bg-[#0B0E11] border-b border-stone-800 flex items-center gap-2 overflow-x-auto shrink-0">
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
              className={`px-3.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                section === s.id ? 'bg-amber-600 text-stone-950' : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Store Body */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-4 sm:p-5 space-y-5">
          {lastOpenResult && (
            <div className="bg-[#0B0E11] border border-emerald-500/80 rounded p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-400">
                  {t.store.delivered}: {lastOpenResult.summary}
                </span>
                <button
                  type="button"
                  onClick={() => setLastOpenResult(null)}
                  className="text-xs text-stone-400 hover:text-stone-200 cursor-pointer"
                >
                  {t.store.dismiss}
                </button>
              </div>
              {lastOpenResult.items.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {lastOpenResult.items.map((it) => (
                    <div key={it.instanceId} className="bg-[#14191F] border border-stone-700 rounded px-3 py-1.5 text-xs">
                      <span className="font-bold" style={{ color: RARITY_COLORS[it.rarity] }}>
                        [{t.enums.rarities[it.rarity]}] {t.catalog.equipment[it.templateId]?.name ?? it.name}
                      </span>{' '}
                      <span className="text-stone-400 font-mono-num">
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
              <div className="bg-[#0B0E11] border border-stone-800 rounded overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <img
                  src="/src/assets/images/supply_package_armory_1796998172628.jpg"
                  alt="Military Ordnance Crate"
                  referrerPolicy="no-referrer"
                  className="md:col-span-4 w-full h-40 md:h-full object-cover"
                />
                <div className="md:col-span-8 p-4 flex flex-col justify-center space-y-2">
                  <div className="text-xs text-sky-400 font-semibold">{t.store.oddsTitle}</div>
                  <h3 className="font-display text-xl font-bold text-stone-100">{t.store.packagesHeading}</h3>
                  <p className="text-xs text-stone-300 leading-relaxed">{t.store.packagesSub}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {STORE_PACKAGES.map((pkg) => {
                  const canAfford = save.gems >= pkg.gemCost;
                  const pLoc = t.catalog.packages[pkg.id];
                  return (
                    <div key={pkg.id} className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-sky-400 font-semibold">{pLoc?.category ?? pkg.category}</span>
                          <Package className="w-4 h-4 text-stone-400" />
                        </div>
                        <div className="text-base font-bold text-stone-100">{pLoc?.name ?? pkg.name}</div>
                        <p className="text-xs text-stone-400 leading-relaxed">{pLoc?.desc ?? pkg.description}</p>
                        <div className="text-xs text-emerald-400 pt-1">{pLoc?.guaranteed ?? pkg.guaranteedText}</div>
                        <div className="pt-2 border-t border-stone-800 space-y-1">
                          <div className="text-[11px] text-stone-400 font-semibold">{t.store.disclosedOdds}</div>
                          {pkg.oddsDisclosure.map((o, idx) => (
                            <div key={idx} className="flex justify-between text-[11px] text-stone-300 font-mono-num">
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
                        className="w-full py-2 rounded bg-sky-600 hover:bg-sky-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-xs cursor-pointer font-mono-num"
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
                return (
                  <div key={w.id} className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-stone-100">{wLoc?.name ?? w.name}</span>
                        <span className="text-xs font-semibold shrink-0" style={{ color: RARITY_COLORS[w.rarity] }}>
                          {t.enums.rarities[w.rarity]} · {t.enums.weaponCategories[w.category]}
                        </span>
                      </div>
                      <p className="text-xs text-stone-400">{wLoc?.desc ?? w.description}</p>
                      <div className="grid grid-cols-4 gap-2 pt-2 text-[11px] font-mono-num text-stone-300" dir="ltr">
                        <div>DMG {w.damage}</div>
                        <div>ROF {w.fireRate}/s</div>
                        <div>MAG {w.magazineCapacity}</div>
                        <div>RNG {w.effectiveRange}</div>
                      </div>
                      <div className="text-[11px] text-sky-400">{wLoc?.special ?? w.specialAbility}</div>
                    </div>
                    <div className="pt-2 border-t border-stone-800 flex justify-end">
                      {owned ? (
                        <span className="text-xs font-semibold text-emerald-400">{t.store.ownedArmory}</span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyWeapon(w.id)}
                          className={`px-4 py-1.5 rounded text-xs font-bold font-mono-num cursor-pointer disabled:bg-stone-800 disabled:text-stone-500 ${
                            usesGems ? 'bg-sky-600 hover:bg-sky-500 text-stone-950' : 'bg-amber-600 hover:bg-amber-500 text-stone-950'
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
                  <div key={tpl.templateId} className="bg-[#0B0E11] border border-stone-800 rounded p-3.5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-amber-400 font-semibold">{t.enums.slots[tpl.slot]}</span>
                        <span className="text-stone-400">{t.catalog.sets[tpl.setId].name}</span>
                      </div>
                      <div className="text-sm font-bold text-stone-100 mt-1 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-stone-400" />
                        <span>{eLoc?.name ?? tpl.name}</span>
                      </div>
                      <p className="text-xs text-stone-400 mt-1">{eLoc?.desc ?? tpl.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyEquipment(tpl.templateId)}
                      className="w-full py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-xs font-mono-num cursor-pointer"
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
              <div className="bg-[#0B0E11] border border-stone-800 rounded overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <img
                  src="/src/assets/images/ruin_vault_art_1796998173116.jpg"
                  alt="Locked underground military bunker vault"
                  referrerPolicy="no-referrer"
                  className="md:col-span-4 w-full h-40 md:h-full object-cover"
                />
                <div className="md:col-span-8 p-4 flex flex-col justify-center space-y-2">
                  <div className="text-xs text-amber-400 font-semibold">{t.hud.keys}</div>
                  <h3 className="font-display text-xl font-bold text-stone-100">{t.store.keysHeading}</h3>
                  <p className="text-xs text-stone-300 leading-relaxed">{t.store.keysSub}</p>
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
                  <div key={entry.key} className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <KeyRound className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-mono-num text-stone-400">
                          {t.common.owned}: {save.keys[entry.key]}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-stone-100 mt-2">{t.enums.keys[entry.key]}</div>
                      <p className="text-xs text-stone-400 mt-0.5">{t.catalog.ruinNames[entry.key][0]}</p>
                    </div>
                    <button
                      type="button"
                      disabled={save.gems < entry.cost}
                      onClick={() => onBuyKey(entry.key, entry.cost)}
                      className="w-full py-1.5 rounded bg-sky-600 hover:bg-sky-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-xs font-mono-num cursor-pointer flex items-center justify-center gap-1"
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
    </div>
  );
}
