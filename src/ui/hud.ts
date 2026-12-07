import Phaser from 'phaser';
import { COLOR, FINAL_ROOM } from '../config';
import { WEAPONS } from '../data/weapons';
import type { RunState } from '../systems/progression';
import { makeText } from './text';

export class Hud {
  private bar: Phaser.GameObjects.Graphics;
  private hpText: Phaser.GameObjects.Text;
  private roomText: Phaser.GameObjects.Text;
  private weaponText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, seed: number) {
    this.bar = scene.add.graphics().setDepth(50);
    this.hpText = makeText(scene, 92, 21, '', { size: 11, color: '#111111' }).setDepth(51);
    this.roomText = makeText(scene, 348, 20, '', { size: 15, origin: [1, 0.5], align: 'right' }).setDepth(51);
    this.weaponText = makeText(scene, 348, 42, '', { size: 10, origin: [1, 0.5], align: 'right', color: '#555555' }).setDepth(51);
    makeText(scene, 352, 632, `seed ${seed}`, { size: 8, origin: [1, 1], align: 'right', color: '#b5b5b5' }).setDepth(51);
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
    this.hpText.setText(`${run.hp}/${run.maxHp}`);
    this.roomText.setText(run.roomNo > FINAL_ROOM ? 'BOSS' : `ODA ${run.roomNo}/${FINAL_ROOM}`);
    this.weaponText.setText(run.weapon ? `${WEAPONS[run.weapon].name} Sv.${run.weaponLevel}` : '');
  }
}
