import Phaser from 'phaser';
import { COLOR, H, RES, W } from '../config';
import { audio } from '../systems/audio';
import { glyph } from '../ui/glyphs';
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

    // a big black door as the logo
    const g = this.add.graphics();
    g.fillStyle(COLOR.black, 1).fillRect(130, 110, 100, 140);
    g.fillStyle(COLOR.white, 1).fillRect(138, 118, 84, 132);
    g.lineStyle(3, COLOR.black, 1).strokeRect(146, 128, 68, 46).strokeRect(146, 184, 68, 56);
    g.fillStyle(COLOR.black, 1).fillCircle(204, 214, 4);
    glyph(this, 'player', 180, 290, 48);

    makeText(this, W / 2, 342, 'THE NEXT DOOR', { size: 26 });
    makeText(this, W / 2, 372, 'iki kapı. tek seçim.', { size: 12, bold: false, color: '#777777' });

    let best = '';
    try {
      const b = Number(localStorage.getItem('nd_best') ?? 0);
      const wins = Number(localStorage.getItem('nd_wins') ?? 0);
      if (b > 0) best = `en iyi: oda ${Math.min(b, 10)}${b > 10 ? ' + boss' : ''}   zafer: ${wins}`;
    } catch {
      /* ignore */
    }
    if (best) makeText(this, W / 2, 400, best, { size: 10, bold: false, color: '#999999' });

    const btn = this.add.rectangle(W / 2, 470, 220, 62, COLOR.black, 1).setInteractive({ useHandCursor: true });
    makeText(this, W / 2, 470, 'BAŞLA', { size: 22, color: '#ffffff' });
    const start = (): void => {
      audio.unlock();
      audio.startMusic();
      audio.sfx('door');
      this.scene.start('Run');
    };
    btn.on('pointerdown', start);
    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.keyboard?.once('keydown-SPACE', start);

    makeText(this, W / 2, 560, 'sol: hareket   sağ: dash / gir\nsaldırı otomatik', { size: 10, bold: false, color: '#999999' });
  }
}
