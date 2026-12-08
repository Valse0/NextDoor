import Phaser from 'phaser';
import { COLOR } from '../config';
import { COLORS } from '../data/colors';
import { HEROES } from '../data/heroes';
import { ROOM_TYPES } from '../data/rooms';
import { WEAPONS } from '../data/weapons';
import type { DoorOffer } from '../systems/progression';
import { drawFrame } from './frame';
import { glyph } from './glyphs';
import { makeText } from './text';

/**
 * The floor plate in front of a door. It shows what is behind the door:
 * color strip = reward category, icon + label = room type, skulls = risk.
 * Walking onto it and pushing toward the door enters (or tap it while standing on it).
 */
export class DoorMat extends Phaser.GameObjects.Container {
  static readonly W = 104;
  static readonly H = 70;
  private ringG: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, readonly offer: DoorOffer) {
    super(scene, x, y);
    const def = ROOM_TYPES[offer.type];
    const col = COLORS[offer.color];
    const weapon = offer.weaponId ? WEAPONS[offer.weaponId] : null;
    const hw = DoorMat.W / 2;
    const hh = DoorMat.H / 2;

    const g = scene.add.graphics();
    drawFrame(g, -hw, -hh, DoorMat.W, DoorMat.H, { radius: 8 });
    g.fillStyle(col.hex, 1).fillRoundedRect(-hw + 4, -hh + 4, DoorMat.W - 8, 14, { tl: 5, tr: 5, bl: 0, br: 0 });
    g.lineStyle(2, COLOR.black, 1).lineBetween(-hw + 4, -hh + 18, hw - 4, -hh + 18);
    this.add(g);

    const caption = weapon ? 'KAHRAMAN SEÇ' : offer.color === 'neutral' ? def.caption ?? '' : col.name;
    this.add(makeText(scene, 0, -hh + 11, caption, { size: 9, color: '#ffffff' }));

    if (weapon && offer.weaponId) {
      const hero = HEROES[offer.weaponId];
      this.add(glyph(scene, hero.portrait, -hw + 24, 8, 42));
      this.add(makeText(scene, 16, 0, hero.name, { size: 11 }));
      this.add(glyph(scene, weapon.icon, 0, 19, 13));
      this.add(makeText(scene, 22, 19, weapon.name, { size: 8, bold: false, color: '#555555' }));
    } else {
      this.add(glyph(scene, def.icon, -hw + 24, 8, 30));
      this.add(makeText(scene, 16, 1, def.label, { size: 10 }));
      if (offer.risk > 0) {
        const step = 15;
        for (let i = 0; i < offer.risk; i++) this.add(glyph(scene, 'g_skull', 16 + (i - (offer.risk - 1) / 2) * step, 20, 13));
      } else {
        const hint = offer.type === 'heal' ? '+%40 CAN' : offer.type === 'weapon' ? 'SEVİYE +1' : '';
        if (hint) this.add(makeText(scene, 16, 20, hint, { size: 8, color: '#555555' }));
      }
    }

    this.ringG = scene.add.graphics();
    this.add(this.ringG);
    scene.add.existing(this);
  }

  /** Progress (0-1) of pushing into the door; draws a filling outline. */
  setPush(k: number): void {
    const g = this.ringG;
    g.clear();
    if (k <= 0) return;
    const hw = DoorMat.W / 2 + 4;
    const hh = DoorMat.H / 2 + 4;
    g.lineStyle(4, COLOR.black, 0.25).strokeRoundedRect(-hw, -hh, hw * 2, hh * 2, 10);
    g.lineStyle(4, COLOR.black, 1);
    const per = (hw * 2 + hh * 2) * 2;
    let left = per * Math.min(1, k);
    const pts: [number, number][] = [[0, -hh], [hw, -hh], [hw, hh], [-hw, hh], [-hw, -hh], [0, -hh]];
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length && left > 0; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      const f = Math.min(1, left / len);
      g.lineTo(ax + (bx - ax) * f, ay + (by - ay) * f);
      left -= len;
    }
    g.strokePath();
  }

  dim(): void {
    this.setPush(0);
    this.setAlpha(0.4);
  }
}
