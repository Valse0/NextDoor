import { FINAL_ROOM } from '../config';
import type { WeaponId } from '../data/weapons';
import { MAX_WEAPON_LEVEL } from '../data/weapons';
import type { ColorId } from '../data/colors';
import { REWARD_COLORS } from '../data/colors';
import type { RoomTypeId } from '../data/rooms';
import { Rng, hashSeed } from './rng';

/** What a door promises about the room behind it. */
export interface DoorOffer {
  type: RoomTypeId;
  color: ColorId;
  risk: number; // 0-3 skulls
  weaponId?: WeaponId; // only for the weapon-pick doors in room 1
}

/** Everything about the current run. Systems read and change it through functions. */
export interface RunState {
  seed: number;
  roomNo: number; // room the player is standing in (1..FINAL_ROOM, 11 = boss)
  hp: number;
  maxHp: number;
  weapon: WeaponId | null;
  weaponLevel: number;
  current: DoorOffer; // the offer that led into the current room
  history: RoomTypeId[]; // types of every room entered, in order (includes the current one)
  elites: number;
  rerolls: number;
}

export function newRun(seed: number, hpRatio = 1): RunState {
  const maxHp = 100;
  return {
    seed,
    roomNo: 1,
    hp: Math.max(1, Math.round(maxHp * hpRatio)),
    maxHp,
    weapon: null,
    weaponLevel: 1,
    current: { type: 'start', color: 'neutral', risk: 0 },
    history: ['start'],
    elites: 0,
    rerolls: 2,
  };
}

/** Move the run into the room behind the chosen door and apply its immediate effects. */
export function enterRoom(run: RunState, offer: DoorOffer): void {
  if (run.roomNo === 1) {
    // Room 1 doors are weapon picks. Room 2 is always a risk-1 warm-up fight.
    run.weapon = offer.weaponId ?? 'sword';
    run.weaponLevel = 1;
    const color = new Rng(hashSeed(run.seed, 2)).pick(REWARD_COLORS);
    run.current = { type: 'combat', color, risk: 1 };
  } else {
    run.current = offer;
  }
  run.roomNo += 1;
  run.history.push(run.current.type);

  switch (run.current.type) {
    case 'heal':
      run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.4));
      break;
    case 'weapon':
      run.weaponLevel = Math.min(MAX_WEAPON_LEVEL, run.weaponLevel + 1);
      break;
    case 'elite':
      run.elites += 1;
      break;
    default:
      break;
  }
}

export function isBossReached(run: RunState): boolean {
  return run.roomNo > FINAL_ROOM;
}

/**
 * TEMPORARY (M1 only): there is no combat yet, so fights cost some HP.
 * This lets the heal-door rules be exercised. Remove in M2 when real damage exists.
 */
export function applyTempM1Damage(run: RunState): void {
  const t = run.current.type;
  if (t === 'combat') run.hp = Math.max(1, run.hp - run.current.risk * 8);
  else if (t === 'elite') run.hp = Math.max(1, run.hp - 22);
}
