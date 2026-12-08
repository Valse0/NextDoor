import Phaser from 'phaser';
import { COLOR, FINAL_ROOM, H, W } from '../config';
import { HEROES } from '../data/heroes';
import { UPGRADES, type UpgradeId } from '../data/upgrades';
import { WEAPONS } from '../data/weapons';
import { audio } from '../systems/audio';
import type { RunState } from '../systems/progression';
import { drawFrame, frameButton } from './frame';
import { glyph } from './glyphs';
import { makeText } from './text';

export interface ChoiceOption {
  label: string;
  sub?: string;
  onPick: () => void;
}

function backdrop(scene: Phaser.Scene, alpha = 0.95): Phaser.GameObjects.Rectangle {
  return scene.add.rectangle(W / 2, H / 2, W + 80, H + 80, COLOR.white, alpha).setInteractive();
}

/** Full-screen overlay with a picture, a title, some text and vertical choice buttons (events, chest). */
export class ChoicePanel extends Phaser.GameObjects.Container {
  private ready = false;
  private options: ChoiceOption[];

  constructor(scene: Phaser.Scene, icon: string, title: string, body: string, options: ChoiceOption[]) {
    super(scene, 0, 0);
    this.options = options;
    this.setDepth(95);
    scene.add.existing(this);
    this.add(backdrop(scene));
    const g = scene.add.graphics();
    drawFrame(g, 24, 70, W - 48, 230, { radius: 12 });
    this.add(g);
    const pic = glyph(scene, icon, W / 2, 128, 76);
    this.add(pic);
    scene.tweens.add({ targets: pic, y: 122, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add(makeText(scene, W / 2, 196, title, { size: 19 }));
    this.add(makeText(scene, W / 2, 248, body, { size: 12, bold: false, wrap: 280, color: '#444444' }));
    options.forEach((o, i) => {
      this.add(
        frameButton(
          scene,
          W / 2,
          354 + i * 76,
          300,
          62,
          o.label,
          () => {
            if (!this.ready) return;
            this.ready = false;
            o.onPick();
            this.destroy();
          },
          { sub: o.sub, dark: i === 0 },
        ),
      );
    });
    scene.time.delayedCall(350, () => (this.ready = true));
  }

  /** Test helper: pick an option as if tapped. */
  autoPick(i = 0): void {
    if (!this.ready) return;
    this.ready = false;
    this.options[Math.min(i, this.options.length - 1)].onPick();
    this.destroy();
  }
}

export function upgradeSummary(run: RunState): string {
  const parts: string[] = [];
  for (const [id, lvl] of Object.entries(run.upgrades) as [UpgradeId, number][]) parts.push(`${UPGRADES[id].name} ${lvl}`);
  return parts.length ? parts.join(' · ') : 'yükseltme yok';
}

export interface EndInfo {
  won: boolean;
  run: RunState;
  seconds: number;
  onRestart: () => void;
  onMenu: () => void;
}

/** Win / lose screen. */
export function showEndPanel(scene: Phaser.Scene, info: EndInfo): Phaser.GameObjects.Container {
  const { run } = info;
  const layer = scene.add.container(0, 0).setDepth(96);
  layer.add(backdrop(scene, 0.97));
  const hero = run.weapon ? HEROES[run.weapon] : null;
  const pic = glyph(scene, hero ? hero.portrait : 'wander_0', W / 2, 120, 104);
  if (!info.won) {
    pic.setAngle(-90).setAlpha(0.55);
    layer.add(glyph(scene, 'u_skull', W / 2 + 46, 88, 30));
  } else {
    layer.add(glyph(scene, 'u_crown', W / 2, 58, 34));
  }
  layer.add(pic);
  layer.add(makeText(scene, W / 2, 196, info.won ? 'KAPI AÇILDI' : 'KAPILAR KAPANDI', { size: 24 }));
  const where = Math.min(run.roomNo, FINAL_ROOM + 1) === FINAL_ROOM + 1 ? 'Kapıcı' : `Oda ${run.roomNo}`;
  layer.add(makeText(scene, W / 2, 226, info.won ? `${hero?.name ?? 'Yolcu'} Kapıcı'yı yendi!` : `${where} seni durdurdu`, { size: 13, bold: false, color: '#555555' }));

  const g = scene.add.graphics();
  drawFrame(g, 40, 252, W - 80, 150, { radius: 10 });
  layer.add(g);
  const w = run.weapon ? WEAPONS[run.weapon] : null;
  const mins = Math.floor(info.seconds / 60);
  const secs = Math.floor(info.seconds % 60)
    .toString()
    .padStart(2, '0');
  const lines = [`silah: ${w ? w.name : '-'}  Sv.${run.weaponLevel}`, `öldürülen: ${run.kills}`, `süre: ${mins}:${secs}`, `seed: ${run.seed}`];
  layer.add(makeText(scene, W / 2, 300, lines.join('\n'), { size: 12, bold: false, color: '#333333' }));
  layer.add(makeText(scene, W / 2, 372, upgradeSummary(run), { size: 10, bold: false, color: '#777777', wrap: 260 }));

  layer.add(frameButton(scene, W / 2, 470, 230, 56, 'TEKRAR DENE', info.onRestart, { dark: true, size: 17, icon: 'u_restart' }));
  layer.add(frameButton(scene, W / 2, 536, 230, 50, 'ANA MENÜ', info.onMenu, { size: 15, icon: 'u_home' }));
  return layer;
}

export interface PauseInfo {
  onResume: () => void;
  onMenu: () => void;
}

/** Pause overlay: resume, sound on/off, back to menu. */
export function showPausePanel(scene: Phaser.Scene, info: PauseInfo): Phaser.GameObjects.Container {
  const layer = scene.add.container(0, 0).setDepth(97);
  layer.add(backdrop(scene, 0.92));
  const g = scene.add.graphics();
  drawFrame(g, 50, 150, W - 100, 330, { radius: 12 });
  layer.add(g);
  layer.add(glyph(scene, 'u_pause', W / 2, 196, 34));
  layer.add(makeText(scene, W / 2, 238, 'DURAKLATILDI', { size: 18 }));
  const close = (fn: () => void) => () => {
    layer.destroy();
    fn();
  };
  layer.add(frameButton(scene, W / 2, 296, 210, 52, 'DEVAM', close(info.onResume), { dark: true, icon: 'u_play' }));
  let soundBtn: Phaser.GameObjects.Container;
  const makeSound = (): void => {
    soundBtn?.destroy();
    soundBtn = frameButton(
      scene,
      W / 2,
      360,
      210,
      48,
      audio.muted ? 'SES: KAPALI' : 'SES: AÇIK',
      () => {
        audio.unlock();
        audio.toggleMute();
        makeSound();
      },
      { icon: audio.muted ? 'u_x' : 'u_speaker', size: 14 },
    );
    layer.add(soundBtn);
  };
  makeSound();
  layer.add(frameButton(scene, W / 2, 420, 210, 48, 'ANA MENÜ', close(info.onMenu), { icon: 'u_home', size: 14 }));
  return layer;
}
