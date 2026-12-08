import { audio } from './audio';
import type { Combat, Enemy, P } from './combat';

/**
 * Regular enemies. Every attack shows a red telegraph first (e.warn = true makes the sprite blink red).
 * States are plain strings; `e.t` counts time in the current state, `e.dur` is its length.
 */

function go(e: Enemy, state: string, dur = 0): void {
  e.state = state;
  e.t = 0;
  e.dur = dur;
}

/** Koşucu / Yarasa: chases, then a telegraphed straight lunge. Also used by spiderlings. */
export function aiRunner(c: Combat, e: Enemy, dt: number, p: P): void {
  const s = e.sprite;
  const dist = Math.hypot(p.x - s.x, p.y - s.y);
  const small = e.def.id === 'spiderling';
  if (e.state === 'move') {
    c.moveToward(e, p.x, p.y, e.speed, dt);
    e.cd -= dt;
    if (dist < (small ? 60 : 90) && e.cd <= 0) {
      go(e, 'tele', small ? 0.35 : 0.45);
      const d = dist || 1;
      e.vx = (p.x - s.x) / d;
      e.vy = (p.y - s.y) / d;
    }
  } else if (e.state === 'tele') {
    e.warn = true;
    const len = small ? 80 : 130;
    c.teleLine(s.x, s.y, s.x + e.vx * len, s.y + e.vy * len, e.t / e.dur);
    if (e.t >= e.dur) {
      go(e, 'act', small ? 0.22 : 0.28);
      e.hit = false;
    }
  } else if (e.state === 'act') {
    c.moveBy(e, e.vx * 270 * dt, e.vy * 270 * dt);
    if (!e.hit && dist < e.radius + p.r) {
      e.hit = true;
      c.hooks.hurtPlayer(e.dmg);
    }
    if (e.t >= e.dur) go(e, 'cool', 0.6);
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
    e.cd = 0.9;
  }
}

/** Atıcı / Göz: keeps its distance and fires one aimed shot. */
export function aiShooter(c: Combat, e: Enemy, dt: number, p: P): void {
  const s = e.sprite;
  const dist = Math.hypot(p.x - s.x, p.y - s.y) || 1;
  if (e.state === 'move') {
    strafe(c, e, dt, p, dist, 130, 190);
    e.cd -= dt;
    if (e.cd <= 0 && dist < 300) go(e, 'tele', 0.65);
  } else if (e.state === 'tele') {
    e.warn = true;
    if (e.t < e.dur - 0.2) {
      e.vx = (p.x - s.x) / dist;
      e.vy = (p.y - s.y) / dist;
    }
    c.teleLine(s.x, s.y, s.x + e.vx * 220, s.y + e.vy * 220, e.t / e.dur);
    if (e.t >= e.dur) {
      c.fireBullet(s.x, s.y, Math.atan2(e.vy, e.vx), 135, e.dmg);
      go(e, 'cool', 0.4);
    }
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
    e.cd = 2.2 + c.rng.next() * 0.8;
  }
}

/** Keep a distance band from the player, circling when inside it. */
export function strafe(c: Combat, e: Enemy, dt: number, p: P, dist: number, near: number, far: number, speedMult = 1): void {
  const s = e.sprite;
  const sp = e.speed * speedMult;
  if (dist > far) c.moveToward(e, p.x, p.y, sp, dt);
  else if (dist < near) c.moveToward(e, s.x - (p.x - s.x), s.y - (p.y - s.y), sp, dt);
  else {
    const dir = e.id % 2 ? 1 : -1;
    c.moveBy(e, ((-(p.y - s.y) / dist) * sp * 0.5 * dt) * dir, (((p.x - s.x) / dist) * sp * 0.5 * dt) * dir);
  }
}

/** Dev: slow walker, telegraphed ground slam around itself. */
export function aiBrute(c: Combat, e: Enemy, dt: number, p: P, slamR: number): void {
  const s = e.sprite;
  const dist = Math.hypot(p.x - s.x, p.y - s.y);
  if (e.state === 'move') {
    c.moveToward(e, p.x, p.y, e.speed, dt);
    e.cd -= dt;
    if (dist < slamR + 14 && e.cd <= 0) go(e, 'tele', 0.6);
  } else if (e.state === 'tele') {
    e.warn = true;
    c.teleCircle(s.x, s.y, slamR, e.t / e.dur);
    if (e.t >= e.dur) {
      c.slamAt(s.x, s.y, slamR, e.dmg);
      go(e, 'cool', 0.8);
    }
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
    e.cd = 1.5;
  }
}

/** Balçık: hops toward the player; landing on you hurts. Big ones split in two when they die (combat.kill). */
export function aiSlime(c: Combat, e: Enemy, dt: number, p: P): void {
  const s = e.sprite;
  const small = e.def.id === 'slimelet';
  if (e.state === 'move') {
    e.cd -= dt;
    if (e.cd <= 0) {
      go(e, 'tele', small ? 0.25 : 0.4);
      const lead = c.clampPoint(p.x, p.y);
      const d = Math.hypot(lead.x - s.x, lead.y - s.y) || 1;
      const hop = Math.min(d, small ? 50 : 64);
      e.sx = s.x;
      e.sy = s.y;
      e.tx = s.x + ((lead.x - s.x) / d) * hop;
      e.ty = s.y + ((lead.y - s.y) / d) * hop;
    }
  } else if (e.state === 'tele') {
    e.warn = !small;
    if (!small) c.teleCircle(e.tx, e.ty, e.radius + 8, e.t / e.dur);
    if (e.t >= e.dur) go(e, 'act', small ? 0.28 : 0.38);
  } else if (e.state === 'act') {
    const k = Math.min(1, e.t / e.dur);
    s.x = e.sx + (e.tx - e.sx) * k;
    s.y = e.sy + (e.ty - e.sy) * k;
    e.lift = Math.sin(Math.PI * k) * 0.8;
    if (e.t >= e.dur) {
      e.lift = 0;
      if (Math.hypot(p.x - s.x, p.y - s.y) < e.radius + p.r + 4) c.hooks.hurtPlayer(e.dmg);
      c.burst(s.x, s.y + e.radius * 0.6, 4, 0x111111);
      go(e, 'move');
      e.cd = (small ? 0.35 : 0.6) + c.rng.next() * 0.4;
    }
  }
}

/** Hayalet: drifts, fades out (cannot be hit), reappears next to you and lunges. */
export function aiGhost(c: Combat, e: Enemy, dt: number, p: P): void {
  const s = e.sprite;
  if (e.state === 'move') {
    c.moveToward(e, p.x, p.y, e.speed * 0.6, dt);
    e.cd -= dt;
    if (e.cd <= 0) {
      go(e, 'fade', 0.35);
      e.hidden = true;
    }
  } else if (e.state === 'fade') {
    if (e.t >= e.dur) {
      const a = c.rng.next() * Math.PI * 2;
      const dst = c.clampPoint(p.x + Math.cos(a) * 70, p.y + Math.sin(a) * 70);
      e.tx = dst.x;
      e.ty = dst.y;
      go(e, 'blink', 0.55);
    }
  } else if (e.state === 'blink') {
    e.warn = true;
    c.teleCircle(e.tx, e.ty, 14, e.t / e.dur);
    if (e.t >= e.dur) {
      s.x = e.tx;
      s.y = e.ty;
      e.hidden = false;
      const d = Math.hypot(p.x - s.x, p.y - s.y) || 1;
      e.vx = (p.x - s.x) / d;
      e.vy = (p.y - s.y) / d;
      go(e, 'tele', 0.42);
    }
  } else if (e.state === 'tele') {
    e.warn = true;
    c.teleLine(s.x, s.y, s.x + e.vx * 110, s.y + e.vy * 110, e.t / e.dur);
    if (e.t >= e.dur) {
      go(e, 'act', 0.3);
      e.hit = false;
    }
  } else if (e.state === 'act') {
    c.moveBy(e, e.vx * 300 * dt, e.vy * 300 * dt);
    if (!e.hit && Math.hypot(p.x - s.x, p.y - s.y) < e.radius + p.r) {
      e.hit = true;
      c.hooks.hurtPlayer(e.dmg);
    }
    if (e.t >= e.dur) go(e, 'cool', 0.7);
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
    e.cd = 1.6 + c.rng.next();
  }
}

/** İskelet: slow, throws a fan of three bones. */
export function aiSkeleton(c: Combat, e: Enemy, dt: number, p: P): void {
  const s = e.sprite;
  const dist = Math.hypot(p.x - s.x, p.y - s.y) || 1;
  if (e.state === 'move') {
    strafe(c, e, dt, p, dist, 120, 200);
    e.cd -= dt;
    if (e.cd <= 0 && dist < 320) go(e, 'tele', 0.7);
  } else if (e.state === 'tele') {
    e.warn = true;
    if (e.t < e.dur - 0.25) e.tx = Math.atan2(p.y - s.y, p.x - s.x);
    for (const o of [-0.3, 0, 0.3]) c.teleLine(s.x, s.y, s.x + Math.cos(e.tx + o) * 120, s.y + Math.sin(e.tx + o) * 120, e.t / e.dur);
    if (e.t >= e.dur) {
      for (const o of [-0.3, 0, 0.3]) c.fireBullet(s.x, s.y, e.tx + o, 120, e.dmg, 4);
      audio.sfx('hit');
      go(e, 'cool', 0.5);
    }
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
    e.cd = 2.4 + c.rng.next() * 0.8;
  }
}

/** Örümcek: jumps to where you stand and leaves a slowing web there. */
export function aiSpider(c: Combat, e: Enemy, dt: number, p: P): void {
  const s = e.sprite;
  const dist = Math.hypot(p.x - s.x, p.y - s.y);
  if (e.state === 'move') {
    if (dist > 70) c.moveToward(e, p.x, p.y, e.speed, dt);
    e.cd -= dt;
    if (e.cd <= 0 && dist < 170) {
      const t = c.clampPoint(p.x, p.y);
      e.tx = t.x;
      e.ty = t.y;
      e.sx = s.x;
      e.sy = s.y;
      go(e, 'tele', 0.55);
    }
  } else if (e.state === 'tele') {
    e.warn = true;
    c.teleCircle(e.tx, e.ty, 20, e.t / e.dur);
    if (e.t >= e.dur) go(e, 'act', 0.32);
  } else if (e.state === 'act') {
    const k = Math.min(1, e.t / e.dur);
    s.x = e.sx + (e.tx - e.sx) * k;
    s.y = e.sy + (e.ty - e.sy) * k;
    e.lift = Math.sin(Math.PI * k);
    if (e.t >= e.dur) {
      e.lift = 0;
      if (Math.hypot(p.x - s.x, p.y - s.y) < 20 + p.r) c.hooks.hurtPlayer(e.dmg);
      c.addWeb(s.x, s.y, 26, 5);
      go(e, 'cool', 0.4);
    }
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
    e.cd = 1.8 + c.rng.next() * 0.8;
  }
}
