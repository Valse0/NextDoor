import Phaser from 'phaser';
import { COLOR, H, RES, W } from '../config';
import { preloadArt } from '../ui/glyphs';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const cam = this.cameras.main;
    cam.setZoom(RES);
    cam.centerOn(W / 2, H / 2);
    const bar = this.add.graphics();
    this.load.on('progress', (v: number) => {
      bar.clear();
      bar.lineStyle(2, COLOR.black, 1).strokeRect(W / 2 - 80, H / 2 - 6, 160, 12);
      bar.fillStyle(COLOR.black, 1).fillRect(W / 2 - 78, H / 2 - 4, 156 * v, 8);
    });
    preloadArt(this);
  }

  create(): void {
    // small generated textures: player arrow
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.lineStyle(4, COLOR.black, 1).lineBetween(4, 8, 40, 8);
    g.fillStyle(COLOR.black, 1).fillTriangle(48, 8, 36, 1, 36, 15);
    g.lineStyle(3, COLOR.black, 1).lineBetween(2, 2, 10, 8).lineBetween(2, 14, 10, 8);
    g.generateTexture('arrow', 50, 16);
    g.destroy();
    this.scene.start(new URLSearchParams(window.location.search).has('skipmenu') ? 'Run' : 'Menu');
  }
}
