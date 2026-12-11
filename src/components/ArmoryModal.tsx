import { ArrowUpCircle, Check, Lock, Merge, Shield, Trash2, Unlock, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ABILITIES_CATALOG, CHARACTER_UPGRADE_CONFIG, getCharacterUpgradeCost } from '../data/abilities';
import { EQUIPMENT_SETS, RARITY_COLORS, previewFusionResult } from '../data/equipment';
import { WEAPONS_CATALOG, WEAPON_UPGRADE_LABELS, getWeaponUpgradeCost } from '../data/weapons';
import { getTranslations } from '../i18n';
import { compareEquipmentReplace, computePlayerStats, getEffectiveWeaponStats } from '../systems/statCalculator';
import {
  AbilityId,
  CharacterUpgradeKey,
  EquipmentItem,
  EquipmentSlot,
  Rarity,
  SaveData,
  WeaponUpgradeKey,
} from '../types/game';

interface ArmoryModalProps {
  save: SaveData;
  onClose: () => void;
  onEquipItem: (item: EquipmentItem) => void;
  onToggleLock: (instanceId: string) => void;
  onSalvageItem: (instanceId: string) => void;
  onFuseItems: (instanceIds: [string, string, string]) => void;
  onEquipWeapon: (weaponId: string) => void;
  onUpgradeWeapon: (weaponId: string, key: WeaponUpgradeKey) => void;
  onUpgradeCharacter: (key: CharacterUpgradeKey) => void;
  onUnlockAbility: (id: AbilityId) => void;
  onUpgradeAbility: (id: AbilityId) => void;
  onEquipAbility: (slot: 0 | 1, id: AbilityId) => void;
}

const SLOTS: EquipmentSlot[] = ['helmet', 'vest', 'pants', 'gloves', 'boots'];

function tierToIdx(tier: number): number {
  if (tier <= 2) return 0;
  if (tier === 3) return 1;
  if (tier === 4) return 2;
  return 3;
}

export function ArmoryModal({
  save,
  onClose,
  onEquipItem,
  onToggleLock,
  onSalvageItem,
  onFuseItems,
  onEquipWeapon,
  onUpgradeWeapon,
  onUpgradeCharacter,
  onUnlockAbility,
  onUpgradeAbility,
  onEquipAbility,
}: ArmoryModalProps) {
  const [tab, setTab] = useState<'gear' | 'fusion' | 'weapons' | 'soldier'>('gear');
  const [slotFilter, setSlotFilter] = useState<EquipmentSlot | 'all'>('all');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');
  const [sortBy, setSortBy] = useState<'power' | 'rarity'>('power');
  const [compareCandidate, setCompareCandidate] = useState<EquipmentItem | null>(null);
  const [fusionIds, setFusionIds] = useState<string[]>([]);

  const t = getTranslations(save.settings.language);
  const getEquipName = (item: EquipmentItem) => t.catalog.equipment[item.templateId]?.name ?? item.name;
  const getSetName = (setId: keyof typeof EQUIPMENT_SETS) => t.catalog.sets[setId]?.name ?? EQUIPMENT_SETS[setId].name;
  const getSetTierLabel = (setId: keyof typeof EQUIPMENT_SETS, tier: number) =>
    t.catalog.sets[setId]?.tiers[tierToIdx(tier)] ?? '';

  const stats = computePlayerStats(save);
  const equippedSetIds = useMemo(() => new Set(Object.values(save.equippedSlots).filter(Boolean) as string[]), [save.equippedSlots]);
  const itemById = useMemo(() => new Map(save.inventory.map((i) => [i.instanceId, i])), [save.inventory]);

  const filteredInventory = useMemo(() => {
    return save.inventory
      .filter((it) => (slotFilter === 'all' ? true : it.slot === slotFilter))
      .filter((it) => (rarityFilter === 'all' ? true : it.rarity === rarityFilter))
      .sort((a, b) => (sortBy === 'power' ? b.powerRating - a.powerRating : getEquipName(a).localeCompare(getEquipName(b))));
  }, [save.inventory, slotFilter, rarityFilter, sortBy, save.settings.language]);

  const comparison = useMemo(() => {
    if (!compareCandidate) return null;
    return compareEquipmentReplace(save, compareCandidate);
  }, [save, compareCandidate]);

  const localizedComparisonSets = useMemo(() => {
    if (!comparison) return { lost: [] as string[], gained: [] as string[] };
    const toEffectKeys = (sList: typeof comparison.currentStats.activeSets) =>
      new Map(
        sList.flatMap((s) =>
          s.unlockedTiers.map((tier) => [
            `${s.setId}_${tier}`,
            `${getSetName(s.setId)}: ${getSetTierLabel(s.setId, tier)}`,
          ])
        )
      );
    const cur = toEffectKeys(comparison.currentStats.activeSets);
    const nxt = toEffectKeys(comparison.previewStats.activeSets);
    const lost = [...cur.entries()].filter(([k]) => !nxt.has(k)).map(([, v]) => v);
    const gained = [...nxt.entries()].filter(([k]) => !cur.has(k)).map(([, v]) => v);
    return { lost, gained };
  }, [comparison, save.settings.language]);

  const fusionCandidates = useMemo(() => {
    return save.inventory.filter((it) => !equippedSetIds.has(it.instanceId) && !it.locked);
  }, [save.inventory, equippedSetIds]);

  const selectedFusionItems = fusionIds.map((id) => itemById.get(id)).filter((x): x is EquipmentItem => Boolean(x));
  const fusionPreview = selectedFusionItems.length === 3 ? previewFusionResult(selectedFusionItems) : null;

  const toggleFusionPick = (item: EquipmentItem) => {
    if (fusionIds.includes(item.instanceId)) {
      setFusionIds(fusionIds.filter((x) => x !== item.instanceId));
      return;
    }
    if (fusionIds.length >= 3) return;
    if (selectedFusionItems.length > 0) {
      const first = selectedFusionItems[0];
      if (first.templateId !== item.templateId || first.rarity !== item.rarity) return;
    }
    setFusionIds([...fusionIds, item.instanceId]);
  };

  const renderDelta = (val: number, unit = '', invert = false) => {
    if (val === 0) return <span className="text-stone-500 font-mono-num">0{unit}</span>;
    const good = invert ? val < 0 : val > 0;
    return (
      <span className={`font-mono-num font-semibold ${good ? 'text-emerald-400' : 'text-red-400'}`} dir="ltr">
        {val > 0 ? `+${val}` : val}
        {unit}
      </span>
    );
  };

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      <div className="w-full max-w-6xl h-[92dvh] bg-[#14191F] border border-stone-700 rounded-md flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-stone-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-stone-100 truncate">{t.armory.title}</h2>
            <div className="hidden sm:flex items-center gap-3 text-xs text-stone-300 font-mono-num shrink-0">
              <span>
                {t.common.power} {stats.totalPower}
              </span>
              <span className="text-stone-600">·</span>
              <span className="text-amber-400">
                {save.coins.toLocaleString()} {t.common.coins}
              </span>
              <span className="text-stone-600">·</span>
              <span className="text-sky-400">
                {save.craftingMaterials} {t.common.materials}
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

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 py-2 bg-[#0B0E11] border-b border-stone-800 flex items-center gap-2 overflow-x-auto shrink-0">
          {[
            { id: 'gear', label: t.armory.tabGear },
            { id: 'fusion', label: t.armory.tabFusion },
            { id: 'weapons', label: t.armory.tabWeapons },
            { id: 'soldier', label: t.armory.tabSoldier },
          ].map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id as typeof tab)}
              className={`px-3.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === tb.id ? 'bg-amber-600 text-stone-950' : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-4 sm:p-5">
          {tab === 'gear' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Equipped 5 Slots + Effective Stats + Active Sets */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
                  <div className="flex items-center gap-3 pb-3 border-b border-stone-800">
                    <img
                      src="/src/assets/images/operator_portrait_1796998171525.jpg"
                      alt="Soldier"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded object-cover border border-stone-700"
                    />
                    <div>
                      <div className="text-sm font-semibold text-stone-100">{save.callsign}</div>
                      <div className="text-xs text-stone-400 font-mono-num">
                        {t.armory.totalPower} {stats.totalPower} · {t.armory.equipPower} {stats.equipmentPower}
                      </div>
                    </div>
                  </div>

                  {/* 5 Slots */}
                  <div className="space-y-2">
                    {SLOTS.map((slot) => {
                      const eqId = save.equippedSlots[slot];
                      const item = eqId ? itemById.get(eqId) : undefined;
                      return (
                        <div key={slot} className="flex items-center justify-between bg-[#14191F] border border-stone-800 rounded px-3 py-2 text-xs gap-2">
                          <div className="min-w-0 truncate">
                            <span className="text-[10px] text-stone-400 tracking-wider me-2">{t.enums.slots[slot]}</span>
                            {item ? (
                              <span className="font-semibold" style={{ color: RARITY_COLORS[item.rarity] }}>
                                {getEquipName(item)}
                              </span>
                            ) : (
                              <span className="text-stone-500">{t.armory.emptySlot}</span>
                            )}
                          </div>
                          {item && <span className="font-mono-num text-stone-300 shrink-0">{item.powerRating}</span>}
                        </div>
                      );
                    })}
                  </div>

                  {/* Computed Character Stats */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-800 text-xs">
                    <div className="flex justify-between">
                      <span className="text-stone-400">{t.armory.statHp}</span>
                      <span className="font-mono-num text-stone-100">{stats.maxHealth}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-400">{t.armory.statArmor}</span>
                      <span className="font-mono-num text-stone-100">{stats.armor}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-400">{t.armory.statDamage}</span>
                      <span className="font-mono-num text-stone-100">{stats.attackDamage}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-400">{t.armory.statFireRate}</span>
                      <span className="font-mono-num text-stone-100">
                        {stats.fireRate}/{t.common.secUnit}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-400">{t.armory.statSpeed}</span>
                      <span className="font-mono-num text-stone-100">{stats.movementSpeed}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-400">{t.armory.statReload}</span>
                      <span className="font-mono-num text-stone-100">
                        {stats.reloadTime} {t.common.secUnit}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Active Set Bonuses */}
                <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-2">
                  <div className="text-xs font-semibold text-stone-200 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-amber-400" />
                    <span>{t.armory.activeSets}</span>
                  </div>
                  {stats.activeSets.length === 0 ? (
                    <p className="text-xs text-stone-500">{t.armory.noActiveSets}</p>
                  ) : (
                    stats.activeSets.map((s) => (
                      <div key={s.setId} className="text-xs space-y-1 pt-1 border-t border-stone-800/70">
                        <div className="font-semibold text-amber-400">
                          {getSetName(s.setId)} ({s.count}/5)
                        </div>
                        {s.unlockedTiers.map((tier) => (
                          <div key={tier} className="text-emerald-400 text-[11px]">
                            • {getSetTierLabel(s.setId, tier)}
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right: Inventory + Comparison Preview */}
              <div className="lg:col-span-7 space-y-4">
                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={slotFilter}
                    onChange={(e) => setSlotFilter(e.target.value as EquipmentSlot | 'all')}
                    className="bg-[#0B0E11] border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-200"
                  >
                    <option value="all">{t.armory.allSlots}</option>
                    {SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {t.enums.slots[s]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rarityFilter}
                    onChange={(e) => setRarityFilter(e.target.value as Rarity | 'all')}
                    className="bg-[#0B0E11] border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-200"
                  >
                    <option value="all">{t.armory.allRarities}</option>
                    {(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'] as Rarity[]).map((r) => (
                      <option key={r} value={r}>
                        {t.enums.rarities[r]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSortBy(sortBy === 'power' ? 'rarity' : 'power')}
                    className="px-3 py-1.5 rounded bg-[#0B0E11] border border-stone-700 text-xs text-stone-300 cursor-pointer"
                  >
                    {sortBy === 'power' ? t.armory.sortPower : t.armory.sortName}
                  </button>
                </div>

                {/* Comparison Preview Banner if candidate selected */}
                {compareCandidate && comparison && (
                  <div className="bg-[#0B0E11] border border-amber-500/80 rounded p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-amber-400 font-semibold">{t.armory.replacePreview}</div>
                        <div className="text-sm font-bold text-stone-100 mt-0.5">
                          [{t.enums.rarities[compareCandidate.rarity]}] {getEquipName(compareCandidate)} ({t.enums.slots[compareCandidate.slot]})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCompareCandidate(null)}
                        className="text-xs text-stone-400 hover:text-stone-200 cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-xs">
                      <div>
                        <div className="text-stone-400">{t.armory.statHp}</div>
                        {renderDelta(comparison.deltas.maxHealth)}
                      </div>
                      <div>
                        <div className="text-stone-400">{t.armory.statArmor}</div>
                        {renderDelta(comparison.deltas.armor)}
                      </div>
                      <div>
                        <div className="text-stone-400">{t.armory.statDamage}</div>
                        {renderDelta(comparison.deltas.attackDamage)}
                      </div>
                      <div>
                        <div className="text-stone-400">{t.armory.statSpeed}</div>
                        {renderDelta(comparison.deltas.movementSpeed)}
                      </div>
                      <div>
                        <div className="text-stone-400">{t.armory.statFireRate}</div>
                        {renderDelta(comparison.deltas.fireRate, `/${t.common.secUnit}`)}
                      </div>
                      <div>
                        <div className="text-stone-400">{t.armory.statReload}</div>
                        {renderDelta(comparison.deltas.reloadTime, t.common.secUnit, true)}
                      </div>
                      <div>
                        <div className="text-stone-400">{t.armory.statAccuracy}</div>
                        {renderDelta(comparison.deltas.accuracy, '%')}
                      </div>
                      <div>
                        <div className="text-stone-400">{t.armory.statCrit}</div>
                        {renderDelta(comparison.deltas.critChance, '%')}
                      </div>
                      <div>
                        <div className="text-stone-400">{t.armory.totalPower}</div>
                        {renderDelta(comparison.deltas.totalPower)}
                      </div>
                    </div>

                    {localizedComparisonSets.lost.length > 0 && (
                      <div className="text-xs text-red-400 space-y-0.5">
                        {localizedComparisonSets.lost.map((lost, i) => (
                          <div key={i}>
                            {t.armory.warningDisables}: {lost}
                          </div>
                        ))}
                      </div>
                    )}
                    {localizedComparisonSets.gained.length > 0 && (
                      <div className="text-xs text-emerald-400 space-y-0.5">
                        {localizedComparisonSets.gained.map((gained, i) => (
                          <div key={i}>
                            {t.armory.activates}: {gained}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2 border-t border-stone-800">
                      <button
                        type="button"
                        onClick={() => setCompareCandidate(null)}
                        className="px-3 py-1.5 rounded bg-stone-800 text-xs text-stone-200 cursor-pointer"
                      >
                        {t.armory.keepCurrent}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onEquipItem(compareCandidate);
                          setCompareCandidate(null);
                        }}
                        className="px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{t.armory.confirmEquip}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Inventory Items */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredInventory.map((item) => {
                    const isEquipped = equippedSetIds.has(item.instanceId);
                    return (
                      <div
                        key={item.instanceId}
                        className={`bg-[#0B0E11] border rounded p-3 flex flex-col justify-between gap-2 ${
                          isEquipped ? 'border-amber-500/70' : 'border-stone-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold" style={{ color: RARITY_COLORS[item.rarity] }}>
                              [{t.enums.rarities[item.rarity]}] {getEquipName(item)}
                            </div>
                            <div className="text-[11px] text-stone-400">
                              {t.enums.slots[item.slot]} · {getSetName(item.setId)} · {t.common.level}
                              {item.level}
                            </div>
                          </div>
                          <span className="text-xs font-mono-num text-stone-200 shrink-0">{item.powerRating}</span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-stone-800/80">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onToggleLock(item.instanceId)}
                              className="p-1.5 rounded bg-stone-900 hover:bg-stone-800 text-stone-300 cursor-pointer"
                              aria-label={t.common.locked}
                            >
                              {item.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                            </button>
                            {!isEquipped && !item.locked && (
                              <button
                                type="button"
                                onClick={() => onSalvageItem(item.instanceId)}
                                className="p-1.5 rounded bg-stone-900 hover:bg-red-950 text-stone-400 hover:text-red-300 cursor-pointer"
                                aria-label={t.armory.salvageLabel}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {isEquipped ? (
                            <span className="text-[11px] font-semibold text-amber-400">{t.common.equipped}</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCompareCandidate(item)}
                              className="px-3 py-1 rounded bg-stone-800 hover:bg-amber-600 hover:text-stone-950 text-xs font-semibold text-stone-100 transition-colors cursor-pointer"
                            >
                              {t.armory.compareEquip}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'fusion' && (
            <div className="space-y-5">
              <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-stone-100">{t.armory.fusionTitle}</h3>
                  <p className="text-xs text-stone-400 mt-0.5">{t.armory.fusionDesc}</p>
                </div>
                {fusionPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      onFuseItems(fusionIds as [string, string, string]);
                      setFusionIds([]);
                    }}
                    className="px-5 py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold flex items-center gap-2 cursor-pointer shrink-0"
                  >
                    <Merge className="w-4 h-4" />
                    <span>
                      {t.armory.confirmFusion} → [{t.enums.rarities[fusionPreview.rarity]}] {t.common.power} {fusionPreview.powerRating}
                    </span>
                  </button>
                )}
              </div>

              {fusionPreview && (
                <div className="bg-[#0B0E11] border border-emerald-500/70 rounded p-4 text-xs space-y-1">
                  <div className="text-emerald-400 font-semibold">{t.armory.fusionPreview}</div>
                  <div className="text-sm font-bold" style={{ color: RARITY_COLORS[fusionPreview.rarity] }}>
                    [{t.enums.rarities[fusionPreview.rarity]}] {getEquipName(fusionPreview)} ({t.common.level}
                    {fusionPreview.level} · {t.common.power} {fusionPreview.powerRating})
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {fusionCandidates.map((item) => {
                  const selected = fusionIds.includes(item.instanceId);
                  const compatible =
                    selectedFusionItems.length === 0 ||
                    (selectedFusionItems[0].templateId === item.templateId && selectedFusionItems[0].rarity === item.rarity);
                  return (
                    <button
                      key={item.instanceId}
                      type="button"
                      onClick={() => toggleFusionPick(item)}
                      disabled={!selected && (!compatible || fusionIds.length >= 3)}
                      className={`text-start p-3 rounded border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-950/50 border-amber-500'
                          : compatible
                            ? 'bg-[#0B0E11] border-stone-800 hover:border-stone-600'
                            : 'bg-[#0B0E11]/40 border-stone-900 opacity-40 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex justify-between text-xs font-bold gap-2">
                        <span style={{ color: RARITY_COLORS[item.rarity] }}>
                          [{t.enums.rarities[item.rarity]}] {getEquipName(item)}
                        </span>
                        <span className="font-mono-num text-stone-300 shrink-0">{item.powerRating}</span>
                      </div>
                      <div className="text-[11px] text-stone-400 mt-1">
                        {t.enums.slots[item.slot]} · {selected ? t.armory.selectedFusion : t.armory.clickToSelect}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'weapons' && (
            <div className="space-y-4">
              {Object.keys(save.ownedWeapons).map((wId) => {
                const cfg = WEAPONS_CATALOG[wId];
                if (!cfg) return null;
                const wLoc = t.catalog.weapons[wId];
                const isEquipped = save.equippedWeaponId === wId;
                const owned = save.ownedWeapons[wId];
                const eff = getEffectiveWeaponStats({ ...save, equippedWeaponId: wId });

                return (
                  <div key={wId} className={`bg-[#0B0E11] border rounded p-4 space-y-3 ${isEquipped ? 'border-amber-500/80' : 'border-stone-800'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-stone-100">
                          {wLoc?.name ?? cfg.name}{' '}
                          <span className="text-xs font-normal text-amber-400 ms-1">
                            ({t.enums.weaponCategories[cfg.category]})
                          </span>
                        </div>
                        <div className="text-xs text-stone-400 mt-0.5">{wLoc?.desc ?? cfg.description}</div>
                        <div className="text-[11px] text-sky-400 mt-1">{wLoc?.special ?? cfg.specialAbility}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-end font-mono-num text-xs">
                          <div className="text-stone-400 font-sans">{t.armory.weaponPower}</div>
                          <div className="text-base font-bold text-amber-400">{eff.weaponPower}</div>
                        </div>
                        {isEquipped ? (
                          <span className="px-3 py-1.5 rounded bg-amber-600/20 border border-amber-500/60 text-xs font-bold text-amber-400">
                            {t.common.equipped}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEquipWeapon(wId)}
                            className="px-4 py-1.5 rounded bg-stone-800 hover:bg-amber-600 hover:text-stone-950 text-xs font-bold text-stone-100 cursor-pointer"
                          >
                            {t.armory.equipWeapon}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-stone-800">
                      {(Object.keys(WEAPON_UPGRADE_LABELS) as WeaponUpgradeKey[]).map((key) => {
                        const meta = WEAPON_UPGRADE_LABELS[key];
                        const lvl = owned.upgrades[key] ?? 0;
                        const maxed = lvl >= meta.maxLevel;
                        const cost = getWeaponUpgradeCost(key, lvl);
                        const canAfford = save.coins >= cost;
                        return (
                          <div key={key} className="bg-[#14191F] border border-stone-800 rounded px-3 py-2 flex items-center justify-between gap-2 text-xs">
                            <div>
                              <div className="text-stone-200 font-medium">{t.enums.weaponUpgrades[key]}</div>
                              <div className="text-[11px] text-stone-400 font-mono-num">
                                {t.common.level}
                                {lvl} / {meta.maxLevel}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={maxed || !canAfford}
                              onClick={() => onUpgradeWeapon(wId, key)}
                              className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold font-mono-num cursor-pointer shrink-0"
                            >
                              {maxed ? t.common.max : `${cost}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'soldier' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Permanent Character Upgrades */}
              <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
                <div className="text-sm font-bold text-stone-100">{t.armory.conditioningTitle}</div>
                <div className="space-y-2">
                  {(Object.keys(CHARACTER_UPGRADE_CONFIG) as CharacterUpgradeKey[]).map((key) => {
                    const cfg = CHARACTER_UPGRADE_CONFIG[key];
                    const lvl = save.characterUpgrades[key] ?? 0;
                    const maxed = lvl >= cfg.maxLevel;
                    const cost = getCharacterUpgradeCost(key, lvl);
                    const canAfford = save.coins >= cost;
                    return (
                      <div key={key} className="bg-[#14191F] border border-stone-800 rounded px-3 py-2 flex items-center justify-between text-xs gap-2">
                        <div>
                          <div className="font-semibold text-stone-200">{t.enums.charUpgrades[key]}</div>
                          <div className="text-[11px] text-stone-400 font-mono-num">
                            {t.common.level}
                            {lvl}/{cfg.maxLevel} · +{lvl * cfg.perLevel} {cfg.unit}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={maxed || !canAfford}
                          onClick={() => onUpgradeCharacter(key)}
                          className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold font-mono-num cursor-pointer shrink-0"
                        >
                          {maxed ? t.common.max : `${cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Special Abilities */}
              <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-stone-100">{t.armory.abilitiesTitle}</div>
                  <div className="text-xs text-amber-400">
                    Q: {t.catalog.abilities[save.equippedAbilities[0]].name} · E: {t.catalog.abilities[save.equippedAbilities[1]].name}
                  </div>
                </div>
                <div className="space-y-2.5">
                  {(Object.keys(ABILITIES_CATALOG) as AbilityId[]).map((id) => {
                    const cfg = ABILITIES_CATALOG[id];
                    const abLoc = t.catalog.abilities[id];
                    const owned = save.abilities[id];
                    const slot0 = save.equippedAbilities[0] === id;
                    const slot1 = save.equippedAbilities[1] === id;
                    const upCost = 220 * owned.level;
                    return (
                      <div key={id} className="bg-[#14191F] border border-stone-800 rounded p-3 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-stone-100">
                              {abLoc.name}{' '}
                              {owned.unlocked && (
                                <span className="text-amber-400 ms-1">
                                  {t.common.level}
                                  {owned.level}
                                </span>
                              )}
                            </div>
                            <p className="text-stone-400 mt-0.5">{abLoc.desc}</p>
                          </div>
                          <span className="font-mono-num text-stone-400 shrink-0">
                            {t.armory.cooldown} {cfg.cooldown} {t.common.secUnit}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {!owned.unlocked ? (
                            <button
                              type="button"
                              disabled={save.coins < cfg.unlockCostCoins}
                              onClick={() => onUnlockAbility(id)}
                              className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold cursor-pointer"
                            >
                              {t.armory.unlockBtn} ({cfg.unlockCostCoins})
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={owned.level >= cfg.maxLevel || save.coins < upCost}
                                onClick={() => onUpgradeAbility(id)}
                                className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 disabled:opacity-40 text-stone-200 flex items-center gap-1 cursor-pointer"
                              >
                                <ArrowUpCircle className="w-3.5 h-3.5 text-amber-400" />
                                <span>{owned.level >= cfg.maxLevel ? t.common.max : `${t.armory.upgradeBtn} (${upCost})`}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onEquipAbility(0, id)}
                                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                                  slot0 ? 'bg-amber-600 text-stone-950' : 'bg-stone-800 text-stone-300'
                                }`}
                              >
                                {t.armory.slotQ}
                              </button>
                              <button
                                type="button"
                                onClick={() => onEquipAbility(1, id)}
                                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                                  slot1 ? 'bg-amber-600 text-stone-950' : 'bg-stone-800 text-stone-300'
                                }`}
                              >
                                {t.armory.slotE}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
