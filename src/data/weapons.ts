export type WeaponId = 'sword' | 'wand' | 'dagger';

export interface WeaponDef {
  id: WeaponId;
  name: string; // Turkish display name
  icon: string; // glyph texture key
  blurb: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  sword: { id: 'sword', name: 'KILIÇ', icon: 'g_sword', blurb: 'Yakın yay vuruşu' },
  wand: { id: 'wand', name: 'ASA', icon: 'g_wand', blurb: 'Uzaktan mermi' },
  dagger: { id: 'dagger', name: 'HANÇER', icon: 'g_dagger', blurb: 'Hızlı, kritik' },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const MAX_WEAPON_LEVEL = 3;
