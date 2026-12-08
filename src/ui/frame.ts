import Phaser from 'phaser';
import { COLOR } from '../config';
import { audio } from '../systems/audio';
import { glyph } from './glyphs';
import { makeText } from './text';

export interface FrameOpts {
  fill?: number;
  line?: number;
  radius?: number;
  inner?: boolean; // thin second line inside (the drawings' double border)
}

/** Rounded double-line frame, the look of the UI drawings. */
export function drawFrame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, o: FrameOpts = {}): void {
  const r = o.radius ?? 8;
  g.fillStyle(o.fill ?? COLOR.white, 1).fillRoundedRect(x, y, w, h, r);
  g.lineStyle(o.line ?? 3, COLOR.black, 1).strokeRoundedRect(x, y, w, h, r);
  if (o.inner !== false) {
    const inset = 4;
    g.lineStyle(1.2, o.fill === COLOR.black ? COLOR.white : COLOR.black, 0.8).strokeRoundedRect(x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(2, r - 3));
  }
}

export interface ButtonOpts {
  dark?: boolean;
  size?: number;
  icon?: string;
  sub?: string;
}

/** A tappable framed button. Returns the container (its first child is the hit area). */
export function frameButton(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onTap: () => void, o: ButtonOpts = {}): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const hit = scene.add.rectangle(0, 0, w, h, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
  const g = scene.add.graphics();
  drawFrame(g, -w / 2, -h / 2, w, h, { fill: o.dark ? COLOR.black : COLOR.white, radius: 10 });
  c.add([hit, g]);
  const color = o.dark ? '#ffffff' : '#111111';
  let tx = 0;
  if (o.icon) {
    const ic = glyph(scene, o.icon, -w / 2 + 24, 0, Math.min(26, h - 16));
    if (o.dark) ic.setTintFill(0xffffff);
    c.add(ic);
    tx = 12;
  }
  c.add(makeText(scene, tx, o.sub ? -8 : 0, label, { size: o.size ?? 15, color }));
  if (o.sub) c.add(makeText(scene, tx, 11, o.sub, { size: 10, bold: false, color: o.dark ? '#dddddd' : '#666666' }));
  hit.on('pointerdown', () => {
    audio.sfx('ui');
    onTap();
    if (c.active) scene.tweens.add({ targets: c, scale: 0.94, duration: 60, yoyo: true });
  });
  return c;
}
