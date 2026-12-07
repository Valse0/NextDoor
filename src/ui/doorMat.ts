import Phaser from 'phaser';
import { COLOR } from '../config';
import { COLORS } from '../data/colors';
import { ROOM_TYPES } from '../data/rooms';
import { WEAPONS } from '../data/weapons';
import type { DoorOffer } from '../systems/progression';
import { glyph } from './glyphs';
import { makeText } from './text';

/**
 * The floor plate in front of a door. It shows what is behind the door:
 * color strip = reward category, icon + label = room type, skulls = risk.
 * Standing on it lets the player press the "GİR" button.
 */
export class DoorMat extends Phaser.GameObjects.Container {
  static readonly W = 96;
  static readonly H = 64;

  constructor(scene: Phaser.Scene, x: number, y: number, readonly offer: DoorOffer) {
    super(scene, x, y);
    const def = ROOM_TYPES[offer.type];
    const col = COLORS[offer.color];
    const weapon = offer.weaponId ? WEAPONS[offer.weaponId] : null;
    const hw = DoorMat.W / 2;
    const hh = DoorMat.H / 2;

    const g = scene.add.graphics();
    g.fillStyle(COLOR.white, 1).fillRect(-hw, -hh, DoorMat.W, DoorMat.H);
    g.fillStyle(col.hex, 1).fillRect(-hw, -hh, DoorMat.W, 14);
    g.lineStyle(3, COLOR.black, 1).strokeRect(-hw, -hh, DoorMat.W, DoorMat.H);
    this.add(g);

    const caption = weapon ? 'SİLAH SEÇ' : offer.color === 'neutral' ? def.caption ?? '' : col.name;
    this.add(makeText(scene, 0, -hh + 7.5, caption, { size: 9, color: '#ffffff' }));

    const icon = glyph(scene, weapon ? weapon.icon : def.icon, -26, 4, 24);
    this.add(icon);

    const label = weapon ? weapon.name : def.label;
    this.add(makeText(scene, 18, -3, label, { size: 10 }));

    if (offer.risk > 0) {
      const step = 14;
      for (let i = 0; i < offer.risk; i++) {
        const sx = 18 + (i - (offer.risk - 1) / 2) * step;
        this.add(glyph(scene, 'g_skull', sx, 15, 12));
      }
    } else {
      const hint = offer.type === 'heal' ? '+%40 CAN' : offer.type === 'weapon' && !weapon ? 'SEVİYE +1' : '';
      if (hint) this.add(makeText(scene, 18, 15, hint, { size: 8, color: '#555555' }));
    }

    scene.add.existing(this);
  }

  dim(): void {
    this.setAlpha(0.4);
  }
}
