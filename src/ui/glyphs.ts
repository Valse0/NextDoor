import Phaser from 'phaser';

/**
 * All art comes from one atlas cut out of the drawings in assets-src/ (see scripts/extract-art.py).
 * Frames are addressed by name, e.g. 'bat', 'hero_knight', 'u_heart'.
 */
export const ART = 'art';

/** Old short names still used by data files and UI. */
const ALIAS: Record<string, string> = {
  g_sword: 'u_sword',
  g_wand: 'u_fire',
  g_dagger: 'i_dagger',
  g_bow: 'u_bow',
  g_mace: 'u_mace',
  g_axe: 'u_axe',
  g_skull: 'u_skull',
  g_heart: 'u_heart',
  g_anvil: 'i_hammer',
  g_question: 'u_question',
  g_chest: 'u_chest',
  g_door: 'u_door',
};

export function frameName(key: string): string {
  return ALIAS[key] ?? key;
}

export function preloadArt(scene: Phaser.Scene): void {
  scene.load.atlas(ART, 'assets/art/atlas.png', 'assets/art/atlas.json');
}

/** Add a sprite that fits inside a `size` x `size` box (design px). */
export function glyph(scene: Phaser.Scene, key: string, x: number, y: number, size = 32): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, ART, frameName(key));
  fitTo(img, size);
  return img;
}

/** Scale an image so its longest side is `size` design px. */
export function fitTo(img: Phaser.GameObjects.Image, size: number): Phaser.GameObjects.Image {
  const f = img.frame;
  img.setScale(size / Math.max(f.width, f.height));
  return img;
}

/** Scale factor that makes the given frame `h` design px tall. */
export function scaleForHeight(scene: Phaser.Scene, frame: string, h: number): number {
  const f = scene.textures.getFrame(ART, frameName(frame));
  return f ? h / f.height : 1;
}
