import Phaser from 'phaser';
import { RES } from '../config';

export interface TextOpts {
  size?: number;
  color?: string;
  bold?: boolean;
  origin?: [number, number];
  align?: 'left' | 'center' | 'right';
  wrap?: number;
}

/** Crisp text for the 2x canvas. */
export function makeText(scene: Phaser.Scene, x: number, y: number, str: string, o: TextOpts = {}): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, str, {
    fontFamily: 'ui-monospace, Menlo, Consolas, "Courier New", monospace',
    fontSize: `${o.size ?? 10}px`,
    fontStyle: o.bold === false ? 'normal' : 'bold',
    color: o.color ?? '#111111',
    align: o.align ?? 'center',
    wordWrap: o.wrap ? { width: o.wrap } : undefined,
  });
  t.setResolution(RES);
  const [ox, oy] = o.origin ?? [0.5, 0.5];
  t.setOrigin(ox, oy);
  return t;
}
