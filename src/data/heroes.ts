import type { WeaponId } from './weapons';

/** Every starting weapon comes with its own hero (picked through the two doors of room 1). */
export interface HeroDef {
  name: string; // Turkish
  portrait: string; // big drawing for doors and menus
  walk: string[]; // animation frames while moving (all face right)
  attack: string; // frame shown for a moment when attacking
  dash: string; // frame shown while dashing
  height: number; // display height of walk[0] in design px
}

export const HEROES: Record<WeaponId, HeroDef> = {
  sword: { name: 'SAVAŞÇI', portrait: 'hero_knight', walk: ['knight_0', 'knight_1'], attack: 'knight_a', dash: 'knight_b', height: 36 },
  wand: { name: 'BÜYÜCÜ', portrait: 'hero_wizard', walk: ['wizard_0', 'wizard_1', 'wizard_2'], attack: 'wizard_a', dash: 'wizard_b', height: 35 },
  dagger: { name: 'HAYDUT', portrait: 'hero_rogue', walk: ['rogue_0', 'rogue_1', 'rogue_2'], attack: 'rogue_a', dash: 'rogue_d', height: 35 },
  bow: { name: 'OKÇU', portrait: 'hero_archer', walk: ['archer_0', 'archer_1'], attack: 'archer_a', dash: 'archer_b', height: 35 },
  mace: { name: 'ŞİFACI', portrait: 'hero_healer', walk: ['healer_0'], attack: 'healer_a', dash: 'healer_0', height: 35 },
  axe: { name: 'BARBAR', portrait: 'hero_barb', walk: ['barb_0'], attack: 'barb_a', dash: 'barb_0', height: 36 },
};

/** Before the first door the player is a nameless hooded wanderer. */
export const WANDERER: HeroDef = { name: 'YOLCU', portrait: 'wander_0', walk: ['wander_0', 'wander_1', 'wander_2'], attack: 'wander_0', dash: 'wander_1', height: 32 };
