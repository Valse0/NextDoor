import { INNER } from '../config';
import { audio } from './audio';
import type { Combat, Enemy, P } from './combat';

/**
 * Kapıcı (the Doorkeeper). Three phases by remaining HP:
 *  1 (100-66%): slow walk + telegraphed ground slam.
 *  2 (66-33%):  adds a bullet ring.
 *  3 (below 33%): faster, summons runners, quicker slams and denser rings.
 * Every attack shows a red telegraph before it lands.
 */
const PHASES = [
  { speed: 30, slamDur: 0.95, slamEvery: 3.2, ringEvery: 0, ringCount: 0, summon: 0 },
  { speed: 38, slamDur: 0.85, slamEvery: 2.7, ringEvery: 4.2, ringCount: 12, summon: 0 },
  { speed: 52, slamDur: 0.7, slamEvery: 2.1, ringEvery: 3.2, ringCount: 16, summon: 8 },
];
const SLAM_R = 74;

export function updateBoss(c: Combat, e: Enemy, dt: number, p: P): void {
  const ratio = e.hp / e.maxHp;
  const phase = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
  if (phase !== e.phase) {
    e.phase = phase;
    e.timers.invuln = 1.0; // short roar, cannot be hurt
    c.hooks.shake(500, 0.008);
    audio.sfx('boss');
    c.hooks.onBossPhase(phase);
    e.state = 'move';
    e.t = 0;
  }
  if (e.timers.invuln > 0) e.timers.invuln -= dt;
  const cfg = PHASES[phase - 1];
  const s = e.sprite;

  if (e.state === 'move') {
    c.moveToward(e, p.x, p.y, cfg.speed, dt);
    e.timers.atk -= dt;
    if (cfg.ringEvery > 0) e.timers.ring -= dt;
    if (cfg.summon > 0) e.timers.summon -= dt;

    if (cfg.summon > 0 && e.timers.summon <= 0) {
      e.timers.summon = cfg.summon;
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        c.queueSpawn('runner', Math.min(INNER.x + INNER.w - 20, Math.max(INNER.x + 20, s.x + side * 60)), Math.min(INNER.y + INNER.h - 20, s.y + 40), 0.6);
      }
    }
    if (e.timers.atk <= 0) {
      e.state = 'slam';
      e.t = 0;
      e.dur = cfg.slamDur;
      e.tx = p.x;
      e.ty = p.y;
    } else if (cfg.ringEvery > 0 && e.timers.ring <= 0) {
      e.state = 'ring';
      e.t = 0;
      e.dur = 0.75;
    }
  } else if (e.state === 'slam') {
    e.warn = true;
    // aim follows the player for the first half, then locks
    if (e.t < e.dur * 0.5) {
      e.tx = p.x;
      e.ty = p.y;
    }
    c.teleCircle(e.tx, e.ty, SLAM_R, e.t / e.dur);
    if (e.t >= e.dur) {
      c.slamAt(e.tx, e.ty, SLAM_R, e.dmg);
      e.state = 'move';
      e.t = 0;
      e.timers.atk = cfg.slamEvery;
    }
  } else if (e.state === 'ring') {
    e.warn = true;
    c.teleCircle(s.x, s.y, e.radius + 22, e.t / e.dur);
    if (e.t >= e.dur) {
      c.ring(s.x, s.y, cfg.ringCount, 120, e.dmg * 0.5, (e.t * 3) % 1);
      e.state = 'move';
      e.t = 0;
      e.timers.ring = cfg.ringEvery;
    }
  }
}
