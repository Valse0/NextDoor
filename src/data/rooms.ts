import type { ColorId } from './colors';

export type RoomTypeId = 'start' | 'combat' | 'elite' | 'heal' | 'weapon' | 'event' | 'chest' | 'boss';

export interface RoomTypeDef {
  id: RoomTypeId;
  label: string; // Turkish label shown on the door mat
  icon: string; // glyph texture key
  /** Fixed reward color. 'any' = random reward color. */
  color: ColorId | 'any';
  /** Caption used on the color strip when the color is neutral. */
  caption?: string;
  /** Selection weight in the normal door generator. 0 = never picked randomly. */
  weight: number;
  /** Risk shown as skulls (0-3). Combat risk is chosen per door. */
  risk: number;
  /** Used for the "one safe, one risky door" rule: higher = riskier. */
  riskScore: number;
}

export const ROOM_TYPES: Record<RoomTypeId, RoomTypeDef> = {
  start: { id: 'start', label: 'BAŞLANGIÇ', icon: 'g_door', color: 'neutral', weight: 0, risk: 0, riskScore: 0 },
  combat: { id: 'combat', label: 'SAVAŞ', icon: 'g_sword', color: 'any', weight: 40, risk: 1, riskScore: 1 },
  elite: { id: 'elite', label: 'ELİT', icon: 'g_skull', color: 'any', weight: 9, risk: 3, riskScore: 3 },
  heal: { id: 'heal', label: 'İYİLEŞME', icon: 'g_heart', color: 'green', weight: 10, risk: 0, riskScore: 0 },
  weapon: { id: 'weapon', label: 'SİLAH', icon: 'g_anvil', color: 'neutral', caption: 'GELİŞİM', weight: 14, risk: 0, riskScore: 0 },
  event: { id: 'event', label: 'OLAY', icon: 'g_question', color: 'neutral', caption: 'GİZEM', weight: 14, risk: 1, riskScore: 1 },
  chest: { id: 'chest', label: 'SANDIK', icon: 'g_chest', color: 'any', weight: 10, risk: 2, riskScore: 2 },
  boss: { id: 'boss', label: 'BOSS', icon: 'g_skull', color: 'neutral', caption: 'KAPICI', weight: 0, risk: 3, riskScore: 3 },
};

/** Types the normal generator may choose from. */
export const PICKABLE_TYPES: RoomTypeId[] = ['combat', 'elite', 'heal', 'weapon', 'event', 'chest'];

/** Combat risk weights per level (rooms 2-3 are always risk 1). */
export const COMBAT_RISK_WEIGHTS: Record<number, number> = { 1: 4, 2: 4, 3: 2 };
