import Phaser from 'phaser';
import { COLOR, FINAL_ROOM } from '../config';
import { COLORS } from '../data/colors';
import { UPGRADES, type UpgradeId } from '../data/upgrades';
import { WEAPONS } from '../data/weapons';
import { audio } from '../systems/audio';
import type { RunState } from '../systems/progression';
import { makeText } from './text';

export class Hud {
  private bar: Phaser.GameObjects.Graphics;
  private pips: Phaser.GameObjects.Graphics;
  private pipTexts: Phaser.GameObjects.Text[] = [];
  private hpText: Phaser.GameObjects.Text;
  private roomText: Phaser.GameObjects.Text;
  private weaponText: Phaser.GameObjects.Text;
  private bossGfx: Phaser.GameObjects.Graphics;
  private bossText: Phaser.GameObjects.Text;
  private muteText: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, seed: number) {
    this.bar = scene.add.graphics().setDepth(50);
    this.pips = scene.add.graphics().setDepth(50);
    this.hpText = makeText(scene, 92, 21, '', { size: 11, color: '#111111' }).setDepth(51);
    this.roomText = makeText(scene, 348, 20, '', { size: 15, origin: [1, 0.5], align: 'right' }).setDepth(51);
    this.weaponText = makeText(scene, 348, 42, '', { size: 10, origin: [1, 0.5], align: 'right', color: '#555555' }).setDepth(51);
    this.bossGfx = scene.add.graphics().setDepth(50);
    this.bossText = makeText(scene, 180, 52, '', { size: 11 }).setDepth(51);
    makeText(scene, 352, 632, `seed ${seed}`, { size: 8, origin: [1, 1], align: 'right', color: '#b5b5b5' }).setDepth(51);

    this.muteText = makeText(scene, 10, 632, '', { size: 10, origin: [0, 1], align: 'left', color: '#999999' }).setDepth(51);
    this.muteText.setInteractive({ useHandCursor: true });
    this.muteText.on('pointerdown', () => {
      audio.unlock();
      audio.toggleMute();
      this.refreshMute();
    });
    this.refreshMute();
  }

  private refreshMute(): void {
    this.muteText.setText(audio.muted ? 'SES: KAPALI' : 'SES: AÇIK');
  }

  update(run: RunState): void {
    const x = 12;
    const y = 12;
    const w = 160;
    const h = 18;
    const g = this.bar;
    g.clear();
    g.fillStyle(COLOR.white, 1).fillRect(x, y, w, h);
    g.fillStyle(COLOR.green, 1).fillRect(x + 2, y + 2, Math.max(0, (w - 4) * (run.hp / run.maxHp)), h - 4);
    g.lineStyle(2.5, COLOR.black, 1).strokeRect(x, y, w, h);
    this.hpText.setText(`${Math.ceil(run.hp)}/${run.maxHp}`);
    this.roomText.setText(run.roomNo > FINAL_ROOM ? 'BOSS' : `ODA ${run.roomNo}/${FINAL_ROOM}`);
    this.weaponText.setText(run.weapon ? `${WEAPONS[run.weapon].name} Sv.${run.weaponLevel}` : '');

    // owned upgrades as small colored tiles with their level
    this.pips.clear();
    this.pipTexts.forEach((t) => t.destroy());
    this.pipTexts = [];
    let i = 0;
    for (const [id, lvl] of Object.entries(run.upgrades) as [UpgradeId, number][]) {
      const px = 12 + i * 15;
      const py = 36;
      this.pips.fillStyle(COLORS[UPGRADES[id].color].hex, 1).fillRect(px, py, 13, 13);
      this.pips.lineStyle(1.5, COLOR.black, 1).strokeRect(px, py, 13, 13);
      this.pipTexts.push(makeText(this.scene, px + 6.5, py + 7, String(lvl), { size: 9, color: '#ffffff' }).setDepth(51));
      i++;
    }
  }

  /** Boss bar (hp ratio 0-1), pass null to hide. */
  setBoss(label: string | null, ratio = 1): void {
    const g = this.bossGfx;
    g.clear();
    if (!label) {
      this.bossText.setText('');
      return;
    }
    this.bossText.setText(label);
    const x = 40;
    const w = 280;
    g.fillStyle(COLOR.white, 1).fillRect(x, 62, w, 14);
    g.fillStyle(COLOR.red, 1).fillRect(x + 2, 64, (w - 4) * Math.max(0, ratio), 10);
    g.lineStyle(2.5, COLOR.black, 1).strokeRect(x, 62, w, 14);
  }
}
