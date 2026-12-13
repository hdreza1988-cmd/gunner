import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpCircle,
  ArrowUpDown,
  Check,
  Clock,
  HeartPulse,
  Layers,
  Lock,
  Merge,
  Shield,
  Sparkles,
  Trash2,
  Unlock,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ABILITIES_CATALOG, CHARACTER_UPGRADE_CONFIG, getCharacterUpgradeCost } from '../data/abilities';
import { getAvatarOption } from '../data/avatars';
import { AutoMergeGroup, EQUIPMENT_SETS, RARITY_COLORS, RARITY_ORDER, findAutoMergeGroups, previewFusionResult } from '../data/equipment';
import { WEAPONS_CATALOG, WEAPON_UPGRADE_LABELS, getWeaponUpgradeCost } from '../data/weapons';
import { getTranslations } from '../i18n';
import { MAX_INVENTORY_SLOTS } from '../systems/rewardSettlement';
import { compareEquipmentReplace, computePlayerStats, getEffectiveWeaponStats } from '../systems/statCalculator';
import {
  AbilityId,
  CharacterUpgradeKey,
  EquipmentItem,
  EquipmentSlot,
  Rarity,
  SaveData,
  StatModifiers,
  WeaponUpgradeKey,
} from '../types/game';
import {
  SciFiAbilityIcon,
  SciFiCoinIcon,
  SciFiMaterialsIcon,
  SciFiSetBadgeIcon,
  SciFiSlotIcon,
  SciFiStatIcon,
  SciFiUpgradeModIcon,
  SciFiWeaponArt,
  StatIconKind,
} from './SciFiIcons';

interface ArmoryModalProps {
  save: SaveData;
  onClose?: () => void;
  embedded?: boolean;
  onEquipItem: (item: EquipmentItem) => void;
  onToggleLock: (instanceId: string) => void;
  onSalvageItem: (instanceId: string) => void;
  onFuseItems: (instanceIds: [string, string, string]) => void;
  onAutoFuseBatches: (batches: AutoMergeGroup[]) => void;
  onEquipWeapon: (weaponId: string) => void;
  onUpgradeWeapon: (weaponId: string, key: WeaponUpgradeKey) => void;
  onUpgradeCharacter: (key: CharacterUpgradeKey) => void;
  onUnlockAbility: (id: AbilityId) => void;
  onUpgradeAbility: (id: AbilityId) => void;
  onEquipAbility: (slot: 0 | 1, id: AbilityId) => void;
}

const SLOTS: EquipmentSlot[] = ['helmet', 'vest', 'pants', 'gloves', 'boots'];

const CHAR_UPGRADE_ICON_MAP: Record<CharacterUpgradeKey, StatIconKind> = {
  maxHealth: 'health',
  attackDamage: 'damage',
  movementSpeed: 'moveSpeed',
  fireRate: 'fireRate',
  reloadSpeed: 'reload',
  magazineCapacity: 'magazine',
  armor: 'armor',
  critChance: 'crit',
};

function getPrimaryModBadge(mods: StatModifiers): { stat: StatIconKind; text: string } {
  if (mods.armor) return { stat: 'armor', text: `+${mods.armor}` };
  if (mods.maxHealth) return { stat: 'health', text: `+${mods.maxHealth}` };
  if (mods.attackDamagePct) return { stat: 'damage', text: `+${Math.round(mods.attackDamagePct * 100)}%` };
  if (mods.fireRatePct) return { stat: 'fireRate', text: `+${Math.round(mods.fireRatePct * 100)}%` };
  if (mods.movementSpeedPct) return { stat: 'moveSpeed', text: `+${Math.round(mods.movementSpeedPct * 100)}%` };
  if (mods.reloadSpeedPct) return { stat: 'reload', text: `+${Math.round(mods.reloadSpeedPct * 100)}%` };
  if (mods.accuracyBonus) return { stat: 'accuracy', text: `+${Math.round(mods.accuracyBonus * 100)}%` };
  if (mods.critChanceBonus) return { stat: 'crit', text: `+${Math.round(mods.critChanceBonus * 100)}%` };
  if (mods.damageReduction) return { stat: 'defensePower', text: `+${Math.round(mods.damageReduction * 100)}%` };
  return { stat: 'power', text: '+1' };
}

export function ArmoryModal({
  save,
  onClose,
  embedded = false,
  onEquipItem,
  onToggleLock,
  onSalvageItem,
  onFuseItems,
  onAutoFuseBatches,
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
  const [autoMergeBatches, setAutoMergeBatches] = useState<AutoMergeGroup[] | null>(null);
  const [autoMergeNotice, setAutoMergeNotice] = useState<string | null>(null);
  const [isAutoMerging, setIsAutoMerging] = useState(false);

  const t = getTranslations(save.settings.language);
  const getEquipName = (item: EquipmentItem) => t.catalog.equipment[item.templateId]?.name ?? item.name;
  const getSetName = (setId: keyof typeof EQUIPMENT_SETS) => t.catalog.sets[setId]?.name ?? EQUIPMENT_SETS[setId].name;

  const stats = computePlayerStats(save);
  const equippedSetIds = useMemo(() => new Set(Object.values(save.equippedSlots).filter(Boolean) as string[]), [save.equippedSlots]);
  const itemById = useMemo(() => new Map(save.inventory.map((i) => [i.instanceId, i])), [save.inventory]);

  const filteredInventory = useMemo(() => {
    return save.inventory
      .filter((it) => (slotFilter === 'all' ? true : it.slot === slotFilter))
      .filter((it) => (rarityFilter === 'all' ? true : it.rarity === rarityFilter))
      .sort((a, b) =>
        sortBy === 'power'
          ? b.powerRating - a.powerRating
          : RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) || b.powerRating - a.powerRating
      );
  }, [save.inventory, slotFilter, rarityFilter, sortBy]);

  const comparison = useMemo(() => {
    if (!compareCandidate) return null;
    return compareEquipmentReplace(save, compareCandidate);
  }, [save, compareCandidate]);

  const comparisonSets = useMemo(() => {
    if (!comparison) return { lost: [] as Array<{ setId: keyof typeof EQUIPMENT_SETS; tier: number }>, gained: [] as Array<{ setId: keyof typeof EQUIPMENT_SETS; tier: number }> };
    const toMap = (sList: typeof comparison.currentStats.activeSets) =>
      new Map(
        sList.flatMap((s) =>
          s.unlockedTiers.map((tier) => [`${s.setId}_${tier}`, { setId: s.setId, tier }])
        )
      );
    const cur = toMap(comparison.currentStats.activeSets);
    const nxt = toMap(comparison.previewStats.activeSets);
    const lost = [...cur.entries()].filter(([k]) => !nxt.has(k)).map(([, v]) => v);
    const gained = [...nxt.entries()].filter(([k]) => !cur.has(k)).map(([, v]) => v);
    return { lost, gained };
  }, [comparison]);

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
    if (val === 0) return <span className="text-slate-500 font-mono-num">0{unit}</span>;
    const good = invert ? val < 0 : val > 0;
    return (
      <span className={`font-mono-num font-bold ${good ? 'text-emerald-400' : 'text-rose-400'}`} dir="ltr">
        {val > 0 ? `+${val}` : val}
        {unit}
      </span>
    );
  };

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
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#0b0e14] border border-sky-400/50 flex items-center justify-center text-sky-400 shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2.5 sm:gap-4 text-xs font-mono-num shrink-0" dir="ltr">
            <span className="flex items-center gap-1 text-sky-300 font-bold">
              <Zap className="w-3.5 h-3.5 text-sky-400" />
              {stats.totalPower}
            </span>
            <span className="flex items-center gap-1 text-amber-300 font-bold">
              <SciFiCoinIcon className="w-4 h-4" />
              {save.coins.toLocaleString()}
            </span>
            <span className="hidden sm:flex items-center gap-1 text-slate-200 font-bold">
              <SciFiMaterialsIcon className="w-4 h-4" />
              {save.craftingMaterials}
            </span>
            <span className={`flex items-center gap-1 font-bold ${save.inventory.length >= MAX_INVENTORY_SLOTS ? 'text-rose-400' : 'text-slate-300'}`}>
              <Layers className="w-3.5 h-3.5" />
              {save.inventory.length}/{MAX_INVENTORY_SLOTS}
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

      {/* Navigation Icon Tabs */}
      <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#090c11] border-b border-slate-700/60 flex items-center gap-1.5 sm:gap-2 overflow-x-auto shrink-0">
        {(
          [
            { id: 'gear', label: t.armory.tabGear, icon: Shield },
            { id: 'fusion', label: t.armory.tabFusion, icon: Merge },
            { id: 'weapons', label: t.armory.tabWeapons, icon: Zap },
            { id: 'soldier', label: t.armory.tabSoldier, icon: HeartPulse },
          ] as const
        ).map((tb) => {
          const Icon = tb.icon;
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              aria-label={tb.label}
              className={`min-h-[40px] min-w-[54px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center cursor-pointer ${
                tab === tb.id
                  ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_2px_0_#451a03]'
                  : 'bg-[#121721] text-slate-200 border border-slate-600/50 hover:border-slate-400'
              }`}
            >
              {tb.id === 'weapons' ? (
                <SciFiWeaponArt weaponId={save.equippedWeaponId} className="w-9 h-4" />
              ) : (
                <Icon className="w-4 h-4" />
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto tactical-scroll p-2.5 sm:p-5">
        {tab === 'gear' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Equipped 5 Slots + Effective Stats + Active Sets */}
            <div className="lg:col-span-5 space-y-3">
              <div className="scifi-card border-2 border-slate-700/60 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-700/55">
                  <img
                    src={getAvatarOption(save.avatarId).src}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover border-2 border-amber-400/75 bg-[#0b0e14]"
                  />
                  <div className="flex items-center gap-3 font-mono-num text-xs font-bold" dir="ltr">
                    <span className="flex items-center gap-1 text-sky-300">
                      <Zap className="w-4 h-4 text-sky-400" />
                      {stats.totalPower}
                    </span>
                    <span className="flex items-center gap-1 text-slate-200">
                      <Layers className="w-4 h-4 text-amber-400" />
                      {stats.equipmentPower}
                    </span>
                  </div>
                </div>

                {/* 5 Slots */}
                <div className="space-y-1.5">
                  {SLOTS.map((slot) => {
                    const eqId = save.equippedSlots[slot];
                    const item = eqId ? itemById.get(eqId) : undefined;
                    const modBadge = item ? getPrimaryModBadge(item.primaryStat) : null;
                    return (
                      <div
                        key={slot}
                        aria-label={item ? getEquipName(item) : t.enums.slots[slot]}
                        className="flex items-center justify-between bg-[#0b0e14] border-2 rounded-lg px-3 py-2 text-xs gap-2"
                        style={{ borderColor: item ? RARITY_COLORS[item.rarity] : 'rgba(71,85,105,0.4)' }}
                      >
                        <div className="flex items-center gap-2.5">
                          <SciFiSlotIcon
                            slot={slot}
                            className="w-5 h-5 shrink-0"
                            color={item ? RARITY_COLORS[item.rarity] : '#64748B'}
                          />
                          {item && <SciFiSetBadgeIcon setId={item.setId} className="w-4 h-4 shrink-0" />}
                          {item && modBadge && (
                            <span className="flex items-center gap-1 font-mono-num text-slate-300" dir="ltr">
                              <SciFiStatIcon stat={modBadge.stat} className="w-3.5 h-3.5" />
                              {modBadge.text}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono-num shrink-0" dir="ltr">
                          {item ? (
                            <span className="flex items-center gap-1 font-bold text-slate-100">
                              <Zap className="w-3 h-3 text-sky-400" />
                              {item.powerRating}
                            </span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Computed Character Stats */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/55 text-xs font-mono-num" dir="ltr">
                  <div className="bg-[#0b0e14] rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                    <SciFiStatIcon stat="health" className="w-3.5 h-3.5" />
                    <span className="font-bold text-slate-100">{stats.maxHealth}</span>
                  </div>
                  <div className="bg-[#0b0e14] rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                    <SciFiStatIcon stat="armor" className="w-3.5 h-3.5" />
                    <span className="font-bold text-slate-100">{stats.armor}</span>
                  </div>
                  <div className="bg-[#0b0e14] rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                    <SciFiStatIcon stat="damage" className="w-3.5 h-3.5" />
                    <span className="font-bold text-slate-100">{stats.attackDamage}</span>
                  </div>
                  <div className="bg-[#0b0e14] rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                    <SciFiStatIcon stat="fireRate" className="w-3.5 h-3.5" />
                    <span className="font-bold text-slate-100">{stats.fireRate}/s</span>
                  </div>
                  <div className="bg-[#0b0e14] rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                    <SciFiStatIcon stat="moveSpeed" className="w-3.5 h-3.5" />
                    <span className="font-bold text-slate-100">{stats.movementSpeed}</span>
                  </div>
                  <div className="bg-[#0b0e14] rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                    <SciFiStatIcon stat="reload" className="w-3.5 h-3.5" />
                    <span className="font-bold text-slate-100">{stats.reloadTime}s</span>
                  </div>
                </div>
              </div>

              {/* Active Set Bonuses (Pure Set Badges + Numeric Tiers) */}
              <div className="scifi-card border-2 border-slate-700/60 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <Shield className="w-4 h-4 text-sky-400" />
                  <span className="text-xs font-mono-num text-slate-400" dir="ltr">
                    {stats.activeSets.length}
                  </span>
                </div>
                {stats.activeSets.length > 0 && (
                  <div className="space-y-2 pt-1 border-t border-slate-700/50">
                    {stats.activeSets.map((s) => (
                      <div key={s.setId} aria-label={getSetName(s.setId)} className="flex items-center justify-between gap-2 text-xs font-mono-num" dir="ltr">
                        <div className="flex items-center gap-2">
                          <SciFiSetBadgeIcon setId={s.setId} className="w-5 h-5" />
                          <span className="font-bold text-slate-100">{s.count}/5</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[2, 3, 4, 5].map((tier) => {
                            const active = s.unlockedTiers.includes(tier);
                            return (
                              <span
                                key={tier}
                                className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                                  active
                                    ? 'bg-emerald-400 text-slate-950'
                                    : 'bg-[#0b0e14] border border-slate-700 text-slate-600'
                                }`}
                              >
                                {tier}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Icon/Swatch Filters + Comparison Preview + Inventory */}
            <div className="lg:col-span-7 space-y-3">
              {/* Slot Icon Bar + Rarity Color Swatch Dots + Sort Icon */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {(['all', ...SLOTS] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSlotFilter(s)}
                      aria-label={s === 'all' ? t.armory.allSlots : t.enums.slots[s]}
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                        slotFilter === s
                          ? 'bg-amber-400 text-slate-950 border-slate-950'
                          : 'bg-[#0b0e14] text-slate-300 border-slate-600/55 hover:border-slate-400'
                      }`}
                    >
                      <SciFiSlotIcon slot={s} className="w-4 h-4" />
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRarityFilter('all')}
                    aria-label={t.armory.allRarities}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                      rarityFilter === 'all'
                        ? 'bg-slate-200 border-white text-slate-950'
                        : 'bg-[#0b0e14] border-slate-600/55 text-slate-400'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                  {RARITY_ORDER.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRarityFilter(r)}
                      aria-label={t.enums.rarities[r]}
                      className={`w-6 h-6 rounded-md border-2 cursor-pointer transition-transform ${
                        rarityFilter === r ? 'scale-110 border-white' : 'border-slate-900 opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: RARITY_COLORS[r] }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setSortBy(sortBy === 'power' ? 'rarity' : 'power')}
                    aria-label={sortBy === 'power' ? t.armory.sortPower : t.armory.sortName}
                    className="w-9 h-8 rounded-lg bg-[#0b0e14] border border-slate-600/55 text-sky-300 flex items-center justify-center cursor-pointer ms-1"
                  >
                    {sortBy === 'power' ? <Zap className="w-4 h-4" /> : <ArrowUpDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Comparison Preview Banner */}
              {compareCandidate && comparison && (
                <div className="bg-[#0b0e14] border-2 border-amber-400/80 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <SciFiSlotIcon
                        slot={compareCandidate.slot}
                        className="w-6 h-6"
                        color={RARITY_COLORS[compareCandidate.rarity]}
                      />
                      <SciFiSetBadgeIcon setId={compareCandidate.setId} className="w-5 h-5" />
                      <span className="font-mono-num text-xs font-bold text-slate-100" dir="ltr">
                        +{compareCandidate.level} · <Zap className="w-3.5 h-3.5 inline text-sky-400" /> {compareCandidate.powerRating}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCompareCandidate(null)}
                      aria-label={t.common.cancel}
                      className="p-1.5 rounded-lg bg-[#121721] text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-xs font-mono-num" dir="ltr">
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between">
                      <SciFiStatIcon stat="health" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.maxHealth)}
                    </div>
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between">
                      <SciFiStatIcon stat="armor" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.armor)}
                    </div>
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between">
                      <SciFiStatIcon stat="damage" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.attackDamage)}
                    </div>
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between">
                      <SciFiStatIcon stat="moveSpeed" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.movementSpeed)}
                    </div>
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between">
                      <SciFiStatIcon stat="fireRate" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.fireRate, '/s')}
                    </div>
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between">
                      <SciFiStatIcon stat="reload" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.reloadTime, 's', true)}
                    </div>
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between">
                      <SciFiStatIcon stat="accuracy" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.accuracy, '%')}
                    </div>
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between">
                      <SciFiStatIcon stat="crit" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.critChance, '%')}
                    </div>
                    <div className="bg-[#121721] rounded-lg px-2 py-1.5 flex items-center justify-between col-span-2 sm:col-span-2">
                      <SciFiStatIcon stat="power" className="w-3.5 h-3.5" />
                      {renderDelta(comparison.deltas.totalPower)}
                    </div>
                  </div>

                  {(comparisonSets.lost.length > 0 || comparisonSets.gained.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num" dir="ltr">
                      {comparisonSets.lost.map((l, i) => (
                        <span key={`l_${i}`} className="px-2 py-1 rounded bg-rose-950/60 border border-rose-500/50 text-rose-300 flex items-center gap-1">
                          <SciFiSetBadgeIcon setId={l.setId} className="w-3.5 h-3.5" />-{l.tier}
                        </span>
                      ))}
                      {comparisonSets.gained.map((g, i) => (
                        <span key={`g_${i}`} className="px-2 py-1 rounded bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 flex items-center gap-1">
                          <SciFiSetBadgeIcon setId={g.setId} className="w-3.5 h-3.5" />+{g.tier}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-700/60">
                    <button
                      type="button"
                      onClick={() => setCompareCandidate(null)}
                      aria-label={t.armory.keepCurrent}
                      className="min-w-[46px] min-h-[38px] px-3 py-1.5 rounded-lg bg-[#121721] border border-slate-600/55 text-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onEquipItem(compareCandidate);
                        setCompareCandidate(null);
                      }}
                      aria-label={t.armory.confirmEquip}
                      className="min-w-[58px] min-h-[38px] px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 border border-slate-950 font-bold flex items-center justify-center cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Inventory Items */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredInventory.map((item) => {
                  const isEquipped = equippedSetIds.has(item.instanceId);
                  const modBadge = getPrimaryModBadge(item.primaryStat);
                  return (
                    <div
                      key={item.instanceId}
                      aria-label={getEquipName(item)}
                      className="scifi-card border-2 rounded-xl p-3 flex flex-col justify-between gap-2.5"
                      style={{
                        borderColor: isEquipped ? '#FBBF24' : `${RARITY_COLORS[item.rarity]}88`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-9 h-9 rounded-lg bg-[#0b0e14] border flex items-center justify-center shrink-0"
                            style={{ borderColor: RARITY_COLORS[item.rarity] }}
                          >
                            <SciFiSlotIcon slot={item.slot} className="w-5 h-5" color={RARITY_COLORS[item.rarity]} />
                          </div>
                          <SciFiSetBadgeIcon setId={item.setId} className="w-4 h-4 shrink-0" />
                          <span className="flex items-center gap-1 text-xs font-mono-num font-bold text-slate-200" dir="ltr">
                            <SciFiStatIcon stat={modBadge.stat} className="w-3.5 h-3.5" />
                            {modBadge.text}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono-num text-xs shrink-0" dir="ltr">
                          <span className="text-slate-400">#{item.level}</span>
                          <span className="flex items-center gap-0.5 font-bold text-sky-300">
                            <Zap className="w-3.5 h-3.5" />
                            {item.powerRating}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleLock(item.instanceId)}
                            className="p-1.5 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] text-slate-200 cursor-pointer"
                            aria-label={t.common.locked}
                          >
                            {item.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                          {!isEquipped && !item.locked && (
                            <button
                              type="button"
                              onClick={() => onSalvageItem(item.instanceId)}
                              className="p-1.5 rounded-lg bg-[#0b0e14] hover:bg-rose-950 text-slate-400 hover:text-rose-300 cursor-pointer"
                              aria-label={t.armory.salvageLabel}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {isEquipped ? (
                          <span
                            aria-label={t.common.equipped}
                            className="w-8 h-7 rounded-lg bg-amber-400/20 border border-amber-400/75 text-amber-300 flex items-center justify-center"
                          >
                            <Check className="w-4 h-4" />
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCompareCandidate(item)}
                            aria-label={t.armory.compareEquip}
                            className="px-3 py-1 rounded-lg bg-[#141b26] hover:bg-amber-400 hover:text-slate-950 border border-slate-500/60 text-slate-100 transition-colors flex items-center justify-center cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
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
          <div className="space-y-4">
            {/* Visual 3->1 Fusion Workbench */}
            <div className="bg-[#0b0e14] border-2 border-slate-600/60 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 sm:gap-3">
                {[0, 1, 2].map((idx) => {
                  const picked = selectedFusionItems[idx];
                  return (
                    <div
                      key={idx}
                      className="w-12 h-12 rounded-xl bg-[#121721] border-2 flex items-center justify-center"
                      style={{
                        borderColor: picked ? RARITY_COLORS[picked.rarity] : 'rgba(71,85,105,0.55)',
                      }}
                    >
                      {picked ? (
                        <SciFiSlotIcon slot={picked.slot} className="w-6 h-6" color={RARITY_COLORS[picked.rarity]} />
                      ) : (
                        <span className="text-slate-600 font-mono-num text-xs font-bold">{idx + 1}</span>
                      )}
                    </div>
                  );
                })}
                <Merge className="w-5 h-5 text-amber-400 mx-1" />
                <div
                  className="w-14 h-14 rounded-xl bg-[#121721] border-2 flex flex-col items-center justify-center"
                  style={{
                    borderColor: fusionPreview ? RARITY_COLORS[fusionPreview.rarity] : 'rgba(71,85,105,0.55)',
                  }}
                >
                  {fusionPreview ? (
                    <>
                      <SciFiSlotIcon slot={fusionPreview.slot} className="w-6 h-6" color={RARITY_COLORS[fusionPreview.rarity]} />
                      <span className="text-[10px] font-mono-num font-bold text-emerald-300">{fusionPreview.powerRating}</span>
                    </>
                  ) : (
                    <Sparkles className="w-5 h-5 text-slate-600" />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {fusionPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      onFuseItems(fusionIds as [string, string, string]);
                      setFusionIds([]);
                      setAutoMergeNotice(null);
                    }}
                    aria-label={t.armory.confirmFusion}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-slate-950 font-bold flex items-center gap-2 cursor-pointer shrink-0 font-mono-num"
                    dir="ltr"
                  >
                    <Merge className="w-5 h-5" />
                    <Zap className="w-4 h-4" />
                    <span>{fusionPreview.powerRating}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const batches = findAutoMergeGroups(save.inventory, save.equippedSlots);
                    if (batches.length === 0) {
                      setAutoMergeBatches(null);
                      setAutoMergeNotice(t.armory.autoMergeNoMatch);
                    } else {
                      setAutoMergeNotice(null);
                      setAutoMergeBatches(batches);
                    }
                  }}
                  aria-label={t.armory.autoMergeBtn}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#141b26] hover:bg-sky-400 hover:text-slate-950 border-2 border-sky-400/70 text-sky-300 text-xs font-bold flex items-center gap-2 cursor-pointer shrink-0 transition-colors"
                >
                  <Wand2 className="w-4 h-4 shrink-0" />
                  <span>{t.armory.autoMergeBtn}</span>
                </button>
              </div>
            </div>

            {autoMergeNotice && (
              <div className="bg-[#0b0e14] border border-amber-400/60 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-200">
                <span>{autoMergeNotice}</span>
                <button
                  type="button"
                  onClick={() => setAutoMergeNotice(null)}
                  aria-label={t.common.close}
                  className="p-1 rounded-lg bg-[#121721] text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {fusionCandidates.map((item) => {
                const selected = fusionIds.includes(item.instanceId);
                const compatible =
                  selectedFusionItems.length === 0 ||
                  (selectedFusionItems[0].templateId === item.templateId && selectedFusionItems[0].rarity === item.rarity);
                return (
                  <button
                    key={item.instanceId}
                    type="button"
                    aria-label={getEquipName(item)}
                    onClick={() => toggleFusionPick(item)}
                    disabled={!selected && (!compatible || fusionIds.length >= 3)}
                    className={`p-3 rounded-xl border-2 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      selected
                        ? 'bg-amber-950/40 border-amber-400'
                        : compatible
                          ? 'bg-[#0b0e14] hover:border-slate-400'
                          : 'bg-[#0b0e14]/40 border-slate-900 opacity-35 cursor-not-allowed'
                    }`}
                    style={!selected && compatible ? { borderColor: `${RARITY_COLORS[item.rarity]}77` } : undefined}
                  >
                    <div className="flex items-center gap-2">
                      <SciFiSlotIcon slot={item.slot} className="w-5 h-5" color={RARITY_COLORS[item.rarity]} />
                      <SciFiSetBadgeIcon setId={item.setId} className="w-4 h-4 shrink-0" />
                    </div>
                    <div className="flex items-center gap-1.5 font-mono-num text-xs font-bold text-slate-100" dir="ltr">
                      <Zap className="w-3.5 h-3.5 text-sky-400" />
                      <span>{item.powerRating}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-amber-400" />}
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
                <div
                  key={wId}
                  aria-label={wLoc?.name ?? cfg.name}
                  className={`scifi-card border-2 rounded-xl p-4 space-y-3 ${
                    isEquipped ? 'border-amber-400/85' : 'border-slate-700/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className="w-24 h-14 rounded-xl bg-[#0b0e14] border-2 p-1.5 flex items-center justify-center shrink-0"
                        style={{ borderColor: RARITY_COLORS[cfg.rarity] }}
                      >
                        <SciFiWeaponArt weaponId={wId} className="w-full h-full" />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-num" dir="ltr">
                        <span className="flex items-center gap-1 text-slate-200">
                          <SciFiStatIcon stat="damage" className="w-3.5 h-3.5" />
                          {Math.round(eff.damage)}
                        </span>
                        <span className="flex items-center gap-1 text-slate-200">
                          <SciFiStatIcon stat="fireRate" className="w-3.5 h-3.5" />
                          {eff.fireRate.toFixed(1)}/s
                        </span>
                        <span className="flex items-center gap-1 text-slate-200">
                          <SciFiStatIcon stat="magazine" className="w-3.5 h-3.5" />
                          {eff.magazineCapacity}
                        </span>
                        <span className="flex items-center gap-1 text-slate-200">
                          <SciFiStatIcon stat="crit" className="w-3.5 h-3.5" />
                          {Math.round(eff.critChance * 100)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-base font-mono-num font-bold text-amber-300" dir="ltr">
                        <Zap className="w-4 h-4 text-amber-400" />
                        {eff.weaponPower}
                      </span>
                      {isEquipped ? (
                        <span
                          aria-label={t.common.equipped}
                          className="min-w-[46px] min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-400/20 border border-amber-400/80 text-amber-300 flex items-center justify-center"
                        >
                          <Check className="w-4 h-4" />
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEquipWeapon(wId)}
                          aria-label={t.armory.equipWeapon}
                          className="min-w-[48px] min-h-[38px] px-4 py-1.5 rounded-lg bg-[#141b26] hover:bg-amber-400 hover:text-slate-950 border border-slate-500/60 text-slate-100 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowLeftRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-700/55">
                    {(Object.keys(WEAPON_UPGRADE_LABELS) as WeaponUpgradeKey[]).map((key) => {
                      const meta = WEAPON_UPGRADE_LABELS[key];
                      const lvl = owned.upgrades[key] ?? 0;
                      const maxed = lvl >= meta.maxLevel;
                      const cost = getWeaponUpgradeCost(key, lvl);
                      const canAfford = save.coins >= cost;
                      return (
                        <div
                          key={key}
                          aria-label={t.enums.weaponUpgrades[key]}
                          className="bg-[#0b0e14] border border-slate-700/60 rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <SciFiUpgradeModIcon modKey={key} className="w-4 h-4 shrink-0" />
                            <span className="font-mono-num font-bold text-slate-200" dir="ltr">
                              {lvl}/{meta.maxLevel}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={maxed || !canAfford}
                            onClick={() => onUpgradeWeapon(wId, key)}
                            className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold font-mono-num flex items-center gap-1 cursor-pointer shrink-0"
                            dir="ltr"
                          >
                            {maxed ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <>
                                <SciFiCoinIcon className="w-3 h-3" />
                                <span>{cost}</span>
                              </>
                            )}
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Permanent Character Conditioning */}
            <div className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-700/55">
                <HeartPulse className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="space-y-2">
                {(Object.keys(CHARACTER_UPGRADE_CONFIG) as CharacterUpgradeKey[]).map((key) => {
                  const cfg = CHARACTER_UPGRADE_CONFIG[key];
                  const lvl = save.characterUpgrades[key] ?? 0;
                  const maxed = lvl >= cfg.maxLevel;
                  const cost = getCharacterUpgradeCost(key, lvl);
                  const canAfford = save.coins >= cost;
                  return (
                    <div
                      key={key}
                      aria-label={t.enums.charUpgrades[key]}
                      className="bg-[#0b0e14] border border-slate-700/60 rounded-lg px-3 py-2 flex items-center justify-between text-xs gap-2"
                    >
                      <div className="flex items-center gap-2.5 font-mono-num" dir="ltr">
                        <SciFiStatIcon stat={CHAR_UPGRADE_ICON_MAP[key]} className="w-4 h-4 shrink-0" />
                        <span className="font-bold text-slate-100">
                          {lvl}/{cfg.maxLevel}
                        </span>
                        <span className="text-emerald-400 font-bold">
                          +{lvl * cfg.perLevel}
                          {cfg.unit.includes('%') ? '%' : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={maxed || !canAfford}
                        onClick={() => onUpgradeCharacter(key)}
                        className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold font-mono-num flex items-center gap-1 cursor-pointer shrink-0"
                        dir="ltr"
                      >
                        {maxed ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <>
                            <SciFiCoinIcon className="w-3.5 h-3.5" />
                            <span>{cost}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Special Abilities */}
            <div className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-700/55">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <div className="flex items-center gap-2 font-mono-num text-xs font-bold" dir="ltr">
                  <span className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-600/60 flex items-center gap-1 text-amber-300">
                    Q <SciFiAbilityIcon id={save.equippedAbilities[0]} className="w-3.5 h-3.5 text-emerald-400" />
                  </span>
                  <span className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-600/60 flex items-center gap-1 text-amber-300">
                    E <SciFiAbilityIcon id={save.equippedAbilities[1]} className="w-3.5 h-3.5 text-emerald-400" />
                  </span>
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
                    <div
                      key={id}
                      aria-label={abLoc.name}
                      className="bg-[#0b0e14] border border-slate-700/60 rounded-xl p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#121721] border border-slate-600/65 flex items-center justify-center text-emerald-400 shrink-0">
                          <SciFiAbilityIcon id={id} className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-2.5 font-mono-num" dir="ltr">
                          {owned.unlocked && (
                            <span className="font-bold text-sky-300">
                              {owned.level}/{cfg.maxLevel}
                            </span>
                          )}
                          <span className="flex items-center gap-1 text-slate-400">
                            <Clock className="w-3.5 h-3.5" />
                            {cfg.cooldown}s
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
                        {!owned.unlocked ? (
                          <button
                            type="button"
                            disabled={save.coins < cfg.unlockCostCoins}
                            onClick={() => onUnlockAbility(id)}
                            aria-label={t.armory.unlockBtn}
                            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold font-mono-num flex items-center gap-1 cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <SciFiCoinIcon className="w-3.5 h-3.5" />
                            <span>{cfg.unlockCostCoins}</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={owned.level >= cfg.maxLevel || save.coins < upCost}
                              onClick={() => onUpgradeAbility(id)}
                              aria-label={t.armory.upgradeBtn}
                              className="px-2.5 py-1.5 rounded-lg bg-[#121721] hover:bg-[#1a2230] border border-slate-600/60 disabled:opacity-40 text-slate-100 font-mono-num font-bold flex items-center gap-1 cursor-pointer"
                            >
                              {owned.level >= cfg.maxLevel ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <>
                                  <ArrowUpCircle className="w-3.5 h-3.5 text-sky-400" />
                                  <SciFiCoinIcon className="w-3 h-3" />
                                  <span>{upCost}</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEquipAbility(0, id)}
                              aria-label={t.armory.slotQ}
                              className={`w-8 h-8 rounded-lg font-mono-num font-bold cursor-pointer flex items-center justify-center ${
                                slot0 ? 'bg-amber-400 text-slate-950' : 'bg-[#121721] border border-slate-600/50 text-slate-300'
                              }`}
                            >
                              Q
                            </button>
                            <button
                              type="button"
                              onClick={() => onEquipAbility(1, id)}
                              aria-label={t.armory.slotE}
                              className={`w-8 h-8 rounded-lg font-mono-num font-bold cursor-pointer flex items-center justify-center ${
                                slot1 ? 'bg-amber-400 text-slate-950' : 'bg-[#121721] border border-slate-600/50 text-slate-300'
                              }`}
                            >
                              E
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

      {/* Stage 2 Auto Merge Confirmation Modal */}
      {autoMergeBatches && autoMergeBatches.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.armory.autoMergePreviewTitle}
          className="fixed inset-0 z-[70] bg-[#05070b]/88 flex items-center justify-center p-2 sm:p-6 safe-area-overlay"
        >
          <div className="w-full max-w-2xl max-h-[90dvh] scifi-panel border-2 border-sky-400/75 rounded-xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/60 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 text-sky-300">
                <Wand2 className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-bold text-slate-100">{t.armory.autoMergePreviewTitle}</h3>
              </div>
              <button
                type="button"
                disabled={isAutoMerging}
                onClick={() => setAutoMergeBatches(null)}
                aria-label={t.common.cancel}
                className="p-1.5 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-3 sm:p-4 space-y-2.5 text-xs">
              <div className="grid grid-cols-12 gap-2 px-2 text-[11px] font-bold text-slate-400">
                <span className="col-span-6">{t.armory.autoMergeInputs} ({autoMergeBatches.length * 3})</span>
                <span className="col-span-6 text-end">{t.armory.autoMergeOutputs} ({autoMergeBatches.length})</span>
              </div>

              {autoMergeBatches.map((batch, idx) => {
                const baseMax = Math.max(...batch.items.map((it) => it.powerRating));
                const gain = batch.preview.powerRating - baseMax;
                return (
                  <div
                    key={`${batch.templateId}_${batch.rarity}_${idx}`}
                    className="bg-[#0b0e14] border border-slate-700/65 rounded-xl p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex items-center gap-1">
                        {batch.items.map((srcItem) => (
                          <div
                            key={srcItem.instanceId}
                            className="w-8 h-8 rounded-lg bg-[#121721] border flex items-center justify-center shrink-0"
                            style={{ borderColor: RARITY_COLORS[srcItem.rarity] }}
                          >
                            <SciFiSlotIcon slot={srcItem.slot} className="w-4 h-4" color={RARITY_COLORS[srcItem.rarity]} />
                          </div>
                        ))}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-200 truncate">
                          3× {getEquipName(batch.items[0])}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400" dir="ltr">
                          {t.enums.rarities[batch.rarity]} · ⚡{baseMax}
                        </div>
                      </div>
                    </div>

                    <Merge className="w-4 h-4 text-amber-400 shrink-0" />

                    <div className="flex items-center gap-2 shrink-0" dir="ltr">
                      <div className="text-end">
                        <div className="font-bold text-slate-100">
                          {t.enums.rarities[batch.preview.rarity]} #{batch.preview.level}
                        </div>
                        <div className="text-[11px] font-mono-num font-bold text-emerald-400">
                          ⚡{batch.preview.powerRating} (+{gain})
                        </div>
                      </div>
                      <div
                        className="w-10 h-10 rounded-lg bg-[#121721] border-2 flex items-center justify-center shrink-0"
                        style={{ borderColor: RARITY_COLORS[batch.preview.rarity] }}
                      >
                        <SciFiSlotIcon slot={batch.preview.slot} className="w-5 h-5" color={RARITY_COLORS[batch.preview.rarity]} />
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="bg-amber-950/35 border border-amber-500/45 rounded-xl p-3 flex items-start gap-2.5 text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">{t.armory.autoMergeWarning}</p>
                  <p className="text-[11px] text-slate-300 font-mono-num">
                    {t.armory.autoMergeCost}: {t.armory.autoMergeZeroCost}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-700/60 bg-[#090c11] flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={isAutoMerging}
                onClick={() => setAutoMergeBatches(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#121721] hover:bg-[#1a2230] border border-slate-600/60 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isAutoMerging}
                onClick={() => {
                  if (isAutoMerging || !autoMergeBatches) return;
                  setIsAutoMerging(true);
                  try {
                    onAutoFuseBatches(autoMergeBatches);
                    setFusionIds([]);
                    setAutoMergeBatches(null);
                  } finally {
                    setIsAutoMerging(false);
                  }
                }}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 border-2 border-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{t.armory.autoMergeConfirm}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return panelContent;

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#05070b]/86 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      {panelContent}
    </div>
  );
}
