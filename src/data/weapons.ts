export type WeaponId = 'sword' | 'wand' | 'dagger' | 'bow' | 'mace' | 'axe';

export interface WeaponLevel {
  dmg: number; // multiplier on base damage
  interval: number; // seconds between attacks
  arcDeg?: number; // arc weapons: width of the swing (360 = spin)
  range?: number; // overrides the weapon range at this level
  bolts?: number; // bolt weapons: projectiles per shot
  pierce?: number; // bolt weapons: enemies a projectile passes through
  critBonus?: number;
  healOnKill?: number; // hp healed per kill
  knockback?: number; // design px pushed per hit
}

export interface WeaponDef {
  id: WeaponId;
  name: string; // Turkish display name
  icon: string; // sprite key
  blurb: string;
  kind: 'arc' | 'bolt';
  bolt?: 'comet' | 'arrow';
  boltSpeed?: number;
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
      { dmg: 1.0, interval: 0.6, arcDeg: 110, knockback: 6 },
      { dmg: 1.1, interval: 0.58, arcDeg: 160, knockback: 6 },
      { dmg: 1.2, interval: 0.55, arcDeg: 360, knockback: 8 },
    ],
  },
  wand: {
    id: 'wand',
    name: 'ASA',
    icon: 'g_wand',
    blurb: 'Uzaktan ateş topu',
    kind: 'bolt',
    bolt: 'comet',
    boltSpeed: 270,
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
  bow: {
    id: 'bow',
    name: 'YAY',
    icon: 'g_bow',
    blurb: 'Uzun menzil, delip geçer',
    kind: 'bolt',
    bolt: 'arrow',
    boltSpeed: 380,
    range: 180,
    levels: [
      { dmg: 1.0, interval: 0.74, bolts: 1, pierce: 1 },
      { dmg: 1.1, interval: 0.7, bolts: 1, pierce: 2 },
      { dmg: 1.1, interval: 0.66, bolts: 2, pierce: 3 },
    ],
  },
  mace: {
    id: 'mace',
    name: 'TOPUZ',
    icon: 'g_mace',
    blurb: 'Öldürdükçe iyileş',
    kind: 'arc',
    range: 52,
    levels: [
      { dmg: 0.95, interval: 0.56, arcDeg: 140, healOnKill: 2, knockback: 10 },
      { dmg: 1.0, interval: 0.54, arcDeg: 180, healOnKill: 3, knockback: 10 },
      { dmg: 1.05, interval: 0.52, arcDeg: 220, healOnKill: 4, knockback: 12 },
    ],
  },
  axe: {
    id: 'axe',
    name: 'BALTA',
    icon: 'g_axe',
    blurb: 'Yavaş, dev dönen vuruş',
    kind: 'arc',
    range: 54,
    levels: [
      { dmg: 1.7, interval: 0.95, arcDeg: 360, knockback: 20 },
      { dmg: 1.85, interval: 0.9, arcDeg: 360, range: 62, knockback: 22 },
      { dmg: 2.0, interval: 0.85, arcDeg: 360, range: 70, knockback: 24 },
    ],
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const MAX_WEAPON_LEVEL = 3;
