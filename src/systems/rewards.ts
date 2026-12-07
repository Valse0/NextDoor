import { REWARD_COLORS, type RewardColorId } from '../data/colors';
import { MAX_UPGRADE_LEVEL, UPGRADES, upgradesOfColor, type UpgradeId } from '../data/upgrades';
import type { RunState } from './progression';
import type { Rng } from './rng';

export type Card = { kind: 'upgrade'; id: UpgradeId; levels: number } | { kind: 'heal'; amount: number };

/** Draw up to `count` distinct cards of one color. `boosted` cards start at level 2. */
export function drawCards(run: RunState, color: RewardColorId, count: number, rng: Rng, boosted = 0): Card[] {
  const pool = upgradesOfColor(color).filter((u) => (run.upgrades[u.id] ?? 0) < MAX_UPGRADE_LEVEL);
  const cards: Card[] = [];
  const list = [...pool];
  while (cards.length < count && list.length > 0) {
    const u = list.splice(rng.int(0, list.length - 1), 1)[0];
    const have = run.upgrades[u.id] ?? 0;
    const wantLevels = cards.length < boosted ? 2 : 1;
    cards.push({ kind: 'upgrade', id: u.id, levels: Math.min(wantLevels, MAX_UPGRADE_LEVEL - have) });
  }
  if (cards.length === 0) cards.push({ kind: 'heal', amount: 20 });
  return cards;
}

/** One card from each reward color (merchant: "pick any color"). */
export function drawOnePerColor(run: RunState, rng: Rng): Card[] {
  const cards: Card[] = [];
  for (const c of REWARD_COLORS) cards.push(drawCards(run, c, 1, rng)[0]);
  return cards;
}

export function cardCountForRisk(risk: number): { count: number; boosted: number } {
  if (risk <= 1) return { count: 2, boosted: 0 };
  if (risk === 2) return { count: 3, boosted: 0 };
  return { count: 3, boosted: 1 };
}

/** Apply a picked card to the run. Returns the heal amount granted (heart gives HP right away). */
export function applyCard(run: RunState, card: Card): number {
  if (card.kind === 'heal') {
    const before = run.hp;
    run.hp = Math.min(run.maxHp, run.hp + card.amount);
    return run.hp - before;
  }
  const def = UPGRADES[card.id];
  const prev = run.upgrades[card.id] ?? 0;
  const next = Math.min(MAX_UPGRADE_LEVEL, prev + card.levels);
  run.upgrades[card.id] = next;
  if (def.id === 'heart') return 15 * (next - prev); // caller adds HP after maxHp refresh
  return 0;
}
