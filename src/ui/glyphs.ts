import Phaser from 'phaser';
import { RES } from '../config';

/**
 * Sprites come from Kenney's 1-Bit Pack (CC0), see CREDITS.md.
 * `public/assets/kenney/tiles.png` is the packed monochrome sheet: 16x16 tiles, 49 columns, no spacing.
 * Every sprite is addressed by [column, row] in that sheet.
 */
export const TILES_KEY = 'tiles';
export const TILES_PER_ROW = 49;

const SPRITES = {
  // heroes and enemies
  player: [25, 0],
  runner: [26, 8], // bat
  shooter: [26, 9], // witch
  brute: [30, 8], // grinning monster
  elite: [29, 8], // crocodile
  boss: [24, 7], // giant
  minion: [27, 8], // ghost
  // weapons
  g_sword: [32, 7],
  g_wand: [32, 5],
  g_dagger: [34, 6],
  // door-mat icons
  g_skull: [38, 11],
  g_heart: [39, 10],
  g_anvil: [37, 7], // hammer = weapon upgrade
  g_question: [37, 13],
  g_chest: [9, 6],
  g_door: [3, 9],
} as const;

export type SpriteKey = keyof typeof SPRITES;

export function frameOf(key: SpriteKey): number {
  const [c, r] = SPRITES[key];
  return r * TILES_PER_ROW + c;
}

export function preloadTiles(scene: Phaser.Scene): void {
  scene.load.spritesheet(TILES_KEY, 'assets/kenney/tiles.png', { frameWidth: 16, frameHeight: 16 });
}

/** Add a sprite sized in design px (16 source px = designSize). */
export function glyph(scene: Phaser.Scene, key: SpriteKey | string, x: number, y: number, designSize = 32): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, TILES_KEY, frameOf(key as SpriteKey));
  img.setScale(designSize / 16);
  return img;
}

export { RES };
