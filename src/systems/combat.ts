import Phaser from 'phaser';
import { COLOR, INNER } from '../config';
import { ELITE_MODS, ENEMIES, SPAWNABLE, type EliteMod, type EnemyDef, type EnemyId } from '../data/enemies';
import { TILES_KEY, frameOf } from '../ui/glyphs';
import { makeText } from '../ui/text';
import { audio } from './audio';
import { updateBoss } from './boss';
import type { RunState } from './progression';
import type { Rng } from './rng';
import type { Stats } from './stats';

export type EState = 'spawn' | 'move' | 'tele' | 'act' | 'cool' | 'vtele' | 'slam' | 'ring';

export interface Enemy {
  id: number;
  def: EnemyDef;
  sprite: Phaser.GameObjects.Image;
  ring?: Phaser.GameObjects.Arc;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  radius: number;
  state: EState;
  t: number;
  dur: number;
  cd: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  hit: boolean;
  hurt: number;
  mods: EliteMod[];
  dead: boolean;
  phase: number;
  timers: Record<string, number>;
}

interface Bullet {
  obj: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  dmg: number;
  life: number;
}

interface PlayerBolt {
  obj: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  life: number;
}

interface PendingSpawn {
  id: EnemyId;
  x: number;
  y: number;
  t: number;
  mods: EliteMod[];
}

export interface CombatHooks {
  getPlayer(): { x: number; y: number; r: number };
  hurtPlayer(dmg: number): void;
  healPlayer(n: number): void;
  hitStop(ms: number): void;
  shake(ms: number, intensity: number): void;
  attackSpeedMult(): number;
  onCleared(): void;
  onBossPhase(phase: number): void;
  onBossDead(): void;
}

const RED = COLOR.red;

export class Combat {
  enemies: Enemy[] = [];
  cleared = false;
  private active = false;
  private nextId = 1;
  private pending: PendingSpawn[] = [];
  private waves: EnemyId[][] = [];
  private waveDelay = 0;
  private eliteMods: EliteMod[] = [];
  private bullets: Bullet[] = [];
  private bolts: PlayerBolt[] = [];
  private attackTimer = 0.4;
  private attackCount = 0;
  private hpMult = 1;
  private dmgMult = 1;
  private tele: Phaser.GameObjects.Graphics;
  private bars: Phaser.GameObjects.Graphics;
  boss: Enemy | null = null;

  constructor(
    readonly scene: Phaser.Scene,
    private run: RunState,
    readonly hooks: CombatHooks,
    private stats: () => Stats,
    readonly rng: Rng,
  ) {
    this.tele = scene.add.graphics().setDepth(12);
    this.bars = scene.add.graphics().setDepth(30);
  }

  // ------------------------------------------------------------------ room setup

  /** Prepare a fight room. Enemies appear after a short delay. */
  startFight(roomNo: number, risk: number, elite: boolean): void {
    this.reset();
    this.active = true;
    this.hpMult = 1 + 0.08 * (roomNo - 2) + 0.12 * (risk - 1);
    this.dmgMult = 1 + 0.04 * (roomNo - 2);

    const list: EnemyId[] = [];
    if (elite) {
      list.push('elite');
      this.eliteMods = [this.rng.pick(ELITE_MODS)];
      let budget = 5 + (risk >= 3 ? 2 : 0);
      budget = this.fillBudget(list, budget, roomNo);
    } else {
      const budget = (4 + 1.5 * roomNo) * (risk === 1 ? 1 : risk === 2 ? 1.3 : 1.7);
      this.fillBudget(list, budget, roomNo);
    }
    // waves of at most 5 enemies; big enemies first so the room feels like an escalation
    list.sort((a, b) => ENEMIES[b].threat - ENEMIES[a].threat);
    for (let i = 0; i < list.length; i += 5) this.waves.push(list.slice(i, i + 5));
    this.waveDelay = 0.9;
  }

  private fillBudget(list: EnemyId[], budget: number, roomNo: number): number {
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
    if (list.filter((id) => id !== 'elite').length === 0 && !list.includes('elite')) list.push(allowed[0]);
    return left;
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
    for (const e of this.enemies) {
      e.sprite.destroy();
      e.ring?.destroy();
    }
    for (const b of this.bullets) b.obj.destroy();
    for (const b of this.bolts) b.obj.destroy();
    this.enemies = [];
    this.bullets = [];
    this.bolts = [];
    this.pending = [];
    this.waves = [];
    this.cleared = false;
    this.active = false;
    this.boss = null;
    this.eliteMods = [];
    this.tele.clear();
    this.bars.clear();
  }

  // ------------------------------------------------------------------ main update

  update(dt: number): void {
    this.tele.clear();
    if (!this.active) return;
    const p = this.hooks.getPlayer();

    this.updateSpawns(dt, p);
    this.updatePlayerAttack(dt, p);
    this.updateBolts(dt);
    for (const e of this.enemies) if (!e.dead) this.updateEnemy(e, dt, p);
    this.updateBullets(dt, p);
    this.separate();
    this.drawBars();

    if (!this.cleared && this.waves.length === 0 && this.pending.length === 0 && this.enemies.every((e) => e.dead)) {
      this.cleared = true;
      this.hooks.onCleared();
    }
  }

  private updateSpawns(dt: number, p: { x: number; y: number }): void {
    // next wave once the room is (almost) empty
    const alive = this.enemies.filter((e) => !e.dead).length + this.pending.length;
    if (this.waves.length > 0 && alive <= 1) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) {
        const wave = this.waves.shift()!;
        for (const id of wave) {
          const pos = this.spawnPoint(p, id === 'boss' ? 0 : 110);
          const mods = id === 'elite' ? this.eliteMods : [];
          this.pending.push({ id, x: id === 'boss' ? INNER.x + INNER.w / 2 : pos.x, y: id === 'boss' ? INNER.y + 130 : pos.y, t: id === 'boss' ? 1.0 : 0.7, mods });
        }
        this.waveDelay = 0.6;
      }
    }
    for (const sp of this.pending) {
      sp.t -= dt;
      const pulse = 8 + Math.sin(sp.t * 18) * 2;
      this.tele.lineStyle(2, RED, 0.8).strokeCircle(sp.x, sp.y, pulse + (sp.id === 'boss' ? 30 : 4));
      this.tele.lineStyle(2, RED, 0.8).lineBetween(sp.x - 5, sp.y - 5, sp.x + 5, sp.y + 5).lineBetween(sp.x + 5, sp.y - 5, sp.x - 5, sp.y + 5);
    }
    const ready = this.pending.filter((s) => s.t <= 0);
    this.pending = this.pending.filter((s) => s.t > 0);
    for (const s of ready) this.spawnEnemy(s.id, s.x, s.y, s.mods);
  }

  private spawnPoint(p: { x: number; y: number }, minDist: number): { x: number; y: number } {
    for (let i = 0; i < 20; i++) {
      const x = this.rng.int(INNER.x + 28, INNER.x + INNER.w - 28);
      const y = this.rng.int(INNER.y + 120, INNER.y + INNER.h - 40);
      if (Math.hypot(x - p.x, y - p.y) >= minDist) return { x, y };
    }
    return { x: INNER.x + INNER.w / 2, y: INNER.y + 160 };
  }

  spawnEnemy(id: EnemyId, x: number, y: number, mods: EliteMod[] = []): Enemy {
    const def = ENEMIES[id];
    const hp = Math.round(def.hp * this.hpMult);
    const sprite = this.scene.add.image(x, y, TILES_KEY, frameOf(def.sprite)).setDepth(15);
    const targetScale = def.size / 16;
    sprite.setScale(0.01);
    this.scene.tweens.add({ targets: sprite, scaleX: targetScale, scaleY: targetScale, duration: 280, ease: 'Back.easeOut' });
    const e: Enemy = {
      id: this.nextId++,
      def,
      sprite,
      hp,
      maxHp: hp,
      dmg: def.dmg * this.dmgMult,
      speed: def.speed * (mods.includes('fast') ? 1.5 : 1),
      radius: def.radius,
      state: 'spawn',
      t: 0,
      dur: 0.3,
      cd: 0.8,
      tx: 0,
      ty: 0,
      vx: 0,
      vy: 0,
      hit: false,
      hurt: 0,
      mods,
      dead: false,
      phase: 1,
      timers: {},
    };
    if (mods.length) {
      const col = mods[0] === 'fast' ? COLOR.blue : mods[0] === 'armored' ? 0x777777 : COLOR.purple;
      e.ring = this.scene.add.circle(x, y, def.radius + 6, 0, 0).setStrokeStyle(2.5, col, 1).setDepth(14);
    }
    if (mods.includes('volley')) e.timers.volley = 3.5;
    this.enemies.push(e);
    if (id === 'boss') {
      this.boss = e;
      e.timers.atk = 2.2;
      e.timers.ring = 4;
      e.timers.summon = 6;
      audio.sfx('boss');
      this.hooks.shake(500, 0.008);
    }
    return e;
  }

  // ------------------------------------------------------------------ player attack

  private nearestEnemy(x: number, y: number, range: number, exclude?: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const e of this.enemies) {
      if (e.dead || e.state === 'spawn' || exclude?.has(e.id)) continue;
      const d = Math.hypot(e.sprite.x - x, e.sprite.y - y) - e.radius;
      if (d <= range && d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private updatePlayerAttack(dt: number, p: { x: number; y: number }): void {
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

    if (st.kind === 'arc') {
      const half = (st.arcDeg / 2) * (Math.PI / 180);
      this.slashFx(p.x, p.y, angle, st.range, st.arcDeg >= 360 ? Math.PI : half);
      for (const e of [...this.enemies]) {
        if (e.dead || e.state === 'spawn') continue;
        const d = Math.hypot(e.sprite.x - p.x, e.sprite.y - p.y);
        if (d > st.range + e.radius) continue;
        const a = Math.atan2(e.sprite.y - p.y, e.sprite.x - p.x);
        const diff = Math.abs(Phaser.Math.Angle.Wrap(a - angle));
        if (st.arcDeg >= 360 || diff <= half) {
          this.playerHit(e, 1);
          if (echo && st.echoHeals) this.hooks.healPlayer(1);
        }
      }
    } else {
      const n = st.bolts;
      for (let i = 0; i < n; i++) {
        const a = angle + (i - (n - 1) / 2) * 0.22;
        const obj = this.scene.add.circle(p.x, p.y, 4, COLOR.black, 1).setStrokeStyle(1.5, COLOR.white, 1).setDepth(16);
        this.bolts.push({ obj, vx: Math.cos(a) * 270, vy: Math.sin(a) * 270, life: 0.9 });
      }
      if (echo && st.echoHeals) this.hooks.healPlayer(1);
    }
    audio.sfx('hit');
  }

  /** One player hit on an enemy, with crit, chain and numbers. */
  private playerHit(e: Enemy, mult: number): void {
    const st = this.stats();
    const crit = Math.random() < st.critChance;
    const dmg = st.damage * mult * (crit ? st.critMult : 1);
    this.damage(e, dmg, crit);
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
      if (e.dead || e.state === 'spawn') continue;
      if (Math.hypot(e.sprite.x - x, e.sprite.y - y) <= st.shockRadius + e.radius) this.damage(e, st.damage * st.shockPct, false);
    }
  }

  private updateBolts(dt: number): void {
    for (const b of this.bolts) {
      b.obj.x += b.vx * dt;
      b.obj.y += b.vy * dt;
      b.life -= dt;
      let used = false;
      for (const e of this.enemies) {
        if (e.dead || e.state === 'spawn') continue;
        if (Math.hypot(e.sprite.x - b.obj.x, e.sprite.y - b.obj.y) <= e.radius + 4) {
          this.playerHit(e, 1);
          used = true;
          break;
        }
      }
      const out = b.obj.x < INNER.x || b.obj.x > INNER.x + INNER.w || b.obj.y < INNER.y || b.obj.y > INNER.y + INNER.h;
      if (used || out || b.life <= 0) {
        b.obj.destroy();
        b.life = -1;
      }
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }

  // ------------------------------------------------------------------ damage

  damage(e: Enemy, amount: number, crit: boolean): void {
    if (e.dead || e.state === 'spawn') return;
    if (e.id === this.boss?.id && e.timers.invuln > 0) return;
    const a = amount * (e.mods.includes('armored') ? 0.7 : 1);
    e.hp -= a;
    e.hurt = 0.08;
    this.number(e.sprite.x, e.sprite.y - e.def.size / 2, Math.round(a), crit);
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
    this.hooks.hitStop(45);
    e.sprite.destroy();
    e.ring?.destroy();
    if (st.pullPct > 0) {
      const boom = this.scene.add.circle(x, y, 6, COLOR.purple, 0.3).setStrokeStyle(2, COLOR.purple, 1).setDepth(11);
      this.scene.tweens.add({ targets: boom, scale: st.pullRadius / 6, alpha: 0, duration: 220, onComplete: () => boom.destroy() });
      for (const o of [...this.enemies]) {
        if (!o.dead && o.state !== 'spawn' && Math.hypot(o.sprite.x - x, o.sprite.y - y) <= st.pullRadius + o.radius) this.damage(o, st.damage * st.pullPct, false);
      }
    }
  }

  private bossDeath(e: Enemy): void {
    this.hooks.shake(900, 0.012);
    this.hooks.hitStop(220);
    audio.sfx('slam');
    this.bullets.forEach((b) => b.obj.destroy());
    this.bullets = [];
    let n = 0;
    const timer = this.scene.time.addEvent({
      delay: 90,
      repeat: 11,
      callback: () => {
        n++;
        e.sprite.setTintFill(n % 2 ? 0xffffff : RED);
        this.burst(e.sprite.x + Phaser.Math.Between(-30, 30), e.sprite.y + Phaser.Math.Between(-30, 30), 10, n % 2 ? COLOR.black : RED);
        audio.sfx('kill');
        if (n >= 12) {
          timer.remove();
          this.burst(e.sprite.x, e.sprite.y, 40, COLOR.black);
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

  // ------------------------------------------------------------------ enemy AI

  private updateEnemy(e: Enemy, dt: number, p: { x: number; y: number; r: number }): void {
    const s = e.sprite;
    e.hurt = Math.max(0, e.hurt - dt);
    e.t += dt;
    if (e.state === 'spawn') {
      if (e.t >= e.dur) {
        e.state = 'move';
        e.t = 0;
      }
      return;
    }
    s.setFlipX(p.x < s.x);
    if (e.hurt > 0) s.setTintFill(0xffffff);
    else if (e.state === 'tele' || e.state === 'vtele' || e.state === 'slam' || e.state === 'ring') s.setTintFill(Math.floor(e.t * 14) % 2 ? RED : 0x111111);
    else s.clearTint();
    if (e.ring) e.ring.setPosition(s.x, s.y);

    switch (e.def.id) {
      case 'runner': this.aiRunner(e, dt, p); break;
      case 'shooter': this.aiShooter(e, dt, p); break;
      case 'brute': this.aiBrute(e, dt, p, 58); break;
      case 'elite': this.aiBrute(e, dt, p, 74); break;
      case 'boss': updateBoss(this, e, dt, p); break;
    }
  }

  moveToward(e: Enemy, x: number, y: number, speed: number, dt: number): void {
    const dx = x - e.sprite.x;
    const dy = y - e.sprite.y;
    const d = Math.hypot(dx, dy) || 1;
    this.moveBy(e, (dx / d) * speed * dt, (dy / d) * speed * dt);
  }

  moveBy(e: Enemy, dx: number, dy: number): void {
    const r = e.radius;
    e.sprite.x = Phaser.Math.Clamp(e.sprite.x + dx, INNER.x + r, INNER.x + INNER.w - r);
    e.sprite.y = Phaser.Math.Clamp(e.sprite.y + dy, INNER.y + r, INNER.y + INNER.h - r);
  }

  private aiRunner(e: Enemy, dt: number, p: { x: number; y: number; r: number }): void {
    const s = e.sprite;
    const dist = Math.hypot(p.x - s.x, p.y - s.y);
    if (e.state === 'move') {
      this.moveToward(e, p.x, p.y, e.speed, dt);
      e.cd -= dt;
      if (dist < 90 && e.cd <= 0) {
        e.state = 'tele';
        e.t = 0;
        e.dur = 0.45;
        const d = dist || 1;
        e.vx = (p.x - s.x) / d;
        e.vy = (p.y - s.y) / d;
      }
    } else if (e.state === 'tele') {
      this.teleLine(s.x, s.y, s.x + e.vx * 130, s.y + e.vy * 130, e.t / e.dur);
      if (e.t >= e.dur) {
        e.state = 'act';
        e.t = 0;
        e.dur = 0.28;
        e.hit = false;
      }
    } else if (e.state === 'act') {
      this.moveBy(e, e.vx * 270 * dt, e.vy * 270 * dt);
      if (!e.hit && dist < e.radius + p.r) {
        e.hit = true;
        this.hooks.hurtPlayer(e.dmg);
      }
      if (e.t >= e.dur) {
        e.state = 'cool';
        e.t = 0;
        e.dur = 0.6;
      }
    } else if (e.state === 'cool') {
      if (e.t >= e.dur) {
        e.state = 'move';
        e.cd = 0.9;
      }
    }
  }

  private aiShooter(e: Enemy, dt: number, p: { x: number; y: number; r: number }): void {
    const s = e.sprite;
    const dist = Math.hypot(p.x - s.x, p.y - s.y) || 1;
    if (e.state === 'move') {
      if (dist > 190) this.moveToward(e, p.x, p.y, e.speed, dt);
      else if (dist < 130) this.moveToward(e, s.x - (p.x - s.x), s.y - (p.y - s.y), e.speed, dt);
      else this.moveBy(e, (-(p.y - s.y) / dist) * e.speed * 0.5 * dt, ((p.x - s.x) / dist) * e.speed * 0.5 * dt);
      e.cd -= dt;
      if (e.cd <= 0 && dist < 300) {
        e.state = 'tele';
        e.t = 0;
        e.dur = 0.65;
        e.hit = false;
      }
    } else if (e.state === 'tele') {
      if (e.t < e.dur - 0.2) {
        e.vx = (p.x - s.x) / dist;
        e.vy = (p.y - s.y) / dist;
      }
      this.teleLine(s.x, s.y, s.x + e.vx * 220, s.y + e.vy * 220, e.t / e.dur);
      if (e.t >= e.dur) {
        this.fireBullet(s.x, s.y, Math.atan2(e.vy, e.vx), 135, e.dmg);
        e.state = 'cool';
        e.t = 0;
        e.dur = 0.4;
      }
    } else if (e.state === 'cool' && e.t >= e.dur) {
      e.state = 'move';
      e.cd = 2.2 + this.rng.next() * 0.8;
    }
  }

  private aiBrute(e: Enemy, dt: number, p: { x: number; y: number; r: number }, slamR: number): void {
    const s = e.sprite;
    const dist = Math.hypot(p.x - s.x, p.y - s.y);
    if (e.state === 'move') {
      this.moveToward(e, p.x, p.y, e.speed, dt);
      e.cd -= dt;
      if (dist < slamR + 14 && e.cd <= 0) {
        e.state = 'tele';
        e.t = 0;
        e.dur = 0.6;
      }
      if (e.mods.includes('volley')) {
        e.timers.volley -= dt;
        if (e.timers.volley <= 0) {
          e.state = 'vtele';
          e.t = 0;
          e.dur = 0.55;
        }
      }
    } else if (e.state === 'tele') {
      this.teleCircle(s.x, s.y, slamR, e.t / e.dur);
      if (e.t >= e.dur) {
        audio.sfx('slam');
        this.hooks.shake(120, 0.004);
        this.slamRing(s.x, s.y, slamR);
        if (Math.hypot(p.x - s.x, p.y - s.y) < slamR + p.r) this.hooks.hurtPlayer(e.dmg);
        e.state = 'cool';
        e.t = 0;
        e.dur = 0.8;
      }
    } else if (e.state === 'vtele') {
      this.teleCircle(s.x, s.y, e.radius + 18, e.t / e.dur);
      if (e.t >= e.dur) {
        this.ring(s.x, s.y, 8, 110, e.dmg * 0.55, e.id % 2 ? 0.2 : 0);
        e.timers.volley = 4.5;
        e.state = 'cool';
        e.t = 0;
        e.dur = 0.6;
      }
    } else if (e.state === 'cool' && e.t >= e.dur) {
      e.state = 'move';
      e.cd = 1.5;
    }
  }

  // ------------------------------------------------------------------ bullets and telegraphs (also used by the boss)

  fireBullet(x: number, y: number, angle: number, speed: number, dmg: number): void {
    const obj = this.scene.add.circle(x, y, 5, RED, 1).setStrokeStyle(2, COLOR.black, 1).setDepth(18);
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
    const p = this.hooks.getPlayer();
    if (Math.hypot(p.x - x, p.y - y) < r + p.r) this.hooks.hurtPlayer(dmg);
  }

  private slamRing(x: number, y: number, r: number): void {
    const ring = this.scene.add.circle(x, y, r, RED, 0.25).setStrokeStyle(3, COLOR.black, 1).setDepth(11);
    this.scene.tweens.add({ targets: ring, alpha: 0, scale: 1.15, duration: 240, onComplete: () => ring.destroy() });
  }

  private updateBullets(dt: number, p: { x: number; y: number; r: number }): void {
    for (const b of this.bullets) {
      b.obj.x += b.vx * dt;
      b.obj.y += b.vy * dt;
      b.life -= dt;
      if (Math.hypot(b.obj.x - p.x, b.obj.y - p.y) < 5 + p.r - 2) {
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

  teleLine(x1: number, y1: number, x2: number, y2: number, progress: number): void {
    const p = Phaser.Math.Clamp(progress, 0, 1);
    this.tele.lineStyle(2 + p * 4, RED, 0.35 + 0.45 * p).lineBetween(x1, y1, x2, y2);
  }

  // ------------------------------------------------------------------ misc visuals

  private separate(): void {
    const list = this.enemies.filter((e) => !e.dead && e.state !== 'spawn');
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
      if (e.dead || e.state === 'spawn' || e.def.id === 'boss' || e.hp >= e.maxHp) continue;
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

  private slashFx(x: number, y: number, angle: number, range: number, half: number): void {
    const g = this.scene.add.graphics({ x, y }).setDepth(19);
    g.fillStyle(COLOR.black, 0.28).slice(0, 0, range, angle - half, angle + half, false).fillPath();
    g.lineStyle(2.5, COLOR.black, 0.9).beginPath().arc(0, 0, range, angle - half, angle + half, false).strokePath();
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 110, onComplete: () => g.destroy() });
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

  alive(): number {
    return this.enemies.filter((e) => !e.dead).length + this.pending.length + this.waves.length;
  }

  destroy(): void {
    this.reset();
    this.tele.destroy();
    this.bars.destroy();
  }
}
