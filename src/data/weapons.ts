export type WeaponId = 'sword' | 'wand' | 'dagger';

export interface WeaponLevel {
  dmg: number; // multiplier on base damage
  interval: number; // seconds between attacks
  arcDeg?: number; // arc weapons: width of the swing
  bolts?: number; // bolt weapons: projectiles per shot
  critBonus?: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string; // Turkish display name
  icon: string; // sprite key
  blurb: string;
  kind: 'arc' | 'bolt';
  range: number; // auto-aim range in design px (melee: swing radius)
  levels: [WeaponLevel, WeaponLevel, WeaponLevel];
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  sword: {
    id: 'sword',
    name: 'KILIÇ',
    icon: 'g_sword',
    blurb: 'Yakın yay vuruşu',
    kind: 'arc',
    range: 60,
    levels: [
      { dmg: 1.0, interval: 0.6, arcDeg: 110 },
      { dmg: 1.1, interval: 0.58, arcDeg: 160 },
      { dmg: 1.2, interval: 0.55, arcDeg: 360 },
    ],
  },
  wand: {
    id: 'wand',
    name: 'ASA',
    icon: 'g_wand',
    blurb: 'Uzaktan mermi',
    kind: 'bolt',
    range: 150,
    levels: [
      { dmg: 0.85, interval: 0.65, bolts: 1 },
      { dmg: 0.8, interval: 0.62, bolts: 2 },
      { dmg: 0.75, interval: 0.6, bolts: 3 },
    ],
  },
  dagger: {
    id: 'dagger',
    name: 'HANÇER',
    icon: 'g_dagger',
    blurb: 'Hızlı, kritik',
    kind: 'arc',
    range: 44,
    levels: [
      { dmg: 0.55, interval: 0.32, arcDeg: 80, critBonus: 0.1 },
      { dmg: 0.6, interval: 0.28, arcDeg: 90, critBonus: 0.18 },
      { dmg: 0.65, interval: 0.25, arcDeg: 100, critBonus: 0.28 },
    ],
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const MAX_WEAPON_LEVEL = 3;
