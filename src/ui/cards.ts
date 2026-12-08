import Phaser from 'phaser';
import { COLOR, H, W } from '../config';
import { COLORS } from '../data/colors';
import { MAX_UPGRADE_LEVEL, UPGRADES } from '../data/upgrades';
import { audio } from '../systems/audio';
import type { Card } from '../systems/rewards';
import { drawFrame, frameButton } from './frame';
import { glyph } from './glyphs';
import { makeText } from './text';

const COLOR_ICON: Record<string, string> = { red: 'u_sword', blue: 'u_bolt', green: 'u_heart', purple: 'u_star' };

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
    const dim = this.scene.add.rectangle(W / 2, H / 2, W, H, COLOR.white, 0.95).setInteractive();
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

    const bg = s.add.rectangle(0, 0, w, h, COLOR.white, 0.001);
    const g = s.add.graphics();
    drawFrame(g, -w / 2, -h / 2, w, h, { radius: 10 });
    g.fillStyle(color, 1).fillRoundedRect(-w / 2 + 6, -h / 2 + 6, 34, h - 12, 6);
    g.lineStyle(2, COLOR.black, 1).strokeRoundedRect(-w / 2 + 6, -h / 2 + 6, 34, h - 12, 6);
    c.add([bg, g]);
    const icon = glyph(s, card.kind === 'upgrade' ? COLOR_ICON[UPGRADES[card.id].color] : 'u_potion', -w / 2 + 23, 0, 20);
    icon.setTintFill(0xffffff);
    c.add(icon);
    const tx = -w / 2 + 50;
    c.add(makeText(s, tx, -h / 2 + 22, name, { size: 15, origin: [0, 0.5], align: 'left' }));
    if (levelText) c.add(makeText(s, w / 2 - 12, -h / 2 + 22, levelText, { size: 12, origin: [1, 0.5], align: 'right', color: '#333333' }));
    c.add(makeText(s, tx, -2, desc, { size: 12, bold: false, origin: [0, 0.5], align: 'left', wrap: w - 64 }));
    if (synergy) c.add(makeText(s, tx, h / 2 - 20, synergy, { size: 9, bold: false, origin: [0, 0.5], align: 'left', color: '#7a5bb5', wrap: w - 64 }));
    const tag = (label: string, tw: number): void => {
      const tg = s.add.graphics();
      tg.fillStyle(COLOR.black, 1).fillRoundedRect(w / 2 - 10 - tw, h / 2 - 22, tw, 15, 4);
      c.add(tg);
      c.add(makeText(s, w / 2 - 10 - tw / 2, h / 2 - 14.5, label, { size: 9, color: '#ffffff' }));
    };
    if (card.kind === 'upgrade' && card.levels > 1) tag('2 SEVİYE', 62);
    else if (tradeoff) tag('TAKAS', 50);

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
    this.add(frameButton(this.scene, x, y, w, h, label, onTap, { dark, size: 14, icon: label.startsWith('YENİDEN') ? 'u_restart' : undefined }));
  }
}
