import { FINAL_ROOM } from '../config';
import { REWARD_COLORS, type ColorId, type RewardColorId } from '../data/colors';
import { COMBAT_RISK_WEIGHTS, PICKABLE_TYPES, ROOM_TYPES, type RoomTypeId } from '../data/rooms';
import { MAX_WEAPON_LEVEL, WEAPON_IDS } from '../data/weapons';
import { DoorOffer, RunState } from './progression';
import { Rng, hashSeed } from './rng';

/**
 * Builds the door offers shown in the current room. Each offer describes the NEXT room.
 * Deterministic: same seed + same run state => same doors.
 * Rules live in docs/GAME_DESIGN.md section 3.
 */
export function generateOffers(run: RunState): DoorOffer[] {
  const target = run.roomNo + 1;
  const rng = new Rng(hashSeed(run.seed, 100 + target));

  if (run.roomNo === 1) return weaponPicks(rng);
  if (target > FINAL_ROOM + 1) return [];
  if (target === FINAL_ROOM + 1) return [{ type: 'boss', color: 'neutral', risk: 3 }];

  let pair: DoorOffer[];
  if (target === 5) pair = fixedElitePair(run, rng);
  else if (target === FINAL_ROOM) pair = prepPair(run, rng);
  else pair = generalPair(run, target, rng);

  return rng.chance(0.5) ? pair : [pair[1], pair[0]];
}

function weaponPicks(rng: Rng): DoorOffer[] {
  const pool = [...WEAPON_IDS];
  const a = pool.splice(rng.int(0, pool.length - 1), 1)[0];
  const b = pool.splice(rng.int(0, pool.length - 1), 1)[0];
  return [a, b].map((weaponId) => ({ type: 'weapon' as const, color: 'neutral' as const, risk: 0, weaponId }));
}

/**
 * Room 5 is the fixed elite room: both doors are elites (risk 3 and risk 2), so the choice is the reward color.
 * Exception: when HP is below 40% one door becomes a heal room, so the player is never forced into an elite nearly dead.
 */
function fixedElitePair(run: RunState, rng: Rng): DoorOffer[] {
  const [c1, c2] = twoDifferentColors(rng);
  if (run.hp / run.maxHp < 0.4) return [makeOffer('heal', 0, 'green'), { type: 'elite', color: c1 === 'green' ? c2 : c1, risk: 2 }];
  return [
    { type: 'elite', color: c1, risk: 3 },
    { type: 'elite', color: c2, risk: 2 },
  ];
}

/** Room 10: calm preparation room. Heal vs weapon upgrade (or an event if the weapon is maxed). */
function prepPair(run: RunState, rng: Rng): DoorOffer[] {
  const second: RoomTypeId = run.weaponLevel >= MAX_WEAPON_LEVEL ? 'event' : 'weapon';
  return [makeOffer('heal', 0, 'green'), makeOffer(second, 0, 'neutral')];
}

function generalPair(run: RunState, target: number, rng: Rng): DoorOffer[] {
  const hpRatio = run.hp / run.maxHp;
  const leavingElite = run.current.type === 'elite';
  const forceHeal = leavingElite || hpRatio < 0.4;

  const combatStreak = trailingCount(run.history, 'combat');
  const eligible = PICKABLE_TYPES.filter((t) => {
    if (t === 'combat') return combatStreak < 2;
    if (t === 'elite') return target >= 7 && run.elites < 2; // room 5 is the fixed elite, so at most one more
    if (t === 'weapon') return run.weaponLevel < MAX_WEAPON_LEVEL;
    return true;
  });

  const weight = (t: RoomTypeId): number => {
    if (t === 'heal') return hpRatio < 0.7 ? 22 : hpRatio < 1 ? 10 : 2;
    return ROOM_TYPES[t].weight;
  };

  let best: DoorOffer[] = [];
  for (let attempt = 0; attempt < 12; attempt++) {
    const first: RoomTypeId = forceHeal ? 'heal' : rng.weighted(eligible, weight);
    const rest = eligible.filter((t) => t !== first);
    const second = rng.weighted(rest, weight);

    const risks = [pickRisk(first, target, rng), pickRisk(second, target, rng)];
    const [c1, c2] = pickColors(first, second, rng);
    best = [makeOffer(first, risks[0], c1), makeOffer(second, risks[1], c2)];

    if (target < 4) return best; // early rooms: gentle, no balance rule
    const scores = best.map(score);
    const spread = Math.max(...scores) - Math.min(...scores);
    const hasSafe = scores.some((s) => s <= 1);
    const hasRisky = scores.some((s) => s >= 2);
    if (spread >= 1 && hasSafe && hasRisky) return best;
  }
  return best;
}

function score(o: DoorOffer): number {
  return o.type === 'combat' ? o.risk : ROOM_TYPES[o.type].riskScore;
}

function pickRisk(type: RoomTypeId, target: number, rng: Rng): number {
  if (type === 'combat') {
    if (target <= 3) return 1;
    return rng.weighted([1, 2, 3], (r) => COMBAT_RISK_WEIGHTS[r]);
  }
  return ROOM_TYPES[type].risk;
}

function makeOffer(type: RoomTypeId, risk: number, color: ColorId): DoorOffer {
  return { type, risk, color };
}

/** Pick colors for two doors: fixed colors stay, random ones avoid the other door's color. */
function pickColors(a: RoomTypeId, b: RoomTypeId, rng: Rng): [ColorId, ColorId] {
  const fixedA = fixedColor(a);
  const fixedB = fixedColor(b);
  let ca: ColorId = fixedA ?? 'neutral';
  let cb: ColorId = fixedB ?? 'neutral';

  if (!fixedA) ca = rng.pick(REWARD_COLORS.filter((c) => c !== cb));
  if (!fixedB) cb = rng.pick(REWARD_COLORS.filter((c) => c !== ca));
  return [ca, cb];
}

function fixedColor(type: RoomTypeId): ColorId | null {
  const c = ROOM_TYPES[type].color;
  return c === 'any' ? null : c;
}

function twoDifferentColors(rng: Rng): [RewardColorId, RewardColorId] {
  const pool = [...REWARD_COLORS];
  const a = pool.splice(rng.int(0, pool.length - 1), 1)[0];
  const b = pool[rng.int(0, pool.length - 1)];
  return [a, b];
}

function trailingCount(history: RoomTypeId[], type: RoomTypeId): number {
  let n = 0;
  for (let i = history.length - 1; i >= 0 && history[i] === type; i--) n++;
  return n;
}
