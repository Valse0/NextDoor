import Phaser from 'phaser';
import { COLOR, DOOR_X, FINAL_ROOM, H, INNER, PLAYER_RADIUS, PLAYER_SPEED, RES, ROOM, W } from '../config';
import { ROOM_TYPES } from '../data/rooms';
import { WEAPONS } from '../data/weapons';
import { applyTempM1Damage, enterRoom, isBossReached, newRun, type DoorOffer, type RunState } from '../systems/progression';
import { generateOffers } from '../systems/rooms';
import { DoorMat } from '../ui/doorMat';
import { DoorView } from '../ui/doorView';
import { glyph } from '../ui/glyphs';
import { Hud } from '../ui/hud';
import { Joystick } from '../ui/joystick';
import { makeText } from '../ui/text';

interface DoorSlot {
  view: DoorView;
  mat: DoorMat;
  offer: DoorOffer;
  x: number;
}

type Phase = 'play' | 'enter' | 'transition' | 'end';

const SPAWN = { x: W / 2, y: INNER.y + INNER.h - 36 };
const BTN = { x: 300, y: 572, r: 38 };

export class RunScene extends Phaser.Scene {
  private run!: RunState;
  private phase: Phase = 'transition';
  private room?: Phaser.GameObjects.Container;
  private slots: DoorSlot[] = [];
  private nearSlot: DoorSlot | null = null;
  private player!: Phaser.GameObjects.Image;
  private joystick!: Joystick;
  private hud!: Hud;
  private btn!: Phaser.GameObjects.Arc;
  private btnText!: Phaser.GameObjects.Text;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private cover!: Phaser.GameObjects.Graphics;
  private irisGfx!: Phaser.GameObjects.Graphics;
  private iris = { x: W / 2, y: H / 2, r: 0 };
  private endLayer?: Phaser.GameObjects.Container;

  constructor() {
    super('Run');
  }

  init(data: { seed?: number }): void {
    const params = new URLSearchParams(window.location.search);
    const urlSeed = params.get('seed');
    const hpParam = params.get('hp'); // test helper: ?hp=30 starts at 30% health
    const seed = data.seed ?? (urlSeed ? Number(urlSeed) : (Math.random() * 1e9) >>> 0);
    this.run = newRun(seed, hpParam ? Math.min(1, Math.max(0.01, Number(hpParam) / 100)) : 1);
    this.phase = 'transition';
    this.slots = [];
    this.nearSlot = null;
    this.endLayer = undefined;
    this.room = undefined;
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setZoom(RES);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor(0xffffff);

    this.hud = new Hud(this, this.run.seed);
    this.hud.update(this.run);

    this.player = glyph(this, 'player', SPAWN.x, SPAWN.y, 24).setDepth(20);

    this.joystick = new Joystick(this, new Phaser.Geom.Rectangle(0, 90, 190, H - 90), { x: 72, y: 574 });
    this.createActionButton();
    this.createIris();

    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D') as typeof this.wasd;
    const act = () => this.onAction();
    kb.on('keydown-SPACE', act);
    kb.on('keydown-ENTER', act);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown-SPACE', act);
      kb.off('keydown-ENTER', act);
    });

    this.buildRoom();
    this.irisOpen(SPAWN.x, SPAWN.y);
  }

  // ---------------------------------------------------------------- room

  private buildRoom(): void {
    this.room?.destroy(true);
    const room = this.add.container(0, 0).setDepth(1);
    this.room = room;
    this.slots = [];
    this.nearSlot = null;

    const offers = generateOffers(this.run);
    const xs = offers.length === 1 ? [DOOR_X.center] : [DOOR_X.left, DOOR_X.right];
    const isBoss = offers.length === 1 && offers[0].type === 'boss';
    const gapHalf = isBoss ? (DoorView.FRAME_W * 1.35) / 2 : DoorView.FRAME_W / 2;

    // walls (top wall has gaps for the doors)
    const g = this.add.graphics();
    g.fillStyle(COLOR.black, 1);
    g.fillRect(ROOM.x, ROOM.y, ROOM.wall, ROOM.h); // left
    g.fillRect(ROOM.x + ROOM.w - ROOM.wall, ROOM.y, ROOM.wall, ROOM.h); // right
    g.fillRect(ROOM.x, ROOM.y + ROOM.h - ROOM.wall, ROOM.w, ROOM.wall); // bottom
    let cursor = ROOM.x;
    for (const dx of xs) {
      g.fillRect(cursor, ROOM.y, dx - gapHalf - cursor, ROOM.wall);
      cursor = dx + gapHalf;
    }
    g.fillRect(cursor, ROOM.y, ROOM.x + ROOM.w - cursor, ROOM.wall);
    room.add(g);

    // faint test label: M1 has no room contents yet
    const cur = this.run.current;
    const def = ROOM_TYPES[cur.type];
    const labelLines = [`ODA ${this.run.roomNo}`, def.label, cur.risk > 0 ? `risk ${cur.risk}` : ''].filter(Boolean);
    room.add(makeText(this, W / 2, 300, labelLines.join('\n'), { size: 18, color: '#d4d4d4', bold: true }));
    room.add(makeText(this, W / 2, 352, 'oda içeriği M2 aşamasında', { size: 9, color: '#d4d4d4', bold: false }));

    // doors + mats
    offers.forEach((offer, i) => {
      const dx = xs[i];
      const view = new DoorView(this, dx, ROOM.y, offer, isBoss);
      const mat = new DoorMat(this, dx, INNER.y + 66, offer);
      room.add([mat, view]);
      this.slots.push({ view, mat, offer, x: dx });
    });

    // the door we came through: swings shut behind the player
    if (this.run.roomNo > 1) {
      const entry = new DoorView(this, W / 2, ROOM.y + ROOM.h, null);
      entry.setScale(1, -1);
      entry.openT = 1;
      entry.setDoorState('open');
      room.add(entry);
      this.time.delayedCall(450, () => entry.close());
    }

    this.player.setPosition(SPAWN.x, SPAWN.y).setVisible(true).setScale(24 / 48).setAlpha(1);
  }

  // ---------------------------------------------------------------- input / update

  private createActionButton(): void {
    this.btn = this.add.circle(BTN.x, BTN.y, BTN.r, COLOR.black, 1).setDepth(70).setVisible(false);
    this.btn.setInteractive({ useHandCursor: true });
    this.btn.on('pointerdown', () => this.onAction());
    this.btnText = makeText(this, BTN.x, BTN.y, 'GİR', { size: 18, color: '#ffffff' }).setDepth(71).setVisible(false);
  }

  private setButtonVisible(v: boolean): void {
    if (this.btn.visible === v) return;
    this.btn.setVisible(v);
    this.btnText.setVisible(v);
  }

  update(_time: number, delta: number): void {
    if (this.phase !== 'play') {
      this.setButtonVisible(false);
      return;
    }
    const dt = delta / 1000;

    // movement: joystick + keyboard
    let vx = this.joystick.vec.x;
    let vy = this.joystick.vec.y;
    if (this.cursors.left.isDown || this.wasd.A.isDown) vx -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) vx += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) vy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) vy += 1;
    const len = Math.hypot(vx, vy);
    if (len > 1) {
      vx /= len;
      vy /= len;
    }
    const p = this.player;
    p.x = Phaser.Math.Clamp(p.x + vx * PLAYER_SPEED * dt, INNER.x + PLAYER_RADIUS, INNER.x + INNER.w - PLAYER_RADIUS);
    p.y = Phaser.Math.Clamp(p.y + vy * PLAYER_SPEED * dt, INNER.y + PLAYER_RADIUS, INNER.y + INNER.h - PLAYER_RADIUS);
    if (Math.abs(vx) > 0.1) p.setFlipX(vx < 0);

    // which door mat are we standing on?
    this.nearSlot = null;
    for (const s of this.slots) {
      if (s.view.state !== 'closed') continue;
      // zone = the mat plus the strip between the mat and the door, so walking straight into the door works too
      const pad = 8;
      const hw = DoorMat.W / 2 + pad;
      const bottom = s.mat.y + DoorMat.H / 2 + pad;
      if (Math.abs(p.x - s.mat.x) <= hw && p.y >= ROOM.y && p.y <= bottom) this.nearSlot = s;
    }
    this.setButtonVisible(this.nearSlot !== null);
  }

  private onAction(): void {
    if (this.phase !== 'play' || !this.nearSlot) return;
    this.chooseDoor(this.nearSlot);
  }

  // ---------------------------------------------------------------- choosing a door

  private chooseDoor(slot: DoorSlot): void {
    this.phase = 'enter';
    this.joystick.release();
    this.setButtonVisible(false);

    // 1. selected door opens  2. the other door locks
    slot.view.open();
    for (const s of this.slots) {
      if (s === slot) continue;
      s.view.setDoorState('locked');
      s.mat.dim();
    }

    // 3. the player walks through the door
    this.tweens.add({
      targets: this.player,
      x: slot.x,
      y: INNER.y + 20,
      duration: 260,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.player,
          y: ROOM.y - 16,
          scale: this.player.scale * 0.75,
          alpha: 0.2,
          duration: 380,
          ease: 'Sine.easeIn',
          onComplete: () => {
            this.player.setVisible(false);
            // 4. the door closes behind the player
            slot.view.close(() => this.startTransition(slot));
          },
        });
      },
    });
  }

  private startTransition(slot: DoorSlot): void {
    this.phase = 'transition';
    this.irisClose(slot.x, ROOM.y - 8, () => this.advance(slot.offer));
  }

  /** Runs while the screen is fully black: the next room only exists after the player committed. */
  private advance(offer: DoorOffer): void {
    enterRoom(this.run, offer);
    applyTempM1Damage(this.run);
    this.hud.update(this.run);

    if (isBossReached(this.run)) {
      this.player.setVisible(false);
      this.room?.destroy(true);
      this.room = undefined;
      this.slots = [];
      this.irisOpen(W / 2, H / 2, () => this.showEnd());
      return;
    }
    this.buildRoom();
    this.irisOpen(SPAWN.x, SPAWN.y);
  }

  // ---------------------------------------------------------------- iris transition

  private createIris(): void {
    this.cover = this.add.graphics().setDepth(100);
    this.cover.fillStyle(COLOR.black, 1).fillRect(-40, -40, W + 80, H + 80);
    this.irisGfx = this.make.graphics({ x: 0, y: 0 }, false);
    const mask = new Phaser.Display.Masks.GeometryMask(this, this.irisGfx);
    mask.setInvertAlpha(true);
    this.cover.setMask(mask);
    this.redrawIris();
  }

  private redrawIris(): void {
    const { x, y, r } = this.iris;
    this.irisGfx.clear();
    this.irisGfx.fillStyle(0xffffff, 1).fillCircle(x, y, Math.max(r, 0.01));
    this.cover.setVisible(r < 760);
  }

  private irisClose(x: number, y: number, done: () => void): void {
    this.iris.x = x;
    this.iris.y = y;
    this.iris.r = 760;
    this.tweens.add({
      targets: this.iris,
      r: 0,
      duration: 420,
      ease: 'Cubic.easeIn',
      onUpdate: () => this.redrawIris(),
      onComplete: () => {
        this.redrawIris();
        done();
      },
    });
  }

  private irisOpen(x: number, y: number, done?: () => void): void {
    this.iris.x = x;
    this.iris.y = y;
    this.iris.r = 0;
    this.redrawIris();
    this.tweens.add({
      targets: this.iris,
      r: 760,
      duration: 520,
      ease: 'Cubic.easeOut',
      onUpdate: () => this.redrawIris(),
      onComplete: () => {
        this.redrawIris();
        if (done) done();
        else this.phase = 'play';
      },
    });
  }

  // ---------------------------------------------------------------- end of M1 run

  private showEnd(): void {
    this.phase = 'end';
    const layer = this.add.container(0, 0).setDepth(90);
    this.endLayer = layer;
    layer.add(this.add.rectangle(W / 2, H / 2, W, H, COLOR.white, 1));

    const run = this.run;
    const w = run.weapon ? WEAPONS[run.weapon] : null;
    layer.add(glyph(this, 'g_skull', W / 2, 150, 72));
    layer.add(makeText(this, W / 2, 230, 'KAPICI SENİ BEKLİYOR', { size: 20 }));
    layer.add(makeText(this, W / 2, 262, '10 odayı geçtin!', { size: 14, bold: false }));
    layer.add(
      makeText(this, W / 2, 330, `silah: ${w ? w.name : '-'}  Sv.${run.weaponLevel}\ncan: ${run.hp}/${run.maxHp}\nseed: ${run.seed}`, {
        size: 12,
        bold: false,
        color: '#555555',
      }),
    );
    layer.add(makeText(this, W / 2, 400, `Boss savaşı M4 aşamasında eklenecek.\n(${FINAL_ROOM} oda + Kapıcı)`, { size: 11, bold: false, color: '#888888' }));

    const again = this.add.rectangle(W / 2, 500, 200, 56, COLOR.black, 1).setInteractive({ useHandCursor: true });
    layer.add(again);
    layer.add(makeText(this, W / 2, 500, 'YENİ RUN', { size: 18, color: '#ffffff' }));
    again.on('pointerdown', () => this.scene.restart({ seed: (Math.random() * 1e9) >>> 0 }));
    this.input.keyboard!.once('keydown-ENTER', () => {
      if (this.phase === 'end') this.scene.restart({ seed: (Math.random() * 1e9) >>> 0 });
    });
  }
}
