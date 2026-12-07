import Phaser from 'phaser';
import { makeGlyphTextures } from '../ui/glyphs';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    makeGlyphTextures(this);
    this.scene.start('Run');
  }
}
