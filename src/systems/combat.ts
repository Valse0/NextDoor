import Phaser from 'phaser';
import { COLOR, INNER } from '../config';
import { ELITE_KINDS, ENEMIES, SPAWNABLE, type EnemyDef, type EnemyId } from '../data/enemies';
import { ART, frameName } from '../ui/glyphs';
import { makeText } from '../ui/text';
import { aiBrute, aiGhost, aiRunner, aiShooter, aiSkeleton, aiSlime, aiSpider } from './ai';
import { audio } from './audio';
import { updateBoss } from './boss';
import { aiBanshee, aiBrood, aiFiend, aiWolf } from './elites';
import type { RunState } from './progression';
import type { Rng } from './rng';
import type { Stats } from './stats';

export interface P {
  x: number;
  y: number;
  r: number;
}

export interface Enemy {
  id: number;
  def: EnemyDef;
  sprite: Phaser.GameObjects.Image;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  radius: number;
  state: string;
  t: number;
  dur: number;
  cd: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  sx: number;
  sy: number;
  n: number; // generic counter (combo steps, burst shots)
  hit: boolean;
  hurt: number;
  dead: boolean;
  phase: number;
  timers: Record<string, number>;
  hidden: boolean; // faded out: cannot be targeted or hurt
  warn: boolean; // set by the AI each frame while an attack is telegraphed
  lift: number; // 0-1, visual jump height
  baseScale: number;
  animT: number;
}

type AiFn = (c: Combat, e: Enemy, dt: number, p: P) => void;

const AI: Record<EnemyId, AiFn> = {
  runner: aiRunner,
  shooter: aiShooter,
  brute: (c, e, dt, p) => aiBrute(c, e, dt, p, 58),
  slime: aiSlime,
  slimelet: aiSlime,
  ghost: aiGhost,
  skeleton: aiSkeleton,
  spider: aiSpider,
  spiderling: aiRunner,
  wolf: aiWolf,
  brood: aiBrood,
  fiend: aiFiend,
  banshee: aiBanshee,
  boss: updateBoss,
};

interface Bullet {
  obj: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  dmg: number;
  life: number;
}

interface PlayerBolt {
  obj: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  pierce: number;
  hitIds: number[];
}

interface PendingSpawn {
  id: EnemyId;
  x: number;
  y: number;
  t: number;
  fx: Phaser.GameObjects.Image;
}

/** A slowing web on the floor. */
interface Zone {
  x: number;
  y: number;
  r: number;
  life: number;
}

export interface CombatHooks {
  getPlayer(): P;
  hurtPlayer(dmg: number): void;
  healPlayer(n: number): void;
  hitStop(ms: number): void;
  shake(ms: number, intensity: number): void;
  attackSpeedMult(): number;
  onAttack(angle: number): void;
  onCleared(): void;
  onBossPhase(phase: number): void;
  onBossDead(): void;
  onEliteSpawn(name: string): void;
}

export const RED = COLOR.red;

export class Combat {
  enemies: Enemy[] = [];
  cleared = false;
  boss: Enemy | null = null;
  elite: Enemy | null = null;
  private active = false;
  private nextId = 1;
  private pending: PendingSpawn[] = [];
  private waves: EnemyId[][] = [];
  private waveDelay = 0;
  private bullets: Bullet[] = [];
  private bolts: PlayerBolt[] = [];
  private zones: Zone[] = [];
  private attackTimer = 0.4;
  private attackCount = 0;
  private hpMult = 1;
  private dmgMult = 1;
  private tele: Phaser.GameObjects.Graphics;
  private floor: Phaser.GameObjects.Graphics;
  private bars: Phaser.GameObjects.Graphics;

  constructor(
    readonly scene: Phaser.Scene,
    private run: RunState,
    readonly hooks: CombatHooks,
    private stats: () => Stats,
    readonly rng: Rng,
  ) {
    this.floor = scene.add.graphics().setDepth(3);
    this.tele = scene.add.graphics().setDepth(12);
    this.bars = scene.add.graphics().setDepth(30);
  }

  // ------------------------------------------------------------------ room setup

  /** Prepare a fight room. Enemies appear after a short delay. */
  startFight(roomNo: number, risk: number, elite: boolean, forceElite?: EnemyId): void {
    this.reset();
    this.active = true;
    this.hpMult = 1 + 0.08 * (roomNo - 2) + 0.12 * (risk - 1);
    this.dmgMult = 1 + 0.04 * (roomNo - 2);

    const list: EnemyId[] = [];
    if (elite) {
      // the elite comes alone first; a small escort follows when it is down to half
      this.waves.push([forceElite && ELITE_KINDS.includes(forceElite) ? forceElite : this.rng.pick(ELITE_KINDS)]);
      const escort: EnemyId[] = [];
      this.fillBudget(escort, 4 + (risk >= 3 ? 2 : 0), roomNo);
      if (escort.length) this.waves.push(escort);
      this.waveDelay = 0.9;
      return;
    }
    const budget = (4 + 1.5 * roomNo) * (risk === 1 ? 1 : risk === 2 ? 1.3 : 1.7);
    this.fillBudget(list, budget, roomNo);
    // waves of at most 5 enemies; big enemies first so the room feels like an escalation
    list.sort((a, b) => ENEMIES[b].threat - ENEMIES[a].threat);
    for (let i = 0; i < list.length; i += 5) this.waves.push(list.slice(i, i + 5));
    this.waveDelay = 0.9;
  }

  private fillBudget(list: EnemyId[], budget: number, roomNo: number): void {
    const allowed = SPAWNABLE.filter((id) => ENEMIES[id].minRoom <= roomNo);
    let left = budget;
    let guard = 0;
    while (left > 0.5 && guard++ < 40) {
      const options = allowed.filter((id) => ENEMIES[id].threat <= left + 0.5);
      if (options.length === 0) break;
      const id = this.rng.weighted(options, (o) => ENEMIES[o].weight);
      list.push(id);
      left -= ENEMIES[id].threat;
    }
    if (list.length === 0) list.push(allowed[0]);
  }

  startBoss(): void {
    this.reset();
    this.active = true;
    this.hpMult = 1;
    this.dmgMult = 1;
    this.waveDelay = 1.4;
    this.waves = [['boss']];
  }

  /** Remove flying bullets (used when a room is cleared). */
  clearProjectiles(): void {
    for (const b of this.bullets) b.obj.destroy();
    for (const b of this.bolts) b.obj.destroy();
    this.bullets = [];
    this.bolts = [];
  }

  reset(): void {
    for (const e of this.enemies) e.sprite.destroy();
    for (const s of this.pending) s.fx.destroy();
    this.clearProjectiles();
    this.enemies = [];
    this.pending = [];
    this.waves = [];
    this.zones = [];
    this.cleared = false;
    this.active = false;
    this.boss = null;
    this.elite = null;
    this.tele.clear();
    this.floor.clear();
    this.bars.clear();
  }

  // ------------------------------------------------------------------ main update

  update(dt: number): void {
    this.tele.clear();
    this.floor.clear();
    if (!this.active) return;
    const p = this.hooks.getPlayer();

    this.updateZones(dt);
    this.updateSpawns(dt, p);
    this.updatePlayerAttack(dt, p);
    this.updateBolts(dt);
    for (const e of this.enemies) if (!e.dead) this.updateEnemy(e, dt, p);
    this.updateBullets(dt, p);
    this.separate();
    this.drawBars();

    if (!this.cleared && this.waves.length === 0 && this.pending.length === 0 && this.enemies.every((e) => e.dead)) {
      this.cleared = true;
      this.zones = [];
      this.hooks.onCleared();
    }
  }

  private updateSpawns(dt: number, p: P): void {
    // next wave once the room is (almost) empty; an elite lets its escort in at half health
    const alive = this.enemies.filter((e) => !e.dead);
    const eliteHalf = this.elite && !this.elite.dead && this.elite.hp < this.elite.maxHp * 0.5;
    const elitePending = this.pending.some((s) => s.id !== 'boss' && ENEMIES[s.id].elite);
    const ready = alive.length + this.pending.length <= 1 && !elitePending && !(this.elite && !this.elite.dead && !eliteHalf);
    if (this.waves.length > 0 && (ready || eliteHalf)) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) {
        const wave = this.waves.shift()!;
        for (const id of wave) {
          const big = id === 'boss' || ENEMIES[id].elite;
          const pos = big ? { x: INNER.x + INNER.w / 2, y: INNER.y + 130 } : this.spawnPoint(p, 110);
          this.queueSpawn(id, pos.x, pos.y, big ? 1.0 : 0.7);
        }
        this.waveDelay = 0.6;
      }
    }
    for (const sp of this.pending) {
      sp.t -= dt;
      sp.fx.rotation += dt * 2.5;
    }
    const done = this.pending.filter((s) => s.t <= 0);
    this.pending = this.pending.filter((s) => s.t > 0);
    for (const s of done) {
      s.fx.destroy();
      this.spawnEnemy(s.id, s.x, s.y);
    }
  }

  /** Show a red summoning circle, the enemy appears when it finishes. */
  queueSpawn(id: EnemyId, x: number, y: number, t = 0.7): void {
    const big = id === 'boss' || ENEMIES[id].elite;
    const fx = this.scene.add.image(x, y, ART, 'fx_magic').setDepth(4).setTint(RED).setAlpha(0.75);
    const target = ((big ? 2.2 : 1) * (ENEMIES[id].radius * 2 + 14)) / fx.frame.width;
    fx.setScale(0.01);
    this.scene.tweens.add({ targets: fx, scale: target, duration: 260, ease: 'Back.easeOut' });
    this.pending.push({ id, x, y, t, fx });
  }

  private spawnPoint(p: { x: number; y: number }, minDist: number): { x: number; y: number } {
    for (let i = 0; i < 20; i++) {
      const x = this.rng.int(INNER.x + 28, INNER.x + INNER.w - 28);
      const y = this.rng.int(INNER.y + 120, INNER.y + INNER.h - 40);
      if (Math.hypot(x - p.x, y - p.y) >= minDist) return { x, y };
    }
    return { x: INNER.x + INNER.w / 2, y: INNER.y + 160 };
  }

  spawnEnemy(id: EnemyId, x: number, y: number): Enemy {
    const def = ENEMIES[id];
    const hp = Math.round(def.hp * this.hpMult);
    const frame = frameName(def.frames[0]);
    const sprite = this.scene.add.image(x, y, ART, frame).setDepth(15);
    const baseScale = def.size / sprite.frame.height;
    sprite.setScale(0.01);
    this.scene.tweens.add({ targets: sprite, scale: baseScale, duration: 280, ease: 'Back.easeOut' });
    const e: Enemy = {
      id: this.nextId++,
      def,
      sprite,
      hp,
      maxHp: hp,
      dmg: def.dmg * this.dmgMult,
      speed: def.speed,
      radius: def.radius,
      state: 'spawn',
      t: 0,
      dur: 0.3,
      cd: 0.8,
      tx: 0,
      ty: 0,
      vx: 0,
      vy: 0,
      sx: x,
      sy: y,
      n: 0,
      hit: false,
      hurt: 0,
      dead: false,
      phase: 1,
      timers: {},
      hidden: false,
      warn: false,
      lift: 0,
      baseScale,
      animT: Math.random() * 3,
    };
    this.enemies.push(e);
    if (id === 'boss') {
      this.boss = e;
      e.timers.atk = 2.2;
      e.timers.ring = 4;
      e.timers.summon = 6;
      audio.sfx('boss');
      this.hooks.shake(500, 0.008);
    } else if (def.elite) {
      this.elite = e;
      audio.sfx('boss');
      this.hooks.shake(300, 0.006);
      this.hooks.onEliteSpawn(def.name);
    }
    return e;
  }

  // ------------------------------------------------------------------ player attack

  targetable(e: Enemy): boolean {
    return !e.dead && e.state !== 'spawn' && !e.hidden;
  }

  private nearestEnemy(x: number, y: number, range: number, exclude?: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const e of this.enemies) {
      if (!this.targetable(e) || exclude?.has(e.id)) continue;
      const d = Math.hypot(e.sprite.x - x, e.sprite.y - y) - e.radius;
      if (d <= range && d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private updatePlayerAttack(dt: number, p: P): void {
    const st = this.stats();
    this.attackTimer -= dt * this.hooks.attackSpeedMult();
    if (this.attackTimer > 0) return;
    const target = this.nearestEnemy(p.x, p.y, st.range);
    if (!target) {
      this.attackTimer = 0;
      return;
    }
    this.attackCount++;
    this.attack(target, false);
    if (st.echoEvery > 0 && this.attackCount % st.echoEvery === 0) {
      this.scene.time.delayedCall(150, () => {
        if (!this.active) return;
        const pl = this.hooks.getPlayer();
        const t2 = this.nearestEnemy(pl.x, pl.y, this.stats().range);
        if (t2) this.attack(t2, true);
      });
    }
    this.attackTimer = st.interval;
  }

  private attack(target: Enemy, echo: boolean): void {
    const st = this.stats();
    const p = this.hooks.getPlayer();
    const angle = Math.atan2(target.sprite.y - p.y, target.sprite.x - p.x);
    this.hooks.onAttack(angle);

    if (st.kind === 'arc') {
      const spin = st.arcDeg >= 360;
      const half = (st.arcDeg / 2) * (Math.PI / 180);
      this.slashFx(p.x, p.y, angle, st.range, spin ? Math.PI : half, spin);
      for (const e of [...this.enemies]) {
        if (!this.targetable(e)) continue;
        const d = Math.hypot(e.sprite.x - p.x, e.sprite.y - p.y);
        if (d > st.range + e.radius) continue;
        const a = Math.atan2(e.sprite.y - p.y, e.sprite.x - p.x);
        const diff = Math.abs(Phaser.Math.Angle.Wrap(a - angle));
        if (spin || diff <= half) {
          this.playerHit(e, 1, p.x, p.y);
          if (echo && st.echoHeals) this.hooks.healPlayer(1);
        }
      }
    } else {
      const n = st.bolts;
      for (let i = 0; i < n; i++) {
        const a = angle + (i - (n - 1) / 2) * (st.bolt === 'arrow' ? 0.12 : 0.22);
        const obj =
          st.bolt === 'arrow'
            ? this.scene.add.image(p.x, p.y, 'arrow').setScale(0.5).setRotation(a).setDepth(16)
            : this.scene.add.image(p.x, p.y, ART, 'fx_comet').setRotation(a).setDepth(16);
        if (st.bolt !== 'arrow') obj.setScale(26 / obj.frame.width);
        this.bolts.push({ obj, vx: Math.cos(a) * st.boltSpeed, vy: Math.sin(a) * st.boltSpeed, life: 0.9, pierce: st.pierce, hitIds: [] });
      }
      if (echo && st.echoHeals) this.hooks.healPlayer(1);
    }
    audio.sfx('hit');
  }

  /** One player hit on an enemy, with crit, chain, knockback and numbers. */
  private playerHit(e: Enemy, mult: number, fromX: number, fromY: number): void {
    const st = this.stats();
    const crit = Math.random() < st.critChance;
    const dmg = st.damage * mult * (crit ? st.critMult : 1);
    this.damage(e, dmg, crit);
    if (st.knockback > 0 && !e.dead) {
      const heavy = e.def.elite || e.def.id === 'boss';
      const d = Math.hypot(e.sprite.x - fromX, e.sprite.y - fromY) || 1;
      const k = st.knockback * (heavy ? 0.15 : 1);
      this.moveBy(e, ((e.sprite.x - fromX) / d) * k, ((e.sprite.y - fromY) / d) * k);
    }
    if (crit && st.chainBounces > 0) this.chain(e, st);
  }

  private chain(from: Enemy, st: Stats): void {
    const seen = new Set<number>([from.id]);
    let cur = from;
    for (let i = 0; i < st.chainBounces; i++) {
      const next = this.nearestEnemy(cur.sprite.x, cur.sprite.y, 95, seen);
      if (!next) break;
      seen.add(next.id);
      const g = this.scene.add.graphics().setDepth(17);
      g.lineStyle(3, COLOR.purple, 1).lineBetween(cur.sprite.x, cur.sprite.y, next.sprite.x, next.sprite.y);
      this.scene.tweens.add({ targets: g, alpha: 0, duration: 160, onComplete: () => g.destroy() });
      const crit = st.chainCanCrit && Math.random() < st.critChance;
      this.damage(next, st.damage * st.chainPct * (crit ? st.critMult : 1), crit);
      cur = next;
    }
  }

  /** Dash-end shock wave (Şok Dalgası). */
  shock(x: number, y: number): void {
    const st = this.stats();
    if (st.shockPct <= 0) return;
    const ring = this.scene.add.circle(x, y, 8, COLOR.purple, 0.25).setStrokeStyle(3, COLOR.purple, 1).setDepth(11);
    this.scene.tweens.add({ targets: ring, scale: st.shockRadius / 8, alpha: 0, duration: 260, onComplete: () => ring.destroy() });
    for (const e of [...this.enemies]) {
      if (!this.targetable(e)) continue;
      if (Math.hypot(e.sprite.x - x, e.sprite.y - y) <= st.shockRadius + e.radius) this.damage(e, st.damage * st.shockPct, false);
    }
  }

  private updateBolts(dt: number): void {
    for (const b of this.bolts) {
      b.obj.x += b.vx * dt;
      b.obj.y += b.vy * dt;
      b.life -= dt;
      for (const e of this.enemies) {
        if (!this.targetable(e) || b.hitIds.includes(e.id)) continue;
        if (Math.hypot(e.sprite.x - b.obj.x, e.sprite.y - b.obj.y) <= e.radius + 4) {
          b.hitIds.push(e.id);
          this.playerHit(e, 1, b.obj.x - b.vx, b.obj.y - b.vy);
          if (b.hitIds.length > b.pierce) b.life = -1;
          break;
        }
      }
      const out = b.obj.x < INNER.x || b.obj.x > INNER.x + INNER.w || b.obj.y < INNER.y || b.obj.y > INNER.y + INNER.h;
      if (out || b.life <= 0) {
        b.obj.destroy();
        b.life = -1;
      }
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }

  // ------------------------------------------------------------------ damage

  damage(e: Enemy, amount: number, crit: boolean): void {
    if (e.dead || e.state === 'spawn' || e.hidden) return;
    if (e.timers.invuln > 0) return;
    const a = amount * (e.timers.stun > 0 ? 1.5 : 1);
    e.hp -= a;
    e.hurt = 0.08;
    this.number(e.sprite.x, e.sprite.y - e.def.size / 2, Math.round(a), crit || e.timers.stun > 0);
    this.fx('fx_star', e.sprite.x + Phaser.Math.Between(-6, 6), e.sprite.y + Phaser.Math.Between(-6, 6), crit ? 22 : 14, 120);
    if (crit) audio.sfx('crit');
    if (e.hp <= 0) this.kill(e);
  }

  private kill(e: Enemy): void {
    e.dead = true;
    this.run.kills++;
    const st = this.stats();
    if (st.lifeOnKill > 0) this.hooks.healPlayer(st.lifeOnKill);
    const x = e.sprite.x;
    const y = e.sprite.y;
    if (e.def.id === 'boss') {
      this.bossDeath(e);
      return;
    }
    audio.sfx('kill');
    this.burst(x, y, Math.max(6, Math.round(e.def.size / 5)), COLOR.black);
    this.fx(e.def.elite ? 'fx_boom' : 'fx_puff', x, y, e.def.size * (e.def.elite ? 1.6 : 0.9), e.def.elite ? 420 : 260);
    this.hooks.hitStop(e.def.elite ? 160 : 45);
    if (e.def.elite) {
      this.hooks.shake(400, 0.01);
      audio.sfx('slam');
    }
    e.sprite.destroy();
    if (e.def.id === 'slime') {
      for (const side of [-1, 1]) this.spawnEnemy('slimelet', x + side * 10, y + 4).dur = 0.15;
    }
    if (st.pullPct > 0) {
      const boom = this.scene.add.circle(x, y, 6, COLOR.purple, 0.3).setStrokeStyle(2, COLOR.purple, 1).setDepth(11);
      this.scene.tweens.add({ targets: boom, scale: st.pullRadius / 6, alpha: 0, duration: 220, onComplete: () => boom.destroy() });
      for (const o of [...this.enemies]) {
        if (this.targetable(o) && Math.hypot(o.sprite.x - x, o.sprite.y - y) <= st.pullRadius + o.radius) this.damage(o, st.damage * st.pullPct, false);
      }
    }
  }

  private bossDeath(e: Enemy): void {
    this.hooks.shake(900, 0.012);
    this.hooks.hitStop(220);
    audio.sfx('slam');
    this.bullets.forEach((b) => b.obj.destroy());
    this.bullets = [];
    for (const o of this.enemies) if (o !== e && !o.dead) this.kill(o);
    let n = 0;
    const timer = this.scene.time.addEvent({
      delay: 90,
      repeat: 11,
      callback: () => {
        n++;
        if (n % 2) e.sprite.setTint(RED);
        else e.sprite.setTintFill(0x111111);
        this.burst(e.sprite.x + Phaser.Math.Between(-30, 30), e.sprite.y + Phaser.Math.Between(-30, 30), 10, n % 2 ? COLOR.black : RED);
        this.fx('fx_burst', e.sprite.x + Phaser.Math.Between(-36, 36), e.sprite.y + Phaser.Math.Between(-36, 36), 40, 260);
        audio.sfx('kill');
        if (n >= 12) {
          timer.remove();
          this.burst(e.sprite.x, e.sprite.y, 40, COLOR.black);
          this.fx('fx_boom', e.sprite.x, e.sprite.y, 200, 700);
          this.scene.tweens.add({
            targets: e.sprite,
            alpha: 0,
            scale: e.sprite.scale * 1.4,
            duration: 500,
            onComplete: () => {
              e.sprite.destroy();
              this.hooks.onBossDead();
            },
          });
        }
      },
    });
  }

  // ------------------------------------------------------------------ enemy update

  private updateEnemy(e: Enemy, dt: number, p: P): void {
    const s = e.sprite;
    e.hurt = Math.max(0, e.hurt - dt);
    e.t += dt;
    e.animT += dt;
    if (e.timers.stun > 0) e.timers.stun -= dt;
    if (e.state === 'spawn') {
      if (e.t >= e.dur) {
        e.state = 'move';
        e.t = 0;
      }
      return;
    }
    e.warn = false;
    if (e.timers.stun > 0) {
      e.lift = 0;
      this.stars(s.x, s.y - e.def.size / 2);
    } else AI[e.def.id](this, e, dt, p);

    // looks: frame animation, bob, jump lift, flashes
    const def = e.def;
    if (def.frames.length > 1) {
      const idx = Math.floor(e.animT * (def.fps ?? 4)) % def.frames.length;
      const f = frameName(def.frames[idx]);
      if (s.frame.name !== f) s.setFrame(f);
    }
    const bob = def.float ? 1 + Math.sin(e.animT * 4) * 0.05 : 1 + Math.abs(Math.sin(e.animT * 7)) * 0.06;
    const up = 1 + 0.35 * e.lift;
    s.setScale(e.baseScale * up, e.baseScale * up * bob);
    s.setOrigin(0.5, 0.5 + e.lift * 0.45);
    s.setAngle(def.float ? Math.sin(e.animT * 3) * 5 : 0);
    if (!def.float) s.setFlipX(p.x < s.x);
    if (e.lift > 0.02) this.shadow(s.x, s.y + def.size * 0.35, def.size * 0.7);
    s.setAlpha(e.hidden ? 0.16 : 1);
    if (e.hurt > 0) s.setTintFill(0x111111);
    else if (e.warn) {
      if (Math.floor(e.t * 14) % 2) s.setTint(RED);
      else s.clearTint();
    } else if (e.timers.stun > 0) s.setTint(0x8fb4ff);
    else s.clearTint();
  }

  // ------------------------------------------------------------------ movement helpers for AI

  moveToward(e: Enemy, x: number, y: number, speed: number, dt: number): void {
    const dx = x - e.sprite.x;
    const dy = y - e.sprite.y;
    const d = Math.hypot(dx, dy) || 1;
    this.moveBy(e, (dx / d) * speed * dt, (dy / d) * speed * dt);
  }

  /** Moves and returns true when a wall stopped the move. */
  moveBy(e: Enemy, dx: number, dy: number): boolean {
    const r = e.radius;
    const nx = e.sprite.x + dx;
    const ny = e.sprite.y + dy;
    e.sprite.x = Phaser.Math.Clamp(nx, INNER.x + r, INNER.x + INNER.w - r);
    e.sprite.y = Phaser.Math.Clamp(ny, INNER.y + r, INNER.y + INNER.h - r);
    return e.sprite.x !== nx || e.sprite.y !== ny;
  }

  /** Random free floor point at least `minDist` from (x, y). */
  freePoint(x: number, y: number, minDist: number, maxDist = 999): { x: number; y: number } {
    for (let i = 0; i < 24; i++) {
      const px = this.rng.int(INNER.x + 30, INNER.x + INNER.w - 30);
      const py = this.rng.int(INNER.y + 40, INNER.y + INNER.h - 30);
      const d = Math.hypot(px - x, py - y);
      if (d >= minDist && d <= maxDist) return { x: px, y: py };
    }
    return { x: INNER.x + INNER.w / 2, y: INNER.y + INNER.h / 2 };
  }

  clampPoint(x: number, y: number, pad = 24): { x: number; y: number } {
    return { x: Phaser.Math.Clamp(x, INNER.x + pad, INNER.x + INNER.w - pad), y: Phaser.Math.Clamp(y, INNER.y + pad, INNER.y + INNER.h - pad) };
  }

  alive(id: EnemyId): number {
    return this.enemies.filter((e) => !e.dead && e.def.id === id).length + this.pending.filter((s) => s.id === id).length;
  }

  // ------------------------------------------------------------------ bullets, slams, webs and telegraphs

  fireBullet(x: number, y: number, angle: number, speed: number, dmg: number, size = 5): void {
    const obj = this.scene.add.circle(x, y, size, RED, 1).setStrokeStyle(2, COLOR.black, 1).setDepth(18);
    this.bullets.push({ obj, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, dmg, life: 4 });
  }

  ring(x: number, y: number, n: number, speed: number, dmg: number, offset = 0): void {
    for (let i = 0; i < n; i++) this.fireBullet(x, y, offset + (i / n) * Math.PI * 2, speed, dmg);
  }

  /** Circular ground hit (boss slam etc). Damages the player if inside. */
  slamAt(x: number, y: number, r: number, dmg: number): void {
    audio.sfx('slam');
    this.hooks.shake(200, 0.006);
    this.slamRing(x, y, r);
    this.fx('fx_splash', x, y + r * 0.1, r * 0.9, 300);
    const p = this.hooks.getPlayer();
    if (Math.hypot(p.x - x, p.y - y) < r + p.r) this.hooks.hurtPlayer(dmg);
  }

  slamRing(x: number, y: number, r: number): void {
    const ring = this.scene.add.circle(x, y, r, RED, 0.25).setStrokeStyle(3, COLOR.black, 1).setDepth(11);
    this.scene.tweens.add({ targets: ring, alpha: 0, scale: 1.15, duration: 240, onComplete: () => ring.destroy() });
  }

  /** Cone hit in front of an attacker; true when the player was inside. */
  coneHit(x: number, y: number, angle: number, r: number, half: number, dmg: number): boolean {
    const g = this.scene.add.graphics({ x, y }).setDepth(11);
    g.fillStyle(RED, 0.35).slice(0, 0, r, angle - half, angle + half, false).fillPath();
    g.lineStyle(3, COLOR.black, 1).beginPath().arc(0, 0, r, angle - half, angle + half, false).strokePath();
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 200, onComplete: () => g.destroy() });
    const p = this.hooks.getPlayer();
    const d = Math.hypot(p.x - x, p.y - y);
    const a = Math.atan2(p.y - y, p.x - x);
    if (d < r + p.r && Math.abs(Phaser.Math.Angle.Wrap(a - angle)) <= half + 0.15) {
      this.hooks.hurtPlayer(dmg);
      return true;
    }
    return false;
  }

  addWeb(x: number, y: number, r: number, life: number): void {
    this.zones.push({ x, y, r, life });
  }

  /** Movement multiplier for the player standing at (x, y). */
  slowAt(x: number, y: number): number {
    for (const z of this.zones) if (Math.hypot(z.x - x, z.y - y) < z.r) return 0.5;
    return 1;
  }

  private updateZones(dt: number): void {
    const g = this.floor;
    for (const z of this.zones) {
      z.life -= dt;
      const a = Math.min(1, z.life / 0.8);
      g.fillStyle(0xdddddd, 0.35 * a).fillCircle(z.x, z.y, z.r);
      g.lineStyle(1.5, 0x777777, 0.9 * a);
      g.strokeCircle(z.x, z.y, z.r).strokeCircle(z.x, z.y, z.r * 0.62).strokeCircle(z.x, z.y, z.r * 0.28);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + z.x * 0.01;
        g.lineBetween(z.x, z.y, z.x + Math.cos(ang) * z.r, z.y + Math.sin(ang) * z.r);
      }
    }
    this.zones = this.zones.filter((z) => z.life > 0);
  }

  private updateBullets(dt: number, p: P): void {
    for (const b of this.bullets) {
      b.obj.x += b.vx * dt;
      b.obj.y += b.vy * dt;
      b.life -= dt;
      if (Math.hypot(b.obj.x - p.x, b.obj.y - p.y) < b.obj.radius + p.r - 2) {
        this.hooks.hurtPlayer(b.dmg);
        b.life = -1;
      }
      if (b.obj.x < INNER.x - 4 || b.obj.x > INNER.x + INNER.w + 4 || b.obj.y < INNER.y - 4 || b.obj.y > INNER.y + INNER.h + 4) b.life = -1;
      if (b.life <= 0) b.obj.destroy();
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }

  teleCircle(x: number, y: number, r: number, progress: number): void {
    const p = Phaser.Math.Clamp(progress, 0, 1);
    this.tele.fillStyle(RED, 0.1 + 0.15 * p).fillCircle(x, y, r);
    this.tele.lineStyle(2, RED, 0.9).strokeCircle(x, y, r);
    this.tele.fillStyle(RED, 0.3).fillCircle(x, y, r * p);
  }

  teleLine(x1: number, y1: number, x2: number, y2: number, progress: number, width = 0): void {
    const p = Phaser.Math.Clamp(progress, 0, 1);
    if (width > 0) {
      this.tele.lineStyle(width, RED, 0.12 + 0.2 * p).lineBetween(x1, y1, x2, y2);
      this.tele.lineStyle(2, RED, 0.9).lineBetween(x1, y1, x2, y2);
      return;
    }
    this.tele.lineStyle(2 + p * 4, RED, 0.35 + 0.45 * p).lineBetween(x1, y1, x2, y2);
  }

  teleCone(x: number, y: number, angle: number, r: number, half: number, progress: number): void {
    const p = Phaser.Math.Clamp(progress, 0, 1);
    this.tele.fillStyle(RED, 0.1 + 0.15 * p).slice(x, y, r, angle - half, angle + half, false).fillPath();
    this.tele.fillStyle(RED, 0.3).slice(x, y, r * p, angle - half, angle + half, false).fillPath();
    this.tele.lineStyle(2, RED, 0.9).beginPath().arc(x, y, r, angle - half, angle + half, false).strokePath();
  }

  /** Point where a ray from (x, y) leaves the room. */
  wallPoint(x: number, y: number, angle: number, pad = 0): { x: number; y: number } {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tx = dx > 0 ? (INNER.x + INNER.w - pad - x) / dx : dx < 0 ? (INNER.x + pad - x) / dx : Infinity;
    const ty = dy > 0 ? (INNER.y + INNER.h - pad - y) / dy : dy < 0 ? (INNER.y + pad - y) / dy : Infinity;
    const t = Math.max(0, Math.min(tx, ty));
    return { x: x + dx * t, y: y + dy * t };
  }

  shadow(x: number, y: number, w: number): void {
    this.tele.fillStyle(0x111111, 0.18).fillEllipse(x, y, w, w * 0.32);
  }

  private stars(x: number, y: number): void {
    const t = this.scene.time.now / 1000;
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * Math.PI * 2) / 3;
      this.tele.fillStyle(0xf2c14e, 1).fillCircle(x + Math.cos(a) * 14, y + Math.sin(a) * 4, 3);
      this.tele.lineStyle(1, COLOR.black, 1).strokeCircle(x + Math.cos(a) * 14, y + Math.sin(a) * 4, 3);
    }
  }

  // ------------------------------------------------------------------ misc visuals

  private separate(): void {
    const list = this.enemies.filter((e) => !e.dead && e.state !== 'spawn' && e.lift < 0.05);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const dx = b.sprite.x - a.sprite.x;
        const dy = b.sprite.y - a.sprite.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = (a.radius + b.radius) * 0.8;
        if (d < min) {
          const push = (min - d) / 2;
          this.moveBy(a, (-dx / d) * push, (-dy / d) * push);
          this.moveBy(b, (dx / d) * push, (dy / d) * push);
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead || e.def.id === 'boss');
  }

  private drawBars(): void {
    const g = this.bars;
    g.clear();
    for (const e of this.enemies) {
      if (e.dead || e.state === 'spawn' || e.hidden || e.def.id === 'boss' || e.def.elite || e.hp >= e.maxHp) continue;
      const w = Math.max(18, e.def.size * 0.7);
      const x = e.sprite.x - w / 2;
      const y = e.sprite.y - e.def.size / 2 - 7;
      g.fillStyle(COLOR.white, 1).fillRect(x, y, w, 4);
      g.fillStyle(RED, 1).fillRect(x + 0.5, y + 0.5, (w - 1) * Math.max(0, e.hp / e.maxHp), 3);
      g.lineStyle(1, COLOR.black, 1).strokeRect(x, y, w, 4);
    }
  }

  private number(x: number, y: number, n: number, crit: boolean): void {
    const t = makeText(this.scene, x + Phaser.Math.Between(-6, 6), y, String(n), { size: crit ? 16 : 11, color: crit ? '#E63946' : '#111111' }).setDepth(40);
    t.setStroke('#ffffff', 3);
    this.scene.tweens.add({ targets: t, y: y - 22, alpha: 0, duration: crit ? 650 : 480, onComplete: () => t.destroy() });
  }

  floatText(x: number, y: number, str: string, color = '#111111', size = 13): void {
    const t = makeText(this.scene, x, y, str, { size, color }).setDepth(41);
    t.setStroke('#ffffff', 3);
    this.scene.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 900, delay: 200, onComplete: () => t.destroy() });
  }

  /** One-shot effect sprite from the atlas: pops in, fades out. */
  fx(frame: string, x: number, y: number, size: number, ms: number, rotation = Math.random() * Math.PI * 2): void {
    const img = this.scene.add.image(x, y, ART, frame).setDepth(24).setRotation(rotation);
    const s = size / Math.max(img.frame.width, img.frame.height);
    img.setScale(s * 0.6);
    this.scene.tweens.add({ targets: img, scale: s, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
  }

  private slashFx(x: number, y: number, angle: number, range: number, half: number, spin: boolean): void {
    const g = this.scene.add.graphics({ x, y }).setDepth(19);
    g.fillStyle(COLOR.black, 0.16).slice(0, 0, range, angle - half, angle + half, false).fillPath();
    g.lineStyle(3, COLOR.black, 0.9).beginPath().arc(0, 0, range, angle - half, angle + half, false).strokePath();
    g.lineStyle(1.5, COLOR.black, 0.6).beginPath().arc(0, 0, range * 0.72, angle - half * 0.8, angle + half * 0.8, false).strokePath();
    if (spin) this.scene.tweens.add({ targets: g, angle: 120, duration: 140 });
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 130, onComplete: () => g.destroy() });
  }

  burst(x: number, y: number, n: number, color: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 14 + Math.random() * 28;
      const sq = this.scene.add.rectangle(x, y, 4, 4, color, 1).setDepth(25);
      this.scene.tweens.add({
        targets: sq,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        alpha: 0,
        angle: Math.random() * 180,
        duration: 320 + Math.random() * 200,
        onComplete: () => sq.destroy(),
      });
    }
  }

  destroy(): void {
    this.reset();
    this.tele.destroy();
    this.floor.destroy();
    this.bars.destroy();
  }
}
