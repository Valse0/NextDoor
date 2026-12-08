import Phaser from 'phaser';
import { COLOR } from '../config';

/**
 * Floating, invisible joystick: touch anywhere inside `area` and drag to walk.
 * The stick only shows (faintly) while a finger is down, right where it touched.
 * A quick swipe that ends with the finger leaving the glass is a "flick": it fires onFlick (dash).
 */
export class Joystick {
  readonly vec = new Phaser.Math.Vector2(0, 0);
  enabled = true;
  onFlick?: (dx: number, dy: number) => void;
  /** Return true to let another control handle this touch. */
  blocked?: (x: number, y: number) => boolean;
  private pointerId = -1;
  private origin = new Phaser.Math.Vector2();
  private readonly radius = 40;
  private layer: Phaser.GameObjects.Container;
  private knob: Phaser.GameObjects.Arc;
  private hist: { x: number; y: number; t: number }[] = [];

  constructor(private scene: Phaser.Scene, private area: Phaser.Geom.Rectangle) {
    scene.input.addPointer(2);
    const base = scene.add.circle(0, 0, this.radius, COLOR.black, 0.05).setStrokeStyle(2, COLOR.black, 0.22);
    const inner = scene.add.circle(0, 0, this.radius * 0.45, COLOR.black, 0).setStrokeStyle(1, COLOR.black, 0.12);
    this.knob = scene.add.circle(0, 0, 17, COLOR.black, 0.22).setStrokeStyle(2, COLOR.black, 0.3);
    this.layer = scene.add.container(0, 0, [base, inner, this.knob]).setDepth(60).setAlpha(0).setVisible(false);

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

  /** When the touch really happened (event time), so a busy frame does not slow a flick down. */
  private stamp(p: Phaser.Input.Pointer): number {
    const t = p.event?.timeStamp;
    return t && t > 0 ? t : performance.now();
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (!this.enabled || this.pointerId !== -1) return;
    const w = this.world(p);
    if (!this.area.contains(w.x, w.y) || this.blocked?.(w.x, w.y)) return;
    this.pointerId = p.id;
    this.origin.set(w.x, w.y);
    this.hist = [{ x: w.x, y: w.y, t: this.stamp(p) }];
    this.layer.setPosition(w.x, w.y).setVisible(true);
    this.knob.setPosition(0, 0);
    this.scene.tweens.killTweensOf(this.layer);
    this.scene.tweens.add({ targets: this.layer, alpha: 1, duration: 90 });
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (p.id !== this.pointerId) return;
    const w = this.world(p);
    this.hist.push({ x: w.x, y: w.y, t: this.stamp(p) });
    if (this.hist.length > 12) this.hist.shift();
    let dx = w.x - this.origin.x;
    let dy = w.y - this.origin.y;
    let len = Math.hypot(dx, dy);
    // the stick follows the finger when it is dragged far away
    const follow = this.radius * 1.35;
    if (len > follow) {
      this.origin.x += (dx / len) * (len - follow);
      this.origin.y += (dy / len) * (len - follow);
      this.layer.setPosition(this.origin.x, this.origin.y);
      dx = w.x - this.origin.x;
      dy = w.y - this.origin.y;
      len = Math.hypot(dx, dy);
    }
    const clamped = Math.min(len, this.radius);
    const nx = len > 0 ? dx / len : 0;
    const ny = len > 0 ? dy / len : 0;
    this.knob.setPosition(nx * clamped, ny * clamped);
    const dead = 6;
    if (len < dead) this.vec.set(0, 0);
    else this.vec.set(nx, ny).scale(Math.min(1, (len - dead) / (this.radius - dead)));
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (p.id !== this.pointerId) return;
    const w = this.world(p);
    const now = this.stamp(p);
    this.hist.push({ x: w.x, y: w.y, t: now });
    // flick: the finger moved fast during the last ~120 ms before leaving the screen.
    // Measure from the last sample *before* that window too, so sparse touch events still count.
    let i = this.hist.findIndex((h) => now - h.t <= 120);
    if (i < 0) i = this.hist.length - 1;
    const from = this.hist[Math.max(0, i - 1)];
    const fdx = w.x - from.x;
    const fdy = w.y - from.y;
    const dist = Math.hypot(fdx, fdy);
    const dt = Math.max(16, now - from.t) / 1000;
    const flick = dist >= 20 && dist / dt >= 420;
    this.release();
    if (flick && this.enabled) this.onFlick?.(fdx / dist, fdy / dist);
  }

  release(): void {
    this.pointerId = -1;
    this.vec.set(0, 0);
    this.hist = [];
    this.scene.tweens.killTweensOf(this.layer);
    this.scene.tweens.add({ targets: this.layer, alpha: 0, duration: 120, onComplete: () => this.layer.setVisible(false) });
  }
}
