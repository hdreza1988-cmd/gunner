import { MissionPeriod, MissionProgressItem } from '../types/game';

export function getMissionCycleKey(period: MissionPeriod, now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  if (period === 'daily') return `${y}-${m}-${d}`;
  if (period === 'weekly') {
    const tmp = new Date(Date.UTC(y, now.getUTCMonth(), now.getUTCDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((tmp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
  return `${y}-${m}`;
}

export function getCycleTimeRemainingMs(period: MissionPeriod, now = new Date()): number {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();

  if (period === 'daily') {
    const next = Date.UTC(y, m, d + 1, 0, 0, 0);
    return Math.max(0, next - now.getTime());
  }
  if (period === 'weekly') {
    const day = now.getUTCDay() || 7;
    const daysUntilMonday = 8 - day;
    const next = Date.UTC(y, m, d + daysUntilMonday, 0, 0, 0);
    return Math.max(0, next - now.getTime());
  }
  const next = Date.UTC(y, m + 1, 1, 0, 0, 0);
  return Math.max(0, next - now.getTime());
}

export function generateMissionsForPeriod(period: MissionPeriod, highestStage: number): MissionProgressItem[] {
  const scale = Math.max(1, Math.floor(1 + highestStage * 0.25));
  if (period === 'daily') {
    return [
      {
        id: 'daily_kills',
        period: 'daily',
        title: 'Perimeter Sweep',
        description: `Eliminate ${25 * scale} hostile combatants in active operations.`,
        metric: 'kills',
        target: 25 * scale,
        progress: 0,
        claimed: false,
        rewardCoins: 180 * scale,
        rewardGems: 4,
        rewardScore: 250,
        rewardMaterials: 4,
      },
      {
        id: 'daily_elites',
        period: 'daily',
        title: 'Officer Neutralization',
        description: `Defeat ${2 + Math.floor(scale / 2)} Elite or Key Carrier enemies.`,
        metric: 'elites_killed',
        target: 2 + Math.floor(scale / 2),
        progress: 0,
        claimed: false,
        rewardCoins: 240 * scale,
        rewardGems: 6,
        rewardScore: 350,
        rewardMaterials: 6,
      },
      {
        id: 'daily_stage',
        period: 'daily',
        title: 'Sector Extraction',
        description: 'Complete 1 timed stage with Boss defeated.',
        metric: 'stages_completed',
        target: 1,
        progress: 0,
        claimed: false,
        rewardCoins: 300 * scale,
        rewardGems: 8,
        rewardScore: 500,
        rewardMaterials: 8,
      },
      {
        id: 'daily_coins',
        period: 'daily',
        title: 'War Chest Requisition',
        description: `Collect ${350 * scale} Coins during field deployments.`,
        metric: 'coins_earned',
        target: 350 * scale,
        progress: 0,
        claimed: false,
        rewardCoins: 220,
        rewardGems: 5,
        rewardScore: 200,
        rewardMaterials: 5,
      },
    ];
  }

  if (period === 'weekly') {
    return [
      {
        id: 'weekly_stages',
        period: 'weekly',
        title: 'Campaign Push',
        description: 'Complete 5 timed stages across any sector.',
        metric: 'stages_completed',
        target: 5,
        progress: 0,
        claimed: false,
        rewardCoins: 1200,
        rewardGems: 35,
        rewardScore: 1800,
        rewardMaterials: 22,
      },
      {
        id: 'weekly_bosses',
        period: 'weekly',
        title: 'Command Decapitation',
        description: 'Defeat 4 Stage Bosses.',
        metric: 'bosses_killed',
        target: 4,
        progress: 0,
        claimed: false,
        rewardCoins: 1400,
        rewardGems: 45,
        rewardScore: 2200,
        rewardMaterials: 25,
      },
      {
        id: 'weekly_ruins',
        period: 'weekly',
        title: 'Vault Breacher',
        description: 'Unlock 2 Hidden Ruins using recovered Keys.',
        metric: 'ruins_opened',
        target: 2,
        progress: 0,
        claimed: false,
        rewardCoins: 1000,
        rewardGems: 40,
        rewardScore: 1600,
        rewardMaterials: 30,
      },
    ];
  }

  return [
    {
      id: 'monthly_stages',
      period: 'monthly',
      title: 'Theater Dominance',
      description: 'Complete 18 stages during the current monthly campaign.',
      metric: 'stages_completed',
      target: 18,
      progress: 0,
      claimed: false,
      rewardCoins: 4500,
      rewardGems: 140,
      rewardScore: 6500,
      rewardMaterials: 80,
    },
    {
      id: 'monthly_kills',
      period: 'monthly',
      title: 'Apex Operator',
      description: 'Eliminate 650 hostile forces.',
      metric: 'kills',
      target: 650,
      progress: 0,
      claimed: false,
      rewardCoins: 3800,
      rewardGems: 110,
      rewardScore: 5200,
      rewardMaterials: 65,
    },
    {
      id: 'monthly_upgrades',
      period: 'monthly',
      title: 'Ordnance Master',
      description: 'Perform 12 weapon or character upgrades.',
      metric: 'weapons_upgraded',
      target: 12,
      progress: 0,
      claimed: false,
      rewardCoins: 3200,
      rewardGems: 120,
      rewardScore: 4500,
      rewardMaterials: 75,
    },
  ];
}
