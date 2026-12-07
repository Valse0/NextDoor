import Phaser from 'phaser';
import { COLOR } from '../config';
import type { DoorOffer } from '../systems/progression';

export type DoorState = 'closed' | 'open' | 'locked';

/**
 * A door set into the wall. Local origin = center of the wall's outer edge, the door rises toward -y.
 * Bottom (entry) doors are drawn by flipping the container vertically.
 */
export class DoorView extends Phaser.GameObjects.Container {
  state: DoorState = 'closed';
  openT = 0;
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, readonly offer: DoorOffer | null, private big = false) {
    super(scene, x, y);
    this.g = scene.add.graphics();
    this.add(this.g);
    scene.add.existing(this);
    if (big) this.setScale(1.35);
    this.draw();
  }

  /** Door width in design px (frame included). */
  static readonly FRAME_W = 52;

  setDoorState(s: DoorState): void {
    this.state = s;
    this.draw();
  }

  open(onDone?: () => void): void {
    this.state = 'open';
    this.scene.tweens.add({
      targets: this,
      openT: 1,
      duration: 260,
      ease: 'Cubic.easeOut',
      onUpdate: () => this.draw(),
      onComplete: () => onDone?.(),
    });
  }

  close(onDone?: () => void): void {
    this.scene.tweens.add({
      targets: this,
      openT: 0,
      duration: 220,
      ease: 'Cubic.easeIn',
      onUpdate: () => this.draw(),
      onComplete: () => {
        this.state = 'locked';
        this.draw();
        onDone?.();
      },
    });
  }

  private draw(): void {
    const g = this.g;
    g.clear();
    const boss = this.big;
    const locked = this.state === 'locked';

    // frame
    g.fillStyle(COLOR.black, 1).fillRect(-26, -34, 52, 42);
    // dark opening behind the slab
    g.fillStyle(COLOR.darkGray, 1).fillRect(-22, -30, 44, 38);

    // slab (swings open toward the left edge)
    const w = Math.max(6, 44 * (1 - 0.82 * this.openT));
    const slabColor = boss ? COLOR.black : locked ? COLOR.gray : COLOR.white;
    g.fillStyle(slabColor, 1).fillRect(-22, -30, w, 38);
    g.lineStyle(2, boss ? COLOR.white : COLOR.black, 1).strokeRect(-22, -30, w, 38);

    if (w > 18) {
      // two inset panels + knob = "slightly more detail"
      g.lineStyle(1.5, boss ? COLOR.white : COLOR.black, 1);
      g.strokeRect(-18, -26, w - 8, 14);
      g.strokeRect(-18, -8, w - 8, 12);
      g.fillStyle(boss ? COLOR.white : COLOR.black, 1).fillCircle(-22 + w - 6, -2, 2.2);
    }

    if (locked) {
      // padlock (kept upright even when the whole door is flipped for the entry door)
      const f = this.scaleY < 0 ? -1 : 1;
      const by = f > 0 ? -14 : -6; // body top edge (local, before flip)
      g.fillStyle(COLOR.black, 1).fillRect(-5, by, 10, 8);
      g.lineStyle(2, COLOR.black, 1);
      g.beginPath();
      g.arc(0, f > 0 ? -15 : -7 + 8, 4, f > 0 ? Math.PI : 0, f > 0 ? 0 : Math.PI, false);
      g.strokePath();
    }
  }
}
