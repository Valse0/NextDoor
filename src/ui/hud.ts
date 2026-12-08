import Phaser from 'phaser';
import { COLOR, FINAL_ROOM, INNER } from '../config';
import { COLORS } from '../data/colors';
import { UPGRADES, type UpgradeId } from '../data/upgrades';
import { WEAPONS } from '../data/weapons';
import type { RunState } from '../systems/progression';
import { drawFrame } from './frame';
import { glyph, frameName as glyphFrame } from './glyphs';
import { makeText } from './text';

export class Hud {
  private bar: Phaser.GameObjects.Graphics;
  private pips: Phaser.GameObjects.Graphics;
  private pipTexts: Phaser.GameObjects.Text[] = [];
  private hpText: Phaser.GameObjects.Text;
  private roomText: Phaser.GameObjects.Text;
  private weaponText: Phaser.GameObjects.Text;
  private weaponIcon: Phaser.GameObjects.Image;
  private bossGfx: Phaser.GameObjects.Graphics;
  private bossText: Phaser.GameObjects.Text;
  private dashGfx: Phaser.GameObjects.Graphics;
  private dashIcon: Phaser.GameObjects.Image;

  constructor(private scene: Phaser.Scene, seed: number, onPause: () => void) {
    this.bar = scene.add.graphics().setDepth(50);
    this.pips = scene.add.graphics().setDepth(50);
    glyph(scene, 'u_heart', 20, 22, 22).setDepth(52);
    this.hpText = makeText(scene, 100, 22, '', { size: 11 }).setDepth(51);
    this.roomText = makeText(scene, 304, 18, '', { size: 14, origin: [1, 0.5], align: 'right' }).setDepth(51);
    this.weaponText = makeText(scene, 251, 38, '', { size: 9, origin: [0, 0.5], align: 'left', color: '#555555' }).setDepth(51);
    this.weaponIcon = glyph(scene, 'u_sword', 242, 38, 13).setDepth(51).setVisible(false);
    this.bossGfx = scene.add.graphics().setDepth(50);
    this.bossText = makeText(scene, 180, INNER.y + 9, '', { size: 10 }).setDepth(51);
    this.dashGfx = scene.add.graphics().setDepth(50);
    this.dashIcon = glyph(scene, 'u_bolt', 186, 22, 18).setDepth(52);
    makeText(scene, 352, 634, `seed ${seed}`, { size: 7, origin: [1, 1], align: 'right', color: '#c5c5c5' }).setDepth(51);

    // pause button (top right)
    const pg = scene.add.graphics().setDepth(50);
    drawFrame(pg, 318, 6, 34, 34, { radius: 8, inner: false });
    glyph(scene, 'u_pause', 335, 23, 16).setDepth(51);
    const hit = scene.add.rectangle(335, 23, 48, 48, 0xffffff, 0.001).setDepth(53).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', onPause);
  }

  update(run: RunState): void {
    const x = 34;
    const y = 13;
    const w = 140;
    const h = 18;
    const g = this.bar;
    g.clear();
    g.fillStyle(COLOR.white, 1).fillRoundedRect(x, y, w, h, 9);
    const ratio = Math.max(0, run.hp / run.maxHp);
    if (ratio > 0) g.fillStyle(ratio < 0.4 ? COLOR.red : COLOR.green, 1).fillRoundedRect(x + 3, y + 3, Math.max(8, (w - 6) * ratio), h - 6, 6);
    g.lineStyle(2.5, COLOR.black, 1).strokeRoundedRect(x, y, w, h, 9);
    this.hpText.setText(`${Math.ceil(run.hp)}/${run.maxHp}`);
    this.roomText.setText(run.roomNo > FINAL_ROOM ? 'BOSS' : `ODA ${run.roomNo}/${FINAL_ROOM}`);
    if (run.weapon) {
      const wd = WEAPONS[run.weapon];
      this.weaponText.setText(`${wd.name} Sv.${run.weaponLevel}`);
      this.weaponIcon.setTexture(this.weaponIcon.texture.key, glyphFrame(wd.icon)).setVisible(true);
      this.weaponIcon.setScale(13 / Math.max(this.weaponIcon.frame.width, this.weaponIcon.frame.height));
    } else {
      this.weaponText.setText('');
      this.weaponIcon.setVisible(false);
    }

    // owned upgrades as small colored tiles with their level
    this.pips.clear();
    this.pipTexts.forEach((t) => t.destroy());
    this.pipTexts = [];
    let i = 0;
    for (const [id, lvl] of Object.entries(run.upgrades) as [UpgradeId, number][]) {
      const px = 12 + i * 16;
      const py = 38;
      this.pips.fillStyle(COLORS[UPGRADES[id].color].hex, 1).fillRoundedRect(px, py, 14, 14, 3);
      this.pips.lineStyle(1.5, COLOR.black, 1).strokeRoundedRect(px, py, 14, 14, 3);
      this.pipTexts.push(makeText(this.scene, px + 7, py + 7.5, String(lvl), { size: 9, color: '#ffffff' }).setDepth(51));
      i++;
    }
  }

  /** Dash readiness next to the health bar: one pip per charge, the recharging one fills up. */
  setDash(charges: number, max: number, progress: number): void {
    const g = this.dashGfx;
    g.clear();
    for (let i = 0; i < max; i++) {
      const cx = 202 + i * 14;
      const cy = 22;
      g.lineStyle(2, COLOR.black, 1).strokeCircle(cx, cy, 5);
      if (i < charges) g.fillStyle(COLOR.blue, 1).fillCircle(cx, cy, 4);
      else if (i === charges) g.fillStyle(COLOR.blue, 0.35).slice(cx, cy, 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress, false).fillPath();
    }
    this.dashIcon.setAlpha(charges > 0 ? 1 : 0.35);
  }

  /** Boss / elite bar (hp ratio 0-1), pass null to hide. */
  setBoss(label: string | null, ratio = 1): void {
    const g = this.bossGfx;
    g.clear();
    if (!label) {
      this.bossText.setText('');
      return;
    }
    this.bossText.setText(label);
    // sits just inside the top wall so it never covers the doors
    const x = 44;
    const w = 272;
    const y = INNER.y + 17;
    g.fillStyle(COLOR.white, 1).fillRoundedRect(x, y, w, 10, 5);
    if (ratio > 0) g.fillStyle(COLOR.red, 1).fillRoundedRect(x + 2, y + 2, Math.max(6, (w - 4) * ratio), 6, 3);
    g.lineStyle(2, COLOR.black, 1).strokeRoundedRect(x, y, w, 10, 5);
  }
}

