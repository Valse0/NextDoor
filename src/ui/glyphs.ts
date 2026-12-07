import Phaser from 'phaser';
import { RES } from '../config';

// 8x8 pixel glyphs. '0' = black pixel, '1' = white pixel, '.' = transparent.
// TEMPORARY look: these will be replaced by Kenney 1-Bit Pack sprites once the pack is in public/assets.
const GLYPHS: Record<string, string[]> = {
  g_sword: ['......00', '.....000', '....000.', '...000..', '0.000...', '.000....', '.00.....', '0..0....'],
  g_wand: ['.....000', '....0110', '.....000', '....0...', '...0....', '..0.....', '.0......', '0.......'],
  g_dagger: ['.......0', '......00', '.....00.', '....00..', '..0.0...', '..000...', '.0.0....', '0.......'],
  g_skull: ['.000000.', '00000000', '0.0000.0', '0.0000.0', '00000000', '.00..00.', '..0000..', '..0..0..'],
  g_heart: ['.00..00.', '00000000', '00000000', '00000000', '.000000.', '..0000..', '...00...', '........'],
  g_anvil: ['00000000', '.0000000', '..00000.', '...000..', '...000..', '..00000.', '.0000000', '........'],
  g_question: ['..0000..', '.00..00.', '.....00.', '....00..', '...00...', '...00...', '........', '...00...'],
  g_chest: ['.000000.', '00000000', '0......0', '00000000', '0..00..0', '0..00..0', '00000000', '........'],
  g_door: ['..0000..', '.000000.', '.0....0.', '.0....0.', '.0....0.', '.0...00.', '.0....0.', '00000000'],
  player: ['..0000..', '.000000.', '.0.00.0.', '.000000.', '..0000..', '0.0000.0', '..0..0..', '.00..00.'],
};

export const GLYPH_KEYS = Object.keys(GLYPHS);

/** Dev-pixels per glyph cell. 6 dev px at RES 2 = 3 design px per cell (24 px sprite). */
const DEV_PX = 6;

export function makeGlyphTextures(scene: Phaser.Scene): void {
  for (const key of GLYPH_KEYS) {
    scene.textures.generate(key, {
      data: GLYPHS[key],
      pixelWidth: DEV_PX,
      pixelHeight: DEV_PX,
      palette: { 0: '#111111', 1: '#ffffff' } as unknown as Phaser.Types.Create.Palette,
    });
  }
}

/** Add a glyph image sized in design units (cell = 3 design px by default). */
export function glyph(scene: Phaser.Scene, key: string, x: number, y: number, designSize = 24): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, key);
  img.setScale(designSize / (8 * DEV_PX));
  return img;
}

export function glyphFor(key: string, designSize = 24): { key: string; size: number } {
  return { key, size: designSize };
}

export { RES };
