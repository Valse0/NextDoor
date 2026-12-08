import Phaser from 'phaser';
import { COLOR, H, RES, W } from '../config';
import { HEROES, WANDERER } from '../data/heroes';
import { audio } from '../systems/audio';
import { frameButton } from '../ui/frame';
import { ART, glyph } from '../ui/glyphs';
import { makeText } from '../ui/text';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setZoom(RES);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor(0xffffff);

    // the big door logo with the wanderer in front of it
    const arch = this.add.image(W / 2, 250, ART, 'archdoor').setOrigin(0.5, 1);
    arch.setScale(150 / arch.frame.width);
    const g = this.add.graphics();
    g.lineStyle(3, COLOR.black, 1).lineBetween(40, 250, W - 40, 250);
    const wand = glyph(this, WANDERER.walk[0], W / 2, 228, 44);
    this.tweens.add({ targets: wand, y: 224, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    makeText(this, W / 2, 286, 'THE NEXT DOOR', { size: 28 });
    makeText(this, W / 2, 314, 'iki kapı. tek seçim.', { size: 12, bold: false, color: '#777777' });

    // the six heroes you can become
    const heroes = Object.values(HEROES);
    heroes.forEach((h, i) => {
      const x = 40 + i * 56;
      const img = glyph(this, h.walk[0], x, 368, 40);
      this.tweens.add({ targets: img, y: 364, duration: 500 + i * 60, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 90 });
      makeText(this, x, 396, h.name, { size: 7, color: '#666666' });
    });

    let best = '';
    try {
      const b = Number(localStorage.getItem('nd_best') ?? 0);
      const wins = Number(localStorage.getItem('nd_wins') ?? 0);
      if (b > 0) best = `en iyi: oda ${Math.min(b, 10)}${b > 10 ? ' + boss' : ''}   zafer: ${wins}`;
    } catch {
      /* ignore */
    }
    if (best) {
      glyph(this, 'u_trophy', W / 2 - 96, 424, 14);
      makeText(this, W / 2 + 8, 424, best, { size: 10, bold: false, color: '#888888' });
    }

    const start = (): void => {
      audio.unlock();
      audio.startMusic();
      audio.sfx('door');
      this.scene.start('Run');
    };
    frameButton(this, W / 2, 482, 230, 64, 'BAŞLA', start, { dark: true, size: 22, icon: 'u_play' });
    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.keyboard?.once('keydown-SPACE', start);

    makeText(this, W / 2, 566, 'ekrana dokun ve sürükle: yürü\nhızlı kaydırıp bırak: atıl (dash)\nsaldırı otomatik', { size: 10, bold: false, color: '#999999' });
  }
}
