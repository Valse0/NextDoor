import Phaser from 'phaser';
import { preloadTiles } from '../ui/glyphs';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    preloadTiles(this);
  }

  create(): void {
    this.scene.start(new URLSearchParams(window.location.search).has('skipmenu') ? 'Run' : 'Menu');
  }
}
