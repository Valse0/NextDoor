import type { RewardColorId } from '../data/colors';
import { UPGRADES, type UpgradeId } from '../data/upgrades';
import { WEAPONS } from '../data/weapons';
import type { RunState } from './progression';

/** Everything combat needs to know about the player, derived from the run (weapon + upgrades). */
export interface Stats {
  maxHp: number;
  damage: number; // per hit, before crit
  interval: number; // seconds between attacks
  range: number;
  kind: 'arc' | 'bolt';
  arcDeg: number;
  bolts: number;
  bolt: 'comet' | 'arrow';
  boltSpeed: number;
  pierce: number; // extra enemies a projectile passes through
  knockback: number;
  speed: number;
  critChance: number;
  critMult: number;
  dashCooldown: number;
  dashCharges: number;
  taken: number; // damage taken multiplier
  roomHeal: number; // fraction of max hp healed when changing rooms
  lifeOnKill: number;
  shockPct: number; // dash-end shock, fraction of damage (0 = none)
  shockRadius: number;
  chainBounces: number;
  chainPct: number;
  chainCanCrit: boolean;
  echoEvery: number; // 0 = off
  echoHeals: boolean;
  pullPct: number;
  pullRadius: number;
  slipBonus: number; // attack speed bonus after a dash
}

export function colorLevels(run: RunState): Record<RewardColorId, number> {
  const out: Record<RewardColorId, number> = { red: 0, blue: 0, green: 0, purple: 0 };
  for (const [id, lvl] of Object.entries(run.upgrades) as [UpgradeId, number][]) out[UPGRADES[id].color] += lvl;
  return out;
}

export function computeStats(run: RunState): Stats {
  const lv = (id: UpgradeId): number => run.upgrades[id] ?? 0;
  const w = WEAPONS[run.weapon ?? 'sword'];
  const wl = w.levels[Math.min(2, Math.max(0, run.weaponLevel - 1))];
  const mastery = colorLevels(run);

  let damage = 10 * wl.dmg;
  damage *= 1 + 0.12 * lv('sharp');
  damage *= 1 + 0.35 * lv('glass');
  damage *= 1 - 0.1 * lv('drunk');
  if (mastery.red >= 3) damage *= 1.1;

  let interval = wl.interval;
  interval *= 1 - 0.1 * lv('quick');
  interval *= 1 + 0.1 * lv('pull');
  interval = Math.max(0.15, interval);

  let speed = 140 * (1 + 0.08 * lv('nimble')) * (1 + 0.2 * lv('drunk'));
  if (mastery.blue >= 3) speed *= 1.1;

  let maxHp = 100 + 15 * lv('heart') + run.maxHpBonus;
  maxHp *= 1 - 0.2 * lv('glass');
  maxHp *= 1 - 0.15 * lv('bloodprice');
  if (mastery.green >= 3) maxHp *= 1.15;
  maxHp = Math.max(30, Math.round(maxHp));

  const specialBoost = mastery.purple >= 5 ? 1.5 : mastery.purple >= 3 ? 1.25 : 1;
  const areaBoost = mastery.purple >= 5 ? 1.3 : 1;
  const slipSynergy = lv('slip') > 0 ? 1.3 : 1;

  return {
    maxHp,
    damage,
    interval,
    range: wl.range ?? w.range,
    kind: w.kind,
    arcDeg: wl.arcDeg ?? 90,
    bolts: wl.bolts ?? 1,
    bolt: w.bolt ?? 'comet',
    boltSpeed: w.boltSpeed ?? 270,
    pierce: wl.pierce ?? 0,
    knockback: wl.knockback ?? 0,
    speed,
    critChance: Math.min(0.95, 0.05 + 0.08 * lv('crit') + (wl.critBonus ?? 0)),
    critMult: mastery.red >= 5 ? 2.5 : 2,
    dashCooldown: 1.2 * (1 - 0.15 * lv('lightdash')) * (mastery.blue >= 5 ? 0.85 : 1),
    dashCharges: mastery.blue >= 5 ? 2 : 1,
    taken: Math.max(0.2, 1 - 0.08 * lv('shell')),
    roomHeal: 0.06 * lv('renew') + (mastery.green >= 5 ? 0.1 : 0),
    lifeOnKill: lv('bloodprice') + (wl.healOnKill ?? 0),
    shockPct: lv('shock') > 0 ? (0.6 + 0.3 * (lv('shock') - 1)) * specialBoost : 0,
    shockRadius: lv('shock') > 0 ? (50 + 10 * lv('shock')) * slipSynergy * areaBoost : 0,
    chainBounces: lv('chain'),
    chainPct: 0.5 * specialBoost,
    chainCanCrit: lv('crit') > 0,
    echoEvery: lv('echo') > 0 ? 6 - lv('echo') : 0,
    echoHeals: lv('echo') > 0 && lv('bloodprice') > 0,
    pullPct: 0.5 * lv('pull') * specialBoost,
    pullRadius: lv('pull') > 0 ? 45 * areaBoost : 0,
    slipBonus: 0.2 * lv('slip'),
  };
}

/** Recalculate max HP after upgrades change; clamps current HP. */
export function refreshRunStats(run: RunState): Stats {
  const st = computeStats(run);
  run.maxHp = st.maxHp;
  run.hp = Math.min(run.hp, run.maxHp);
  return st;
}
