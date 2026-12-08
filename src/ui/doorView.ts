import Phaser from 'phaser';
import { COLOR } from '../config';
import type { DoorOffer } from '../systems/progression';
import { ART } from './glyphs';

export type DoorState = 'closed' | 'open' | 'locked';

/**
 * An arched wooden door set into the wall (drawings: 'arch' frame + 'archdoor' slab).
 * Local origin = center of the wall's outer edge, the door rises toward -y.
 * Bottom (entry) doors are drawn by flipping the container vertically.
 */
export class DoorView extends Phaser.GameObjects.Container {
  state: DoorState = 'closed';
  openT = 0;
  private slab: Phaser.GameObjects.Image;
  private lock: Phaser.GameObjects.Graphics;
  private slabScale: number;

  /** Door width in design px (frame included). */
  static readonly FRAME_W = 52;

  constructor(scene: Phaser.Scene, x: number, y: number, readonly offer: DoorOffer | null, private big = false) {
    super(scene, x, y);
    const W2 = DoorView.FRAME_W / 2;
    const dark = scene.add.graphics();
    dark.fillStyle(COLOR.darkGray, 1).fillRect(-W2 + 7, -36, DoorView.FRAME_W - 14, 44).fillCircle(0, -34, W2 - 7);
    const arch = scene.add.image(0, 8, ART, 'arch').setOrigin(0.5, 1);
    arch.setScale(DoorView.FRAME_W / arch.frame.width);
    this.slab = scene.add.image(-W2, 8, ART, 'archdoor').setOrigin(0, 1);
    this.slabScale = DoorView.FRAME_W / this.slab.frame.width;
    this.slab.setScale(this.slabScale);
    this.lock = scene.add.graphics();
    this.add([dark, arch, this.slab, this.lock]);
    scene.add.existing(this);
    if (big) this.setScale(1.35);
    this.draw();
  }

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

  /** Smash the door (boss defeated). */
  shatter(): void {
    this.slab.setVisible(false);
    this.lock.clear();
  }

  private draw(): void {
    const locked = this.state === 'locked';
    this.slab.setScale(this.slabScale * Math.max(0.12, 1 - 0.88 * this.openT), this.slabScale);
    if (this.big) this.slab.setTint(0x6a6a6a);
    else if (locked) this.slab.setTint(0xb4b4b4);
    else this.slab.clearTint();

    const g = this.lock;
    g.clear();
    if (!locked || this.openT > 0.1) return;
    // padlock, kept upright when the door is flipped for the entry wall
    g.setScale(1, this.scaleY < 0 ? -1 : 1);
    g.fillStyle(COLOR.white, 1).fillRoundedRect(-7, -20, 14, 11, 2);
    g.lineStyle(2, COLOR.black, 1).strokeRoundedRect(-7, -20, 14, 11, 2);
    g.beginPath();
    g.arc(0, -20, 4.5, Math.PI, 0, false);
    g.strokePath();
    g.fillStyle(COLOR.black, 1).fillCircle(0, -15, 1.6);
  }
}
