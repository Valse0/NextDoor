import Phaser from 'phaser';
import { COLOR, H, W } from '../config';
import { COLORS } from '../data/colors';
import { MAX_UPGRADE_LEVEL, UPGRADES } from '../data/upgrades';
import { audio } from '../systems/audio';
import type { Card } from '../systems/rewards';
import { makeText } from './text';

export interface PickerOptions {
  title: string;
  subtitle?: string;
  cards: Card[];
  currentLevel: (id: string) => number;
  rerolls: number;
  /** Returns a new set of cards (and spends a reroll). Omit to hide the reroll button. */
  onReroll?: () => Card[];
  onPick: (card: Card) => void;
  /** Optional "skip" button label, e.g. for events. */
  skipLabel?: string;
  onSkip?: () => void;
}

/** Full-screen overlay that lets the player pick one card. */
export class CardPicker extends Phaser.GameObjects.Container {
  private ready = false;
  private rerollsLeft: number;
  private cardsNow: Card[] = [];

  constructor(scene: Phaser.Scene, private opts: PickerOptions) {
    super(scene, 0, 0);
    this.rerollsLeft = opts.rerolls;
    this.setDepth(95);
    scene.add.existing(this);
    this.build(opts.cards);
    scene.time.delayedCall(350, () => (this.ready = true));
  }

  private build(cards: Card[]): void {
    this.removeAll(true);
    this.cardsNow = cards;
    const dim = this.scene.add.rectangle(W / 2, H / 2, W, H, COLOR.white, 0.94).setInteractive();
    this.add(dim);
    this.add(makeText(this.scene, W / 2, 56, this.opts.title, { size: 20 }));
    if (this.opts.subtitle) this.add(makeText(this.scene, W / 2, 82, this.opts.subtitle, { size: 11, bold: false, color: '#666666' }));

    const n = cards.length;
    const ch = n <= 2 ? 132 : n === 3 ? 116 : 94;
    const gap = 10;
    const top = 112;
    cards.forEach((card, i) => this.addCard(card, W / 2, top + ch / 2 + i * (ch + gap), 316, ch));

    let y = top + n * (ch + gap) + 14;
    if (this.opts.onReroll && this.rerollsLeft > 0) {
      this.addButton(W / 2, y, 220, 44, `YENİDEN ÇEK (${this.rerollsLeft})`, false, () => {
        if (!this.ready || !this.opts.onReroll) return;
        this.rerollsLeft--;
        audio.sfx('ui');
        this.build(this.opts.onReroll());
      });
      y += 54;
    }
    if (this.opts.skipLabel && this.opts.onSkip) {
      this.addButton(W / 2, y, 220, 44, this.opts.skipLabel, false, () => {
        if (!this.ready) return;
        this.opts.onSkip?.();
        this.destroy();
      });
    }
  }

  /** Test helper: pick the first card as if tapped. */
  autoPick(): void {
    if (!this.ready || this.cardsNow.length === 0) return;
    this.ready = false;
    this.opts.onPick(this.cardsNow[0]);
    this.destroy();
  }

  private addCard(card: Card, cx: number, cy: number, w: number, h: number): void {
    const s = this.scene;
    const c = s.add.container(cx, cy);
    let color: number = COLORS.green.hex;
    let name = 'KÜÇÜK İYİLEŞME';
    let desc = card.kind === 'heal' ? `+${card.amount} can` : '';
    let levelText = '';
    let synergy = '';
    let tradeoff = false;

    if (card.kind === 'upgrade') {
      const def = UPGRADES[card.id];
      color = COLORS[def.color].hex;
      name = def.name.toUpperCase();
      const have = this.opts.currentLevel(card.id);
      const next = Math.min(MAX_UPGRADE_LEVEL, have + card.levels);
      desc = def.desc(next);
      levelText = have === 0 ? `Sv.${next}` : `Sv.${have} → ${next}`;
      synergy = def.synergy ?? '';
      tradeoff = !!def.tradeoff;
    }

    const bg = s.add.rectangle(0, 0, w, h, COLOR.white, 1).setStrokeStyle(3, COLOR.black, 1);
    const bar = s.add.rectangle(-w / 2 + 8, 0, 16, h - 6, color, 1);
    c.add([bg, bar]);
    c.add(makeText(s, -w / 2 + 28, -h / 2 + 22, name, { size: 16, origin: [0, 0.5], align: 'left' }));
    if (levelText) c.add(makeText(s, w / 2 - 12, -h / 2 + 22, levelText, { size: 13, origin: [1, 0.5], align: 'right', color: '#333333' }));
    c.add(makeText(s, -w / 2 + 28, -4, desc, { size: 12, bold: false, origin: [0, 0.5], align: 'left', wrap: w - 48 }));
    if (synergy) c.add(makeText(s, -w / 2 + 28, h / 2 - 22, synergy, { size: 9, bold: false, origin: [0, 0.5], align: 'left', color: '#7a5bb5', wrap: w - 48 }));
    if (card.kind === 'upgrade' && card.levels > 1) {
      c.add(s.add.rectangle(w / 2 - 38, h / 2 - 14, 64, 16, COLOR.black, 1));
      c.add(makeText(s, w / 2 - 38, h / 2 - 14, '2 SEVİYE', { size: 9, color: '#ffffff' }));
    } else if (tradeoff) {
      c.add(s.add.rectangle(w / 2 - 34, h / 2 - 14, 56, 16, COLOR.black, 1));
      c.add(makeText(s, w / 2 - 34, h / 2 - 14, 'TAKAS', { size: 9, color: '#ffffff' }));
    }

    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => {
      if (!this.ready) return;
      this.ready = false;
      audio.sfx('card');
      this.opts.onPick(card);
      this.destroy();
    });
    this.add(c);
  }

  private addButton(x: number, y: number, w: number, h: number, label: string, dark: boolean, onTap: () => void): void {
    const r = this.scene.add.rectangle(x, y, w, h, dark ? COLOR.black : COLOR.white, 1).setStrokeStyle(3, COLOR.black, 1).setInteractive({ useHandCursor: true });
    r.on('pointerdown', onTap);
    this.add(r);
    this.add(makeText(this.scene, x, y, label, { size: 14, color: dark ? '#ffffff' : '#111111' }));
  }
}
