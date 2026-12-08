import { strafe } from './ai';
import { audio } from './audio';
import type { Combat, Enemy, P } from './combat';

/**
 * Elites are mini bosses with their own readable attack kit (same rules as the Kapıcı:
 * every attack is shown in red before it lands). Below half health each one gets angrier.
 */

function go(e: Enemy, state: string, dur = 0): void {
  e.state = state;
  e.t = 0;
  e.dur = dur;
}

function init(e: Enemy, timers: Record<string, number>): void {
  if (e.timers.ready) return;
  Object.assign(e.timers, timers, { ready: 1 });
}

function tick(e: Enemy, dt: number, ...keys: string[]): void {
  for (const k of keys) e.timers[k] -= dt;
}

/** Jump from (sx, sy) to (tx, ty). Returns true on landing. */
function leap(c: Combat, e: Enemy): boolean {
  const k = Math.min(1, e.t / e.dur);
  const ease = k * k * (3 - 2 * k);
  e.sprite.x = e.sx + (e.tx - e.sx) * ease;
  e.sprite.y = e.sy + (e.ty - e.sy) * ease;
  e.lift = Math.sin(Math.PI * k);
  c.shadow(e.tx, e.ty + e.def.size * 0.3, e.def.size * 0.5 * k);
  if (k >= 1) {
    e.lift = 0;
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------- KURT (wolf)
// Pounce: a red circle follows you, locks, the wolf jumps on it. Close up: three claw swipes in a row.

export function aiWolf(c: Combat, e: Enemy, dt: number, p: P): void {
  init(e, { pounce: 1.6, claw: 0.8 });
  const s = e.sprite;
  const angry = e.hp < e.maxHp * 0.5;
  const dist = Math.hypot(p.x - s.x, p.y - s.y);
  const R = 48;

  if (e.state === 'move') {
    c.moveToward(e, p.x, p.y, e.speed * (angry ? 1.3 : 1), dt);
    tick(e, dt, 'pounce', 'claw');
    if (dist < 80 && e.timers.claw <= 0) {
      e.n = angry ? 4 : 3;
      e.tx = Math.atan2(p.y - s.y, p.x - s.x);
      go(e, 'claw', 0.42);
    } else if (e.timers.pounce <= 0 && dist > 50) {
      go(e, 'aim', angry ? 0.65 : 0.85);
    }
  } else if (e.state === 'claw') {
    e.warn = true;
    if (e.t < e.dur * 0.65) e.tx = Math.atan2(p.y - s.y, p.x - s.x);
    c.teleCone(s.x, s.y, e.tx, 78, 0.8, e.t / e.dur);
    if (e.t >= e.dur) {
      c.coneHit(s.x, s.y, e.tx, 78, 0.8, e.dmg * 0.7);
      audio.sfx('hit');
      c.hooks.shake(70, 0.003);
      c.moveBy(e, Math.cos(e.tx) * 16, Math.sin(e.tx) * 16);
      e.n--;
      if (e.n > 0) go(e, 'claw', 0.3);
      else {
        e.timers.claw = 2.6;
        go(e, 'cool', 0.7);
      }
    }
  } else if (e.state === 'aim') {
    e.warn = true;
    if (e.t < e.dur * 0.6) {
      const t = c.clampPoint(p.x, p.y);
      e.tx = t.x;
      e.ty = t.y;
    }
    c.teleCircle(e.tx, e.ty, R, e.t / e.dur);
    if (e.t >= e.dur) {
      e.sx = s.x;
      e.sy = s.y;
      go(e, 'leap', 0.42);
    }
  } else if (e.state === 'leap') {
    c.teleCircle(e.tx, e.ty, R, 1);
    if (leap(c, e)) {
      c.slamAt(e.tx, e.ty, R, e.dmg);
      if (angry) c.ring(s.x, s.y, 8, 105, e.dmg * 0.5, c.rng.next());
      e.timers.pounce = angry ? 2.3 : 3.1;
      go(e, 'cool', 0.6);
    }
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
  }
}

// ---------------------------------------------------------------------------- ÖRÜMCEK ANA (brood mother)
// Keeps her distance. Spits a fan of five, throws webs that slow you, calls spiderlings, hops away if you get close.

export function aiBrood(c: Combat, e: Enemy, dt: number, p: P): void {
  init(e, { spit: 1.4, web: 3.4, brood: 4.5, hop: 0 });
  const s = e.sprite;
  const angry = e.hp < e.maxHp * 0.5;
  const dist = Math.hypot(p.x - s.x, p.y - s.y) || 1;
  const FAN = [-0.5, -0.25, 0, 0.25, 0.5];

  if (e.state === 'move') {
    strafe(c, e, dt, p, dist, 120, 175);
    tick(e, dt, 'spit', 'web', 'brood', 'hop');
    if (dist < 64 && e.timers.hop <= 0) {
      const t = c.freePoint(p.x, p.y, 140, 260);
      e.tx = t.x;
      e.ty = t.y;
      go(e, 'hopT', 0.3);
    } else if (e.timers.brood <= 0 && c.alive('spiderling') < 3) {
      go(e, 'summon', 0.7);
    } else if (e.timers.web <= 0) {
      for (let i = 0; i < 3; i++) {
        const w = c.clampPoint(p.x + (i ? (c.rng.next() - 0.5) * 110 : 0), p.y + (i ? (c.rng.next() - 0.5) * 110 : 0), 30);
        e.timers[`wx${i}`] = w.x;
        e.timers[`wy${i}`] = w.y;
      }
      go(e, 'web', 0.9);
    } else if (e.timers.spit <= 0) {
      go(e, 'spit', 0.65);
    }
  } else if (e.state === 'spit') {
    e.warn = true;
    if (e.t < e.dur - 0.2) e.tx = Math.atan2(p.y - s.y, p.x - s.x);
    for (const o of FAN) c.teleLine(s.x, s.y, s.x + Math.cos(e.tx + o) * 140, s.y + Math.sin(e.tx + o) * 140, e.t / e.dur);
    if (e.t >= e.dur) {
      for (const o of FAN) c.fireBullet(s.x, s.y, e.tx + o, 125, e.dmg * 0.6);
      audio.sfx('hit');
      e.timers.spit = angry ? 2.0 : 2.6;
      go(e, 'cool', 0.4);
    }
  } else if (e.state === 'web') {
    e.warn = true;
    for (let i = 0; i < 3; i++) c.teleCircle(e.timers[`wx${i}`], e.timers[`wy${i}`], 30, e.t / e.dur);
    if (e.t >= e.dur) {
      let hit = false;
      for (let i = 0; i < 3; i++) {
        const x = e.timers[`wx${i}`];
        const y = e.timers[`wy${i}`];
        c.addWeb(x, y, 30, 6);
        c.burst(x, y, 5, 0x777777);
        if (!hit && Math.hypot(p.x - x, p.y - y) < 30 + p.r) {
          hit = true;
          c.hooks.hurtPlayer(e.dmg * 0.6);
        }
      }
      e.timers.web = 5.5;
      go(e, 'cool', 0.4);
    }
  } else if (e.state === 'summon') {
    e.warn = true;
    c.teleCircle(s.x, s.y, e.radius + 16, e.t / e.dur);
    if (e.t >= e.dur) {
      const n = angry ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + c.rng.next();
        const pt = c.clampPoint(s.x + Math.cos(a) * 40, s.y + Math.sin(a) * 40);
        c.queueSpawn('spiderling', pt.x, pt.y, 0.5);
      }
      e.timers.brood = 7;
      go(e, 'cool', 0.4);
    }
  } else if (e.state === 'hopT') {
    e.warn = true;
    c.teleCircle(e.tx, e.ty, 22, e.t / e.dur);
    if (e.t >= e.dur) {
      e.sx = s.x;
      e.sy = s.y;
      go(e, 'leap', 0.45);
    }
  } else if (e.state === 'leap') {
    if (leap(c, e)) {
      c.addWeb(s.x, s.y, 34, 5);
      c.hooks.shake(100, 0.004);
      e.timers.hop = 2.5;
      go(e, 'cool', 0.3);
    }
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
  }
}

// ---------------------------------------------------------------------------- BOYNUZLU (fiend)
// Aims a wide red lane at you, charges until it hits a wall, the wall hit throws a bullet ring
// and leaves it dizzy (takes +50% damage). Angry: charges twice. Stomps if you stand next to it.

export function aiFiend(c: Combat, e: Enemy, dt: number, p: P): void {
  init(e, { charge: 1.8, stomp: 1 });
  const s = e.sprite;
  const angry = e.hp < e.maxHp * 0.5;
  const dist = Math.hypot(p.x - s.x, p.y - s.y);

  if (e.state === 'move') {
    c.moveToward(e, p.x, p.y, e.speed, dt);
    tick(e, dt, 'charge', 'stomp');
    if (dist < 66 && e.timers.stomp <= 0) go(e, 'stomp', 0.6);
    else if (e.timers.charge <= 0) go(e, 'aim', e.n === 1 ? 0.55 : 0.95);
  } else if (e.state === 'stomp') {
    e.warn = true;
    c.teleCircle(s.x, s.y, 62, e.t / e.dur);
    if (e.t >= e.dur) {
      c.slamAt(s.x, s.y, 62, e.dmg);
      e.timers.stomp = 2.4;
      go(e, 'cool', 0.6);
    }
  } else if (e.state === 'aim') {
    e.warn = true;
    if (e.t < e.dur * 0.65) e.tx = Math.atan2(p.y - s.y, p.x - s.x);
    const end = c.wallPoint(s.x, s.y, e.tx, e.radius);
    c.teleLine(s.x, s.y, end.x, end.y, e.t / e.dur, e.radius * 2);
    if (e.t >= e.dur) {
      e.hit = false;
      go(e, 'charge', 1.6);
      audio.sfx('dash');
    }
  } else if (e.state === 'charge') {
    const blocked = c.moveBy(e, Math.cos(e.tx) * 380 * dt, Math.sin(e.tx) * 380 * dt);
    if (!e.hit && Math.hypot(p.x - s.x, p.y - s.y) < e.radius + p.r) {
      e.hit = true;
      c.hooks.hurtPlayer(e.dmg);
    }
    if (e.t > 0.05 && (blocked || e.t >= e.dur)) {
      c.hooks.shake(300, 0.01);
      audio.sfx('slam');
      c.slamRing(s.x, s.y, 40);
      c.fx('fx_burst2', s.x, s.y, 70, 300);
      c.ring(s.x, s.y, angry ? 14 : 10, 110, e.dmg * 0.5, c.rng.next());
      if (angry && e.n === 0) {
        e.n = 1;
        e.timers.stun = 0.5;
        e.timers.charge = 0;
      } else {
        e.n = 0;
        e.timers.stun = 1.3;
        e.timers.charge = 3.4;
        c.floatText(s.x, s.y - e.def.size / 2 - 6, 'SERSEM!', '#3A86FF', 12);
      }
      go(e, 'move');
    }
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
  }
}

// ---------------------------------------------------------------------------- AĞITÇI (banshee)
// Floats at a distance, blinks to a new spot, fires three aimed shots in a row,
// and sings a spinning bullet spiral (two arms, three when angry).

export function aiBanshee(c: Combat, e: Enemy, dt: number, p: P): void {
  init(e, { blink: 4, spiral: 2.6, volley: 1.4 });
  const s = e.sprite;
  const angry = e.hp < e.maxHp * 0.5;
  const dist = Math.hypot(p.x - s.x, p.y - s.y) || 1;

  if (e.state === 'move') {
    strafe(c, e, dt, p, dist, 110, 165, 0.8);
    tick(e, dt, 'blink', 'spiral', 'volley');
    if (e.timers.spiral <= 0) go(e, 'ringT', 0.7);
    else if (e.timers.blink <= 0) {
      e.hidden = true;
      go(e, 'fade', 0.4);
    } else if (e.timers.volley <= 0) go(e, 'aimT', 0.55);
  } else if (e.state === 'ringT') {
    e.warn = true;
    c.teleCircle(s.x, s.y, e.radius + 26, e.t / e.dur);
    if (e.t >= e.dur) {
      e.tx = Math.atan2(p.y - s.y, p.x - s.x);
      e.timers.shot = 0;
      go(e, 'spiral', angry ? 2.8 : 2.2);
    }
  } else if (e.state === 'spiral') {
    e.timers.shot -= dt;
    if (e.timers.shot <= 0) {
      e.timers.shot = 0.11;
      e.tx += 0.42;
      const arms = angry ? 3 : 2;
      for (let i = 0; i < arms; i++) c.fireBullet(s.x, s.y, e.tx + (i * Math.PI * 2) / arms, 100, e.dmg * 0.45, 4);
    }
    if (e.t >= e.dur) {
      e.timers.spiral = 6;
      go(e, 'cool', 0.6);
    }
  } else if (e.state === 'fade') {
    if (e.t >= e.dur) {
      const t = c.freePoint(p.x, p.y, 110, 220);
      e.tx = t.x;
      e.ty = t.y;
      go(e, 'blink', 0.55);
    }
  } else if (e.state === 'blink') {
    e.warn = true;
    c.teleCircle(e.tx, e.ty, 22, e.t / e.dur);
    if (e.t >= e.dur) {
      s.x = e.tx;
      s.y = e.ty;
      e.hidden = false;
      c.fx('fx_swirl', s.x, s.y, 60, 300);
      e.timers.blink = 4.5;
      go(e, 'move');
    }
  } else if (e.state === 'aimT') {
    e.warn = true;
    e.tx = Math.atan2(p.y - s.y, p.x - s.x);
    c.teleLine(s.x, s.y, s.x + Math.cos(e.tx) * 200, s.y + Math.sin(e.tx) * 200, e.t / e.dur);
    if (e.t >= e.dur) {
      e.n = 3;
      e.timers.shot = 0;
      go(e, 'burst', 1);
    }
  } else if (e.state === 'burst') {
    e.timers.shot -= dt;
    if (e.timers.shot <= 0 && e.n > 0) {
      e.timers.shot = 0.13;
      e.n--;
      c.fireBullet(s.x, s.y, Math.atan2(p.y - s.y, p.x - s.x), 150, e.dmg * 0.6);
    }
    if (e.n <= 0) {
      e.timers.volley = 2.8;
      go(e, 'cool', 0.4);
    }
  } else if (e.state === 'cool' && e.t >= e.dur) {
    go(e, 'move');
  }
}
