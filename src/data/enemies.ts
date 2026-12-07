import type { SpriteKey } from '../ui/glyphs';

export type EnemyId = 'runner' | 'shooter' | 'brute' | 'elite' | 'boss';

export interface EnemyDef {
  id: EnemyId;
  name: string;
  sprite: SpriteKey;
  size: number; // design px (multiple of 8 keeps pixels crisp)
  hp: number;
  speed: number;
  dmg: number;
  radius: number; // body radius for hits
  threat: number; // budget cost
  minRoom: number; // first room it can appear in
  weight: number; // spawn weight
}

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  runner: { id: 'runner', name: 'Koşucu', sprite: 'runner', size: 24, hp: 18, speed: 80, dmg: 9, radius: 10, threat: 1, minRoom: 2, weight: 5 },
  shooter: { id: 'shooter', name: 'Atıcı', sprite: 'shooter', size: 32, hp: 24, speed: 42, dmg: 9, radius: 11, threat: 2, minRoom: 3, weight: 3 },
  brute: { id: 'brute', name: 'Dev', sprite: 'brute', size: 48, hp: 75, speed: 42, dmg: 18, radius: 17, threat: 3, minRoom: 4, weight: 2 },
  elite: { id: 'elite', name: 'Elit', sprite: 'elite', size: 64, hp: 230, speed: 50, dmg: 24, radius: 22, threat: 8, minRoom: 99, weight: 0 },
  boss: { id: 'boss', name: 'Kapıcı', sprite: 'boss', size: 96, hp: 900, speed: 30, dmg: 22, radius: 34, threat: 99, minRoom: 99, weight: 0 },
};

export const SPAWNABLE: EnemyId[] = ['runner', 'shooter', 'brute'];

export type EliteMod = 'fast' | 'armored' | 'volley';
export const ELITE_MODS: EliteMod[] = ['fast', 'armored', 'volley'];
