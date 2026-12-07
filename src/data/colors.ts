import { COLOR } from '../config';

export type ColorId = 'red' | 'blue' | 'green' | 'purple' | 'neutral';
export type RewardColorId = Exclude<ColorId, 'neutral'>;

export interface ColorDef {
  id: ColorId;
  name: string; // shown on the door mat strip (Turkish)
  hex: number;
}

export const COLORS: Record<ColorId, ColorDef> = {
  red: { id: 'red', name: 'SALDIRI', hex: COLOR.red },
  blue: { id: 'blue', name: 'HAREKET', hex: COLOR.blue },
  green: { id: 'green', name: 'CAN', hex: COLOR.green },
  purple: { id: 'purple', name: 'ÖZEL', hex: COLOR.purple },
  neutral: { id: 'neutral', name: '', hex: COLOR.black },
};

export const REWARD_COLORS: RewardColorId[] = ['red', 'blue', 'green', 'purple'];
