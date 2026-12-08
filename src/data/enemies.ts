export type EnemyId =
  | 'runner' | 'shooter' | 'brute' | 'slime' | 'slimelet' | 'ghost' | 'skeleton' | 'spider' | 'spiderling'
  | 'wolf' | 'brood' | 'fiend' | 'banshee'
  | 'boss';

export interface EnemyDef {
  id: EnemyId;
  name: string;
  frames: string[]; // atlas frames; more than one = looping animation
  fps?: number;
  size: number; // display height in design px
  hp: number;
  speed: number;
  dmg: number;
  radius: number; // body radius for hits
  threat: number; // budget cost (0 = never rolled, only summoned)
  minRoom: number; // first room it can appear in
  weight: number; // spawn weight
  elite?: boolean;
  float?: boolean; // hovers (gentle sway instead of a walk bob)
}

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  // regular
  runner: { id: 'runner', name: 'Yarasa', frames: ['bat'], size: 24, hp: 18, speed: 80, dmg: 9, radius: 10, threat: 1, minRoom: 2, weight: 5, float: true },
  shooter: { id: 'shooter', name: 'Göz', frames: ['eye'], size: 30, hp: 24, speed: 42, dmg: 9, radius: 11, threat: 2, minRoom: 3, weight: 3, float: true },
  brute: { id: 'brute', name: 'Dev', frames: ['demon'], size: 46, hp: 75, speed: 42, dmg: 18, radius: 17, threat: 3, minRoom: 4, weight: 2 },
  slime: { id: 'slime', name: 'Balçık', frames: ['slime'], size: 22, hp: 30, speed: 40, dmg: 9, radius: 12, threat: 2, minRoom: 3, weight: 3 },
  slimelet: { id: 'slimelet', name: 'Balçıkçık', frames: ['slime'], size: 13, hp: 9, speed: 55, dmg: 6, radius: 7, threat: 0, minRoom: 99, weight: 0 },
  ghost: { id: 'ghost', name: 'Hayalet', frames: ['ghost_0', 'ghost_1'], fps: 3, size: 30, hp: 22, speed: 55, dmg: 10, radius: 10, threat: 2, minRoom: 4, weight: 2, float: true },
  skeleton: { id: 'skeleton', name: 'İskelet', frames: ['skel_0', 'skel_1'], fps: 4, size: 32, hp: 28, speed: 34, dmg: 8, radius: 11, threat: 2, minRoom: 5, weight: 2 },
  spider: { id: 'spider', name: 'Örümcek', frames: ['spider_1'], size: 26, hp: 16, speed: 50, dmg: 8, radius: 11, threat: 1, minRoom: 6, weight: 2 },
  spiderling: { id: 'spiderling', name: 'Yavru', frames: ['spider'], size: 17, hp: 8, speed: 85, dmg: 6, radius: 7, threat: 0, minRoom: 99, weight: 0 },
  // elites: each has its own attack kit (src/systems/elites.ts)
  wolf: { id: 'wolf', name: 'KURT', frames: ['wolf'], size: 62, hp: 260, speed: 58, dmg: 22, radius: 21, threat: 8, minRoom: 99, weight: 0, elite: true },
  brood: { id: 'brood', name: 'ÖRÜMCEK ANA', frames: ['broodmother'], size: 66, hp: 240, speed: 42, dmg: 18, radius: 23, threat: 8, minRoom: 99, weight: 0, elite: true },
  fiend: { id: 'fiend', name: 'BOYNUZLU', frames: ['fiend'], size: 66, hp: 290, speed: 46, dmg: 24, radius: 22, threat: 8, minRoom: 99, weight: 0, elite: true },
  banshee: { id: 'banshee', name: 'AĞITÇI', frames: ['banshee'], size: 64, hp: 220, speed: 38, dmg: 16, radius: 19, threat: 8, minRoom: 99, weight: 0, elite: true, float: true },
  // the boss
  boss: { id: 'boss', name: 'KAPICI', frames: ['keeper'], size: 104, hp: 900, speed: 30, dmg: 22, radius: 34, threat: 99, minRoom: 99, weight: 0 },
};

export const SPAWNABLE: EnemyId[] = ['runner', 'shooter', 'brute', 'slime', 'ghost', 'skeleton', 'spider'];
export const ELITE_KINDS: EnemyId[] = ['wolf', 'brood', 'fiend', 'banshee'];
