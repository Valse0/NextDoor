import Phaser from 'phaser';
import { COLOR, FINAL_ROOM, H, W } from '../config';
import { UPGRADES, type UpgradeId } from '../data/upgrades';
import { WEAPONS } from '../data/weapons';
import { audio } from '../systems/audio';
import type { RunState } from '../systems/progression';
import { glyph } from './glyphs';
import { makeText } from './text';

export interface ChoiceOption {
  label: string;
  sub?: string;
  onPick: () => void;
}

/** Full-screen overlay with a title, some text and vertical choice buttons (events, chest). */
export class ChoicePanel extends Phaser.GameObjects.Container {
  private ready = false;
  private options: ChoiceOption[];

  constructor(scene: Phaser.Scene, icon: string, title: string, body: string, options: ChoiceOption[]) {
    super(scene, 0, 0);
    this.options = options;
    this.setDepth(95);
    scene.add.existing(this);
    this.add(scene.add.rectangle(W / 2, H / 2, W, H, COLOR.white, 0.94).setInteractive());
    this.add(glyph(scene, icon, W / 2, 130, 64));
    this.add(makeText(scene, W / 2, 200, title, { size: 20 }));
    this.add(makeText(scene, W / 2, 262, body, { size: 12, bold: false, wrap: 290, color: '#444444' }));
    options.forEach((o, i) => {
      const y = 350 + i * 74;
      const r = scene.add.rectangle(W / 2, y, 300, 62, COLOR.white, 1).setStrokeStyle(3, COLOR.black, 1).setInteractive({ useHandCursor: true });
      r.on('pointerdown', () => {
        if (!this.ready) return;
        this.ready = false;
        audio.sfx('ui');
        o.onPick();
        this.destroy();
      });
      this.add(r);
      this.add(makeText(scene, W / 2, y - (o.sub ? 9 : 0), o.label, { size: 15 }));
      if (o.sub) this.add(makeText(scene, W / 2, y + 12, o.sub, { size: 10, bold: false, color: '#666666' }));
    });
    scene.time.delayedCall(350, () => (this.ready = true));
  }

  /** Test helper: pick an option as if tapped. */
  autoPick(i = 0): void {
    if (!this.ready) return;
    this.ready = false;
    this.options[Math.min(i, this.options.length - 1)].onPick();
    this.destroy();
  }
}

export interface ChoicePanelTest {
  autoPick(i?: number): void;
}

export function upgradeSummary(run: RunState): string {
  const parts: string[] = [];
  for (const [id, lvl] of Object.entries(run.upgrades) as [UpgradeId, number][]) parts.push(`${UPGRADES[id].name} ${lvl}`);
  return parts.length ? parts.join(' · ') : 'yükseltme yok';
}

export interface EndInfo {
  won: boolean;
  run: RunState;
  seconds: number;
  onRestart: () => void;
  onMenu: () => void;
}

/** Win / lose screen. */
export function showEndPanel(scene: Phaser.Scene, info: EndInfo): Phaser.GameObjects.Container {
  const { run } = info;
  const layer = scene.add.container(0, 0).setDepth(96);
  layer.add(scene.add.rectangle(W / 2, H / 2, W, H, COLOR.white, 0.96).setInteractive());
  layer.add(glyph(scene, info.won ? 'g_door' : 'g_skull', W / 2, 120, 80));
  layer.add(makeText(scene, W / 2, 196, info.won ? 'KAPI AÇILDI' : 'KAPILAR KAPANDI', { size: 24 }));
  layer.add(makeText(scene, W / 2, 228, info.won ? 'Kapıcı\'yı yendin!' : `${Math.min(run.roomNo, FINAL_ROOM + 1) === FINAL_ROOM + 1 ? 'Kapıcı' : `Oda ${run.roomNo}`} seni durdurdu`, { size: 13, bold: false, color: '#555555' }));

  const w = run.weapon ? WEAPONS[run.weapon] : null;
  const mins = Math.floor(info.seconds / 60);
  const secs = Math.floor(info.seconds % 60)
    .toString()
    .padStart(2, '0');
  const lines = [`silah: ${w ? w.name : '-'}  Sv.${run.weaponLevel}`, `öldürülen: ${run.kills}`, `süre: ${mins}:${secs}`, `seed: ${run.seed}`];
  layer.add(makeText(scene, W / 2, 300, lines.join('\n'), { size: 12, bold: false, color: '#444444' }));
  layer.add(makeText(scene, W / 2, 372, upgradeSummary(run), { size: 10, bold: false, color: '#777777', wrap: 300 }));

  const btn = (y: number, label: string, dark: boolean, fn: () => void): void => {
    const r = scene.add.rectangle(W / 2, y, 230, 54, dark ? COLOR.black : COLOR.white, 1).setStrokeStyle(3, COLOR.black, 1).setInteractive({ useHandCursor: true });
    r.on('pointerdown', fn);
    layer.add(r);
    layer.add(makeText(scene, W / 2, y, label, { size: 17, color: dark ? '#ffffff' : '#111111' }));
  };
  btn(470, 'TEKRAR DENE', true, info.onRestart);
  btn(534, 'ANA MENÜ', false, info.onMenu);
  return layer;
}
