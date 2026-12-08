import Phaser from 'phaser';
import { COLOR, DOOR_X, FINAL_ROOM, H, INNER, PLAYER_RADIUS, RES, ROOM, W } from '../config';
import { COLORS, type RewardColorId } from '../data/colors';
import type { EnemyId } from '../data/enemies';
import { HEROES, WANDERER, type HeroDef } from '../data/heroes';
import { UPGRADES, type UpgradeId } from '../data/upgrades';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { audio } from '../systems/audio';
import { Combat, type CombatHooks } from '../systems/combat';
import { enterRoom, newRun, startAt, type DoorOffer, type RunState } from '../systems/progression';
import { applyCard, cardCountForRisk, drawCards, drawOnePerColor, type Card } from '../systems/rewards';
import { Rng, hashSeed } from '../systems/rng';
import { generateOffers } from '../systems/rooms';
import { refreshRunStats, type Stats } from '../systems/stats';
import { CardPicker } from '../ui/cards';
import { DoorMat } from '../ui/doorMat';
import { DoorView } from '../ui/doorView';
import { ART, frameName } from '../ui/glyphs';
import { Hud } from '../ui/hud';
import { Joystick } from '../ui/joystick';
import { ChoicePanel, showEndPanel, showPausePanel } from '../ui/panels';
import { makeText } from '../ui/text';

interface DoorSlot {
  view: DoorView;
  mat: DoorMat;
  offer: DoorOffer;
  x: number;
}

type Phase = 'play' | 'enter' | 'transition' | 'reward' | 'dead' | 'end' | 'paused';

const SPAWN = { x: W / 2, y: INNER.y + INNER.h - 36 };
const PUSH_TIME = 0.38; // seconds of pushing into a door to enter it
const FIGHT_TYPES = ['combat', 'elite'];
const LOCKED_TYPES = ['combat', 'elite', 'event', 'chest', 'boss'];

export class RunScene extends Phaser.Scene {
  private run!: RunState;
  private stats!: Stats;
  private phase: Phase = 'transition';
  private room?: Phaser.GameObjects.Container;
  private slots: DoorSlot[] = [];
  private nearSlot: DoorSlot | null = null;
  private player!: Phaser.GameObjects.Image;
  private hero: HeroDef = WANDERER;
  private heroScale = 1;
  private animT = 0;
  private attackPose = 0;
  private attackAngle = 0;
  private hurtT = 0;
  private pushT = 0;
  private enterHint?: Phaser.GameObjects.Text;
  private bossDoor?: DoorView;
  private pausedFrom: Phase = 'play';
  private joystick!: Joystick;
  private hud!: Hud;
  private combat!: Combat;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'W' | 'A' | 'S' | 'D' | 'SHIFT' | 'X', Phaser.Input.Keyboard.Key>;
  private cover!: Phaser.GameObjects.Graphics;
  private irisGfx!: Phaser.GameObjects.Graphics;
  private iris = { x: W / 2, y: H / 2, r: 0 };
  private overlay?: CardPicker | ChoicePanel;
  private rewardRng!: Rng;
  private fightRoom = false;

  // player state
  private invuln = 0;
  private hitStopT = 0;
  private dashT = 0;
  private dashDir = new Phaser.Math.Vector2(0, -1);
  private lastDir = new Phaser.Math.Vector2(0, -1);
  private dashCharges = 1;
  private dashCd = 0;
  private slipT = 0;
  private trailT = 0;
  private runTime = 0;
  private gain = 0;

  // test helpers (query params): ?bot=1 plays by itself, ?god=1 is invulnerable, ?speed=N runs faster, ?debug exposes the scene
  private botOn = false;
  private god = false;
  private speed = 1;
  private botT = 0;
  private botVec = new Phaser.Math.Vector2();

  constructor() {
    super('Run');
  }

  init(data: { seed?: number }): void {
    const params = new URLSearchParams(window.location.search);
    const urlSeed = params.get('seed');
    const hpParam = params.get('hp');
    const seed = data.seed ?? (urlSeed ? Number(urlSeed) : (Math.random() * 1e9) >>> 0);
    this.run = newRun(seed, hpParam ? Math.min(1, Math.max(0.01, Number(hpParam) / 100)) : 1);
    const roomParam = Number(params.get('room') ?? 0);
    if (roomParam > 1) startAt(this.run, Math.min(roomParam, FINAL_ROOM + 1));
    const heroParam = params.get('hero');
    if (heroParam && heroParam in WEAPONS && this.run.weapon) this.run.weapon = heroParam as WeaponId;
    if (params.has('elite') && roomParam > 1 && roomParam <= FINAL_ROOM) this.run.current = { type: 'elite', color: 'red', risk: 3 };
    this.botOn = params.has('bot');
    this.god = params.has('god');
    this.speed = Math.max(1, Math.min(8, Number(params.get('speed') ?? 1) || 1));
    this.phase = 'transition';
    this.slots = [];
    this.nearSlot = null;
    this.room = undefined;
    this.overlay = undefined;
    this.invuln = 0;
    this.hitStopT = 0;
    this.dashT = 0;
    this.dashCd = 0;
    this.slipT = 0;
    this.runTime = 0;
    this.fightRoom = false;
    this.pushT = 0;
    this.attackPose = 0;
    this.hurtT = 0;
    this.bossDoor = undefined;
    this.hero = this.run.weapon ? HEROES[this.run.weapon] : WANDERER;
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setZoom(RES);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor(0xffffff);
    if (this.speed > 1) {
      this.tweens.timeScale = this.speed;
      this.time.timeScale = this.speed;
    }

    this.stats = refreshRunStats(this.run);
    this.dashCharges = this.stats.dashCharges;
    this.hud = new Hud(this, this.run.seed, () => this.pauseGame());
    this.hud.update(this.run);

    this.player = this.add.image(SPAWN.x, SPAWN.y, ART, frameName(this.hero.walk[0])).setDepth(20);
    this.setHero(this.hero);
    this.joystick = new Joystick(this, new Phaser.Geom.Rectangle(0, 80, W, H - 80));
    this.joystick.onFlick = (dx, dy) => this.tryDash(dx, dy);

    const hooks: CombatHooks = {
      getPlayer: () => ({ x: this.player.x, y: this.player.y, r: PLAYER_RADIUS }),
      hurtPlayer: (d) => this.hurtPlayer(d),
      healPlayer: (n) => this.heal(n),
      hitStop: (ms) => {
        this.hitStopT = Math.max(this.hitStopT, ms / 1000);
      },
      shake: (ms, i) => this.cameras.main.shake(ms, i),
      attackSpeedMult: () => (this.slipT > 0 ? 1 + this.stats.slipBonus : 1),
      onAttack: (angle) => {
        this.attackPose = 0.16;
        this.attackAngle = angle;
      },
      onEliteSpawn: (name) => {
        this.combat.floatText(W / 2, 280, `ELİT: ${name}`, '#E63946', 20);
        this.hud.setBoss(`ELİT: ${name}`, 1);
      },
      onCleared: () => this.onRoomCleared(),
      onBossPhase: (p) => {
        this.combat.floatText(W / 2, 300, `FAZ ${p}`, '#E63946', 22);
      },
      onBossDead: () => {
        this.bossDoor?.shatter();
        this.win();
      },
    };
    this.combat = new Combat(this, this.run, hooks, () => this.stats, new Rng(hashSeed(this.run.seed, 5000)));

    this.createIris();

    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D,SHIFT,X') as typeof this.wasd;
    const act = () => this.onButton();
    const dash = () => this.tryDash();
    kb.on('keydown-SPACE', act);
    kb.on('keydown-ENTER', act);
    kb.on('keydown-SHIFT', dash);
    kb.on('keydown-X', dash);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown-SPACE', act);
      kb.off('keydown-ENTER', act);
      kb.off('keydown-SHIFT', dash);
      kb.off('keydown-X', dash);
      this.combat.destroy();
    });
    // sound needs a first tap/key in the browser
    const unlock = () => {
      audio.unlock();
      audio.startMusic();
    };
    this.input.once('pointerdown', unlock);
    kb.once('keydown', unlock);

    // a phone call or switching apps pauses the run
    const onHidden = () => this.pauseGame();
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden));
    const esc = () => this.pauseGame();
    kb.on('keydown-ESC', esc);
    kb.on('keydown-P', esc);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown-ESC', esc);
      kb.off('keydown-P', esc);
    });

    if (new URLSearchParams(window.location.search).has('debug')) (window as unknown as { __nd: RunScene }).__nd = this;

    this.buildRoom();
    this.irisOpen(SPAWN.x, SPAWN.y, () => this.beginRoom());
  }

  // ---------------------------------------------------------------- room

  private buildRoom(): void {
    this.room?.destroy(true);
    const room = this.add.container(0, 0).setDepth(1);
    this.room = room;
    this.slots = [];
    this.nearSlot = null;
    this.rewardRng = new Rng(hashSeed(this.run.seed, 700 + this.run.roomNo));

    const offers = generateOffers(this.run);
    const isBossRoom = this.run.roomNo > FINAL_ROOM;
    const xs = offers.length === 1 || isBossRoom ? [DOOR_X.center] : [DOOR_X.left, DOOR_X.right];
    const bigDoor = (offers.length === 1 && offers[0].type === 'boss') || isBossRoom;
    const gapHalf = bigDoor ? (DoorView.FRAME_W * 1.35) / 2 - 4 : DoorView.FRAME_W / 2 - 4;
    const gaps = offers.length || isBossRoom ? xs : [];

    // brick walls (the top wall has gaps for the doors, the bottom one for the entry door)
    const g = this.add.graphics();
    const segs: [number, number, number, number][] = [
      [ROOM.x, ROOM.y, ROOM.wall, ROOM.h],
      [ROOM.x + ROOM.w - ROOM.wall, ROOM.y, ROOM.wall, ROOM.h],
      [ROOM.x, ROOM.y + ROOM.h - ROOM.wall, ROOM.w, ROOM.wall],
    ];
    let cursor = ROOM.x;
    for (const dx of gaps) {
      segs.push([cursor, ROOM.y, dx - gapHalf - cursor, ROOM.wall]);
      cursor = dx + gapHalf;
    }
    segs.push([cursor, ROOM.y, ROOM.x + ROOM.w - cursor, ROOM.wall]);
    for (const [x, y, w, h] of segs) {
      g.fillStyle(COLOR.white, 1).fillRect(x, y, w, h);
      g.lineStyle(1.2, COLOR.black, 0.85);
      const horizontal = w > h;
      const len = horizontal ? w : h;
      for (let t = 12; t < len - 4; t += 18) {
        if (horizontal) g.lineBetween(x + t, y + 1, x + t, y + h - 1);
        else g.lineBetween(x + 1, y + t, x + w - 1, y + t);
      }
    }
    for (const [x, y, w, h] of segs) g.lineStyle(2.5, COLOR.black, 1).strokeRect(x, y, w, h);
    room.add(g);

    const type = this.run.current.type;
    const locked = LOCKED_TYPES.includes(type);
    offers.forEach((offer, i) => {
      const dx = xs[i];
      const view = new DoorView(this, dx, ROOM.y, offer, bigDoor);
      const mat = new DoorMat(this, dx, INNER.y + 70, offer);
      view.setDoorState(locked ? 'locked' : 'closed');
      room.add([mat, view]);
      const slot: DoorSlot = { view, mat, offer, x: dx };
      this.slots.push(slot);
      // tapping the mat you stand on also enters
      const hit = this.add.rectangle(dx, mat.y, DoorMat.W, DoorMat.H, 0xffffff, 0.001).setInteractive();
      hit.on('pointerdown', () => {
        if (this.phase === 'play' && this.nearSlot === slot) this.chooseDoor(slot);
      });
      room.add(hit);
    });
    if (isBossRoom) {
      // the Kapıcı guards a giant locked door; it shatters when he falls
      this.bossDoor = new DoorView(this, DOOR_X.center, ROOM.y, null, true);
      this.bossDoor.setDoorState('locked');
      room.add(this.bossDoor);
    }
    this.enterHint = makeText(this, 0, 0, 'KAPIYA DOĞRU İT ▲', { size: 9, color: '#ffffff' }).setDepth(22).setVisible(false);
    this.enterHint.setBackgroundColor('#111111').setPadding(4, 2, 4, 2);
    room.add(this.enterHint);
    this.pushT = 0;

    // first rooms teach the controls (below the room, where the thumb rests)
    const tips =
      this.run.roomNo === 1
        ? 'dokun ve sürükle: yürü\nhızlı kaydırıp bırak: atıl (dash)\nkapının önüne çık, kapıya doğru it: gir'
        : this.run.roomNo === 2
          ? 'saldırı otomatik: sen sadece konum al\nkırmızı uyarıları gör, kaydırıp bırak ve kaç!'
          : '';
    if (tips) room.add(makeText(this, W / 2, ROOM.y + ROOM.h + 52, tips, { size: 10, bold: false, color: '#888888' }));

    // the door we came through swings shut behind the player
    if (this.run.roomNo > 1) {
      const entry = new DoorView(this, W / 2, ROOM.y + ROOM.h, null);
      entry.setScale(1, -1);
      entry.openT = 1;
      entry.setDoorState('open');
      room.add(entry);
      this.time.delayedCall(450, () => entry.close());
    }

    this.player.setPosition(SPAWN.x, SPAWN.y).setVisible(true).setScale(this.heroScale).setAlpha(1).setAngle(0);

    // fights
    this.fightRoom = false;
    if (this.run.roomNo > FINAL_ROOM) {
      this.combat.startBoss();
      this.fightRoom = true;
    } else if (FIGHT_TYPES.includes(type)) {
      const force = new URLSearchParams(window.location.search).get('elite') as EnemyId | null;
      this.combat.startFight(this.run.roomNo, this.run.current.risk, type === 'elite', force ?? undefined);
      this.fightRoom = true;
    } else {
      this.combat.reset();
    }
  }

  /** Called when the iris has opened: the room is live. */
  private beginRoom(): void {
    this.setPhase('play');
    const cur = this.run.current;
    const p = this.player;
    if (cur.type === 'heal' && this.gain > 0) this.combat.floatText(p.x, p.y - 30, `+${this.gain} CAN`, '#2EC47A', 16);
    if (cur.type === 'weapon' && this.run.weapon) this.combat.floatText(p.x, p.y - 30, `${WEAPONS[this.run.weapon].name} SV.${this.run.weaponLevel}`, '#111111', 16);
    if (this.run.roomNo > FINAL_ROOM) this.hud.setBoss('KAPICI', 1);
    else if (!this.combat.elite) this.hud.setBoss(null);
    if (cur.type === 'event') this.time.delayedCall(300, () => this.openEvent());
    if (cur.type === 'chest') this.time.delayedCall(300, () => this.openChest());
  }

  private setPhase(p: Phase): void {
    this.phase = p;
    this.joystick.enabled = p === 'play';
    if (p !== 'play') this.joystick.release();
  }

  // ---------------------------------------------------------------- hero look

  private setHero(h: HeroDef): void {
    this.hero = h;
    this.player.setFrame(frameName(h.walk[0]));
    this.heroScale = h.height / this.player.frame.height;
    this.player.setScale(this.heroScale);
  }

  private animatePlayer(dt: number, moving: boolean, inputX: number): void {
    const p = this.player;
    const h = this.hero;
    this.animT += dt;
    this.attackPose = Math.max(0, this.attackPose - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    let f: string;
    if (this.dashT > 0) f = h.dash;
    else if (this.attackPose > 0) f = h.attack;
    else if (moving && h.walk.length > 1) f = h.walk[Math.floor(this.animT * 8) % h.walk.length];
    else f = h.walk[0];
    const fn = frameName(f);
    if (p.frame.name !== fn) p.setFrame(fn);

    if (this.attackPose > 0) p.setFlipX(Math.cos(this.attackAngle) < 0);
    else if (Math.abs(inputX) > 0.1) p.setFlipX(inputX < 0);
    else if (this.dashT > 0) p.setFlipX(this.dashDir.x < 0);

    const walkBob = moving && this.dashT <= 0 ? Math.abs(Math.sin(this.animT * 9)) * 0.06 : Math.sin(this.animT * 3) * 0.015;
    p.setScale(this.heroScale * (this.dashT > 0 ? 1.08 : 1), this.heroScale * (1 + walkBob));
    p.setAngle(moving && this.dashT <= 0 && h.walk.length === 1 ? Math.sin(this.animT * 9) * 5 : 0);
    p.setAlpha(this.invuln > 0 && this.dashT <= 0 && Math.floor(this.invuln * 24) % 2 === 0 ? 0.35 : 1);
    if (this.hurtT > 0) p.setTint(COLOR.red);
    else p.clearTint();
  }

  // ---------------------------------------------------------------- input / update

  update(_time: number, delta: number): void {
    for (let i = 0; i < this.speed; i++) this.step(Math.min(delta / 1000, 0.05));
    const maxC = this.stats.dashCharges;
    this.hud.setDash(this.dashCharges, maxC, this.dashCharges < maxC ? 1 - Phaser.Math.Clamp(this.dashCd / this.stats.dashCooldown, 0, 1) : 1);
  }

  private moveInput(): Phaser.Math.Vector2 {
    let vx = this.joystick.vec.x + this.botVec.x;
    let vy = this.joystick.vec.y + this.botVec.y;
    if (this.cursors.left.isDown || this.wasd.A.isDown) vx -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) vx += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) vy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) vy += 1;
    const len = Math.hypot(vx, vy);
    if (len > 1) {
      vx /= len;
      vy /= len;
    }
    return new Phaser.Math.Vector2(vx, vy);
  }

  private step(dt: number): void {
    if (this.phase === 'play' || this.phase === 'reward') this.bot(dt);
    if (this.phase !== 'play') return;
    if (this.hitStopT > 0) {
      this.hitStopT -= dt;
      return;
    }
    this.runTime += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.slipT = Math.max(0, this.slipT - dt);

    // dash charges regenerate one at a time
    if (this.dashCharges < this.stats.dashCharges) {
      this.dashCd -= dt;
      if (this.dashCd <= 0) {
        this.dashCharges++;
        this.dashCd = this.stats.dashCooldown;
        if (this.dashCharges === this.stats.dashCharges) this.readyPing();
      }
    }

    const p = this.player;
    const input = this.moveInput();
    const moving = input.length() > 0.1;
    if (moving) this.lastDir.copy(input).normalize();

    if (this.dashT > 0) {
      this.dashT -= dt;
      this.moveBy(this.dashDir.x * 400 * dt, this.dashDir.y * 400 * dt);
      this.trailT -= dt;
      if (this.trailT <= 0) {
        this.trailT = 0.03;
        const ghost = this.add.image(p.x, p.y, ART, p.frame.name).setScale(p.scaleX, p.scaleY).setAlpha(0.4).setDepth(19).setFlipX(p.flipX).setTint(COLOR.blue);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 260, onComplete: () => ghost.destroy() });
      }
      if (this.dashT <= 0) this.endDash();
    } else {
      const sp = this.stats.speed * this.combat.slowAt(p.x, p.y);
      this.moveBy(input.x * sp * dt, input.y * sp * dt);
    }
    this.animatePlayer(dt, moving, input.x);

    this.combat.update(dt);

    if (this.run.roomNo > FINAL_ROOM && this.combat.boss && !this.combat.boss.dead) {
      this.hud.setBoss('KAPICI', this.combat.boss.hp / this.combat.boss.maxHp);
    } else if (this.combat.elite) {
      const e = this.combat.elite;
      this.hud.setBoss(e.dead ? null : `ELİT: ${e.def.name}`, e.hp / e.maxHp);
      if (e.dead) this.combat.elite = null;
    }

    // which door mat are we standing on? (only open doors)
    this.nearSlot = null;
    for (const s of this.slots) {
      if (s.view.state !== 'closed') continue;
      const pad = 8;
      const hw = DoorMat.W / 2 + pad;
      const bottom = s.mat.y + DoorMat.H / 2 + pad;
      if (Math.abs(p.x - s.mat.x) <= hw && p.y >= ROOM.y && p.y <= bottom) this.nearSlot = s;
    }
    // walking into the door enters it: keep pushing up for a moment (the mat outline fills)
    const pushing = this.nearSlot !== null && input.y < -0.3;
    this.pushT = pushing ? this.pushT + dt : Math.max(0, this.pushT - dt * 3);
    for (const s of this.slots) s.mat.setPush(s === this.nearSlot ? this.pushT / PUSH_TIME : 0);
    if (this.enterHint) {
      const show = this.nearSlot !== null && !pushing;
      this.enterHint.setVisible(show);
      if (show && this.nearSlot) this.enterHint.setPosition(this.nearSlot.x, this.nearSlot.mat.y + DoorMat.H / 2 + 12);
    }
    if (this.nearSlot && this.pushT >= PUSH_TIME) this.chooseDoor(this.nearSlot);
  }

  private moveBy(dx: number, dy: number): void {
    const p = this.player;
    p.x = Phaser.Math.Clamp(p.x + dx, INNER.x + PLAYER_RADIUS, INNER.x + INNER.w - PLAYER_RADIUS);
    p.y = Phaser.Math.Clamp(p.y + dy, INNER.y + PLAYER_RADIUS, INNER.y + INNER.h - PLAYER_RADIUS);
  }

  private onButton(): void {
    if (this.phase !== 'play') return;
    if (this.nearSlot) this.chooseDoor(this.nearSlot);
    else this.tryDash();
  }

  /** Dash toward (dx, dy) (a flick), or along the stick / last direction. */
  private tryDash(dx?: number, dy?: number): void {
    if (this.phase !== 'play' || this.dashT > 0 || this.dashCharges <= 0) return;
    if (dx !== undefined && dy !== undefined) this.dashDir.set(dx, dy).normalize();
    else {
      const input = this.moveInput();
      this.dashDir.copy(input.length() > 0.2 ? input.normalize() : this.lastDir);
    }
    this.lastDir.copy(this.dashDir);
    this.dashT = 0.17;
    this.invuln = Math.max(this.invuln, 0.3);
    if (this.dashCharges === this.stats.dashCharges) this.dashCd = this.stats.dashCooldown;
    this.dashCharges--;
    audio.sfx('dash');
    this.combat.fx('fx_whoosh', this.player.x - this.dashDir.x * 10, this.player.y - this.dashDir.y * 10, 34, 220, Math.atan2(this.dashDir.y, this.dashDir.x) + Math.PI);
  }

  /** Small blue flash on the player when the dash is ready again. */
  private readyPing(): void {
    const r = this.add.circle(this.player.x, this.player.y, 14, COLOR.blue, 0).setStrokeStyle(2, COLOR.blue, 0.8).setDepth(19);
    this.tweens.add({ targets: r, scale: 1.8, alpha: 0, duration: 260, onComplete: () => r.destroy() });
  }

  private endDash(): void {
    this.combat.shock(this.player.x, this.player.y);
    if (this.stats.slipBonus > 0) this.slipT = 1.5;
  }

  // ---------------------------------------------------------------- pause

  private pauseGame(): void {
    if (this.phase !== 'play') return;
    this.pausedFrom = this.phase;
    this.setPhase('paused');
    this.tweens.pauseAll();
    this.time.paused = true;
    showPausePanel(this, {
      onResume: () => {
        this.tweens.resumeAll();
        this.time.paused = false;
        this.setPhase(this.pausedFrom);
      },
      onMenu: () => {
        this.tweens.resumeAll();
        this.time.paused = false;
        this.scene.start('Menu');
      },
    });
  }

  // ---------------------------------------------------------------- damage / healing

  private hurtPlayer(dmg: number): void {
    if (this.phase !== 'play' || this.invuln > 0) return;
    const d = Math.max(1, Math.round(dmg * this.stats.taken));
    if (!this.god) this.run.hp -= d;
    this.invuln = 0.6;
    this.hurtT = 0.12;
    audio.sfx('hurt');
    this.cameras.main.shake(140, 0.006);
    this.hitStopT = Math.max(this.hitStopT, 0.05);
    this.combat.floatText(this.player.x, this.player.y - 24, `-${d}`, '#E63946', 15);
    this.hud.update(this.run);
    if (this.run.hp <= 0) {
      this.run.hp = 0;
      this.hud.update(this.run);
      this.lose();
    }
  }

  private heal(n: number): void {
    const before = this.run.hp;
    this.run.hp = Math.min(this.run.maxHp, this.run.hp + n);
    if (this.run.hp > before) {
      if (n >= 2) this.combat.floatText(this.player.x, this.player.y - 24, `+${Math.round(n)}`, '#2EC47A', 13);
      this.hud.update(this.run);
    }
  }

  private refreshStats(): void {
    this.stats = refreshRunStats(this.run);
    this.dashCharges = Math.max(0, Math.min(this.dashCharges + Math.max(0, this.stats.dashCharges - 1), this.stats.dashCharges));
    this.hud.update(this.run);
  }

  // ---------------------------------------------------------------- clearing a room, rewards, events

  private onRoomCleared(): void {
    this.combat.clearProjectiles();
    if (this.run.roomNo > FINAL_ROOM) return; // boss: handled by onBossDead
    audio.sfx('door');
    this.time.delayedCall(500, () => {
      if (this.phase !== 'play') return;
      const cur = this.run.current;
      const { count, boosted } = cardCountForRisk(cur.risk);
      const color: RewardColorId = cur.color === 'neutral' ? 'red' : cur.color;
      this.openPicker('ODA TEMİZ', `${COLORS[color].name} kartı seç`, () => drawCards(this.run, color, count, this.rewardRng, boosted), () => this.unlockDoors());
    });
  }

  private openPicker(title: string, subtitle: string, make: () => Card[], onDone: () => void): void {
    this.setPhase('reward');
    this.overlay = new CardPicker(this, {
      title,
      subtitle,
      cards: make(),
      currentLevel: (id) => this.run.upgrades[id as UpgradeId] ?? 0,
      rerolls: this.run.rerolls,
      onReroll: () => {
        this.run.rerolls = Math.max(0, this.run.rerolls - 1);
        return make();
      },
      onPick: (card) => {
        this.pickCard(card);
        onDone();
      },
    });
  }

  private pickCard(card: Card): void {
    const ret = applyCard(this.run, card);
    this.refreshStats();
    if (card.kind === 'upgrade' && card.id === 'heart') this.heal(ret);
    const name = card.kind === 'upgrade' ? UPGRADES[card.id].name : 'İyileşme';
    this.combat.floatText(this.player.x, this.player.y - 30, name.toUpperCase(), '#111111', 14);
  }

  private unlockDoors(): void {
    this.setPhase('play');
    this.overlay = undefined;
    for (const s of this.slots) s.view.setDoorState('closed');
    audio.sfx('door');
    this.combat.floatText(W / 2, 250, 'KAPILAR AÇILDI', '#111111', 14);
  }

  private openEvent(): void {
    this.setPhase('reward');
    if (this.run.eventId === 'altar') {
      this.overlay = new ChoicePanel(this, 'g_question', 'GİZEMLİ SUNAK', 'Karanlık bir sunak canından bir parça istiyor. Karşılığında mor bir güç verir.', [
        {
          label: 'KABUL ET',
          sub: 'maks can -10, mor kart seç',
          onPick: () => {
            this.run.maxHpBonus -= 10;
            this.refreshStats();
            this.openPicker('SUNAK', 'MOR kartı seç', () => drawCards(this.run, 'purple', 3, this.rewardRng), () => this.unlockDoors());
          },
        },
        { label: 'REDDET', sub: 'yoluna devam et', onPick: () => this.unlockDoors() },
      ]);
    } else {
      this.overlay = new ChoicePanel(this, 'g_question', 'TÜCCAR HAYALET', 'Hayalet fısıldıyor: "Biraz can ver, istediğin gücü al."', [
        {
          label: 'ÖDE: -20 CAN',
          sub: 'istediğin renkten kart',
          onPick: () => {
            if (this.run.hp > 20) {
              this.run.hp -= 20;
              this.hud.update(this.run);
              this.openPicker('TÜCCAR', 'bir renk seç', () => drawOnePerColor(this.run, this.rewardRng), () => this.unlockDoors());
            } else {
              this.combat.floatText(W / 2, 300, 'YETERLİ CANIN YOK', '#E63946', 14);
              this.unlockDoors();
            }
          },
        },
        { label: 'GEÇ', sub: 'yoluna devam et', onPick: () => this.unlockDoors() },
      ]);
    }
  }

  private openChest(): void {
    this.setPhase('reward');
    const color: RewardColorId = this.run.current.color === 'neutral' ? 'red' : this.run.current.color;
    this.overlay = new ChoicePanel(this, 'g_chest', 'LANETLİ SANDIK', "Aç ve şansını dene: yarı yarıya büyük ödül, yarı yarıya canının %20'sini kaybet.", [
      {
        label: 'AÇ',
        sub: '%50 seviye 2 kart / %50 -%20 can',
        onPick: () => {
          if (this.rewardRng.chance(0.5)) {
            this.openPicker('SANDIK AÇILDI', `${COLORS[color].name}: güçlü kart`, () => drawCards(this.run, color, 2, this.rewardRng, 2), () => this.unlockDoors());
          } else {
            const loss = Math.max(1, Math.round(this.run.maxHp * 0.2));
            this.run.hp = Math.max(1, this.run.hp - loss);
            this.cameras.main.shake(200, 0.007);
            audio.sfx('hurt');
            this.combat.floatText(W / 2, 300, `LANET: -${loss} CAN`, '#E63946', 16);
            this.hud.update(this.run);
            this.unlockDoors();
          }
        },
      },
      { label: 'GEÇ', sub: 'riske girme', onPick: () => this.unlockDoors() },
    ]);
  }

  // ---------------------------------------------------------------- choosing a door

  private chooseDoor(slot: DoorSlot): void {
    this.setPhase('enter');
    this.nearSlot = null;
    this.pushT = 0;
    slot.mat.setPush(0);
    this.enterHint?.setVisible(false);
    audio.sfx('door');

    slot.view.open();
    for (const s of this.slots) {
      if (s === slot) continue;
      s.view.setDoorState('locked');
      s.mat.dim();
    }

    this.player.setAngle(0).setAlpha(1);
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
            slot.view.close(() => this.startTransition(slot));
          },
        });
      },
    });
  }

  private startTransition(slot: DoorSlot): void {
    this.setPhase('transition');
    this.irisClose(slot.x, ROOM.y - 8, () => this.advance(slot.offer));
  }

  /** Runs while the screen is fully black: the next room only exists after the player committed. */
  private advance(offer: DoorOffer): void {
    const hpBefore = this.run.hp;
    const picking = this.run.roomNo === 1;
    enterRoom(this.run, offer);
    if (picking && this.run.weapon) this.setHero(HEROES[this.run.weapon]);
    this.refreshStats();
    if (this.stats.roomHeal > 0) this.heal(Math.round(this.run.maxHp * this.stats.roomHeal));
    this.gain = this.run.hp - hpBefore;
    this.saveBest(this.run.roomNo);
    this.hud.update(this.run);
    this.buildRoom();
    this.irisOpen(SPAWN.x, SPAWN.y, () => this.beginRoom());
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

  private irisOpen(x: number, y: number, done: () => void): void {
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
        done();
      },
    });
  }

  // ---------------------------------------------------------------- end of run

  private saveBest(room: number): void {
    try {
      const best = Number(localStorage.getItem('nd_best') ?? 0);
      if (room > best) localStorage.setItem('nd_best', String(room));
    } catch {
      /* storage can be blocked */
    }
  }

  private report(won: boolean): void {
    (window as unknown as { __nd_result?: unknown }).__nd_result = {
      won,
      room: this.run.roomNo,
      hp: this.run.hp,
      kills: this.run.kills,
      seconds: Math.round(this.runTime),
      upgrades: { ...this.run.upgrades },
    };
  }

  private lose(): void {
    if (this.phase === 'dead' || this.phase === 'end') return;
    this.setPhase('dead');
    this.report(false);
    audio.sfx('lose');
    this.cameras.main.shake(300, 0.01);
    this.player.setAlpha(1).setAngle(0);
    this.tweens.add({ targets: this.player, angle: 90, alpha: 0.3, duration: 500 });
    this.time.delayedCall(900, () => this.showEnd(false));
  }

  private win(): void {
    if (this.phase === 'end') return;
    this.setPhase('end');
    this.report(true);
    audio.sfx('win');
    this.saveBest(FINAL_ROOM + 1);
    try {
      localStorage.setItem('nd_wins', String(Number(localStorage.getItem('nd_wins') ?? 0) + 1));
    } catch {
      /* ignore */
    }
    this.hud.setBoss(null);
    this.time.delayedCall(700, () => this.showEnd(true));
  }

  private showEnd(won: boolean): void {
    this.setPhase('end');
    showEndPanel(this, {
      won,
      run: this.run,
      seconds: this.runTime,
      onRestart: () => this.scene.restart({ seed: (Math.random() * 1e9) >>> 0 }),
      onMenu: () => this.scene.start('Menu'),
    });
  }

  // ---------------------------------------------------------------- test bot (?bot=1)

  private bot(dt: number): void {
    this.botVec.set(0, 0);
    if (!this.botOn) return;
    if (this.phase === 'reward') {
      this.botT += dt;
      if (this.botT > 0.7 && this.overlay?.active) {
        this.botT = 0;
        this.overlay.autoPick();
      }
      return;
    }
    if (this.phase !== 'play') return;
    const p = this.player;
    if (this.fightRoom && !this.combat.cleared) {
      let best: { x: number; y: number } | null = null;
      let bd = Infinity;
      for (const e of this.combat.enemies) {
        if (e.dead || e.state === 'spawn') continue;
        const d = Math.hypot(e.sprite.x - p.x, e.sprite.y - p.y);
        if (d < bd) {
          bd = d;
          best = { x: e.sprite.x, y: e.sprite.y };
        }
      }
      if (best && bd > this.stats.range * 0.7) this.botVec.set(best.x - p.x, best.y - p.y).normalize();
      return;
    }
    const open = this.slots.filter((s) => s.view.state === 'closed');
    if (open.length === 0) return;
    const target = open[this.run.seed % open.length];
    if (this.nearSlot) {
      this.botT += dt;
      if (this.botT > 0.4) {
        this.botT = 0;
        this.chooseDoor(this.nearSlot);
      }
      return;
    }
    this.botVec.set(target.mat.x - p.x, target.mat.y - p.y).normalize();
  }
}
