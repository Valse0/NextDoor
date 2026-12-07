import Phaser from 'phaser';
import { COLOR } from '../config';

/** Floating virtual joystick: touch anywhere inside `area`, drag to steer. */
export class Joystick {
  readonly vec = new Phaser.Math.Vector2(0, 0);
  enabled = true;
  private pointerId = -1;
  private origin = new Phaser.Math.Vector2();
  private readonly radius = 44;
  private base: Phaser.GameObjects.Arc;
  private knob: Phaser.GameObjects.Arc;
  private ghost: Phaser.GameObjects.Arc;

  constructor(private scene: Phaser.Scene, private area: Phaser.Geom.Rectangle, ghostPos: { x: number; y: number }) {
    scene.input.addPointer(2);

    this.ghost = scene.add.circle(ghostPos.x, ghostPos.y, this.radius, COLOR.black, 0).setStrokeStyle(2, COLOR.black, 0.18).setDepth(60);
    this.base = scene.add.circle(0, 0, this.radius, COLOR.black, 0.06).setStrokeStyle(2, COLOR.black, 0.35).setDepth(60).setVisible(false);
    this.knob = scene.add.circle(0, 0, 20, COLOR.black, 0.45).setDepth(61).setVisible(false);

    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerdown', this.onDown, this);
      scene.input.off('pointermove', this.onMove, this);
      scene.input.off('pointerup', this.onUp, this);
      scene.input.off('pointerupoutside', this.onUp, this);
    });
  }

  private world(p: Phaser.Input.Pointer): Phaser.Math.Vector2 {
    return this.scene.cameras.main.getWorldPoint(p.x, p.y);
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (!this.enabled || this.pointerId !== -1) return;
    const w = this.world(p);
    if (!this.area.contains(w.x, w.y)) return;
    this.pointerId = p.id;
    this.origin.copy(w);
    this.base.setPosition(w.x, w.y).setVisible(true);
    this.knob.setPosition(w.x, w.y).setVisible(true);
    this.ghost.setVisible(false);
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (p.id !== this.pointerId) return;
    const w = this.world(p);
    const dx = w.x - this.origin.x;
    const dy = w.y - this.origin.y;
    const len = Math.hypot(dx, dy);
    const clamped = Math.min(len, this.radius);
    const nx = len > 0 ? dx / len : 0;
    const ny = len > 0 ? dy / len : 0;
    this.knob.setPosition(this.origin.x + nx * clamped, this.origin.y + ny * clamped);
    const dead = 6;
    if (len < dead) this.vec.set(0, 0);
    else this.vec.set(nx, ny).scale(Math.min(1, (len - dead) / (this.radius - dead)));
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (p.id !== this.pointerId) return;
    this.release();
  }

  release(): void {
    this.pointerId = -1;
    this.vec.set(0, 0);
    this.base.setVisible(false);
    this.knob.setVisible(false);
    this.ghost.setVisible(true);
  }
}
