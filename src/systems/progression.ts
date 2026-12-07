import { FINAL_ROOM } from '../config';
import type { WeaponId } from '../data/weapons';
import { MAX_WEAPON_LEVEL } from '../data/weapons';
import type { ColorId } from '../data/colors';
import type { UpgradeId } from '../data/upgrades';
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
  upgrades: Partial<Record<UpgradeId, number>>; // level per upgrade (max 3)
  kills: number;
  maxHpBonus: number; // permanent max HP changes from events (can be negative)
  eventId: 'altar' | 'merchant' | null; // which event the current event room holds
}

export type EventId = 'altar' | 'merchant';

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
    upgrades: {},
    kills: 0,
    maxHpBonus: 0,
    eventId: null,
  };
}

/** Test helper (?room=N): jump straight into room N with the starter weapon. */
export function startAt(run: RunState, roomNo: number): void {
  run.weapon = 'sword';
  run.weaponLevel = 1;
  run.roomNo = roomNo;
  run.current = roomNo > FINAL_ROOM ? { type: 'boss', color: 'neutral', risk: 3 } : { type: 'combat', color: 'red', risk: 2 };
  run.history = ['start', ...Array.from({ length: roomNo - 1 }, () => run.current.type)];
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
  run.eventId = run.current.type === 'event' ? (new Rng(hashSeed(run.seed, 300 + run.roomNo)).chance(0.5) ? 'altar' : 'merchant') : null;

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
